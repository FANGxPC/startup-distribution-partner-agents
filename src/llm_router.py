"""Multi-provider free-tier LLM router with caching, structured Pydantic validation, and failover."""

from __future__ import annotations

import inspect
import json
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple, Type, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from src.config import PROVIDER_SPECS, ROLE_PROVIDER_PRIORITY
from src.db import ReachBridgeDB
from src.schemas import LLMUsageRecord

T = TypeVar("T", bound=BaseModel)


class NoLLMProviderError(RuntimeError):
    """Raised when no free LLM provider is configured/reachable or all fail."""


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, re.DOTALL | re.IGNORECASE)
    if fence:
        return fence.group(1).strip()
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        return cleaned[start : end + 1]
    return cleaned


def _is_rate_limit_error(exc: Exception) -> bool:
    if isinstance(exc, httpx.HTTPStatusError) and exc.response is not None and exc.response.status_code == 429:
        return True
    msg = str(exc).lower()
    return any(
        token in msg
        for token in ("429", "rate limit", "rate_limit", "too many requests", "quota", "resource_exhausted")
    )


def _extract_retry_delay_secs(exc: Exception) -> Optional[float]:
    if isinstance(exc, httpx.HTTPStatusError) and exc.response is not None:
        hdr = exc.response.headers.get("Retry-After", "").strip()
        if hdr:
            try:
                return float(hdr)
            except ValueError:
                pass
    match = re.search(r"retry\s+(?:after|in)\s*(\d+(?:\.\d+)?)\s*s", str(exc).lower())
    if match:
        try:
            return float(match.group(1))
        except ValueError:
            return None
    return None


def list_ollama_models(ollama_url: str) -> List[str]:
    if not ollama_url:
        return []
    try:
        resp = httpx.get(f"{ollama_url.rstrip('/')}/api/tags", timeout=1.0)
        if resp.status_code != 200:
            return []
        models = [
            str(m.get("name", "")).strip()
            for m in resp.json().get("models", [])
            if m.get("name") and "embed" not in str(m.get("name", "")).lower()
        ]
        return models
    except Exception:
        return []


def check_ollama_available(ollama_url: str) -> bool:
    return len(list_ollama_models(ollama_url)) > 0


class FreeLLMRouter:
    """Routes structured LLM calls across free-tier providers with caching and failover."""

    def __init__(
        self,
        db: ReachBridgeDB,
        api_keys: Optional[Dict[str, str]] = None,
        ollama_url: Optional[str] = None,
        check_local_ollama: bool = True,
        min_cloud_interval_secs: float = 1.2,
    ) -> None:
        self.db = db
        keys = api_keys or {}
        self.groq_key = (keys.get("groq") or os.getenv("GROQ_API_KEY") or "").strip()
        self.gemini_key = (keys.get("gemini") or os.getenv("GEMINI_API_KEY") or "").strip()
        self.openrouter_key = (keys.get("openrouter") or os.getenv("OPENROUTER_API_KEY") or "").strip()
        self.hf_key = (keys.get("huggingface") or os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
        self.ollama_url = (
            ollama_url if ollama_url is not None else (os.getenv("OLLAMA_URL") or "http://localhost:11434")
        ).strip()
        self._ollama_models: Optional[List[str]] = None if check_local_ollama else []
        self._min_cloud_interval_secs = max(0.0, float(min_cloud_interval_secs))
        self._last_live_call_ts: Dict[str, float] = {}
        self._exhausted_models: set[Tuple[str, str]] = set()

    def is_compact_mode(self, quota_mode: str = "auto") -> bool:
        """Use minimal low-token execution automatically when <=1 model provider is configured."""
        if quota_mode == "minimal":
            return True
        if quota_mode == "full":
            return False
        return len(self.available_providers()) <= 1

    def _candidate_models(self, provider: str, role: str, compact_mode: bool = False) -> List[str]:
        candidates: List[str] = []
        primary = self.resolve_model(provider, role)
        if primary:
            candidates.append(primary)
        if provider == "ollama" and self._ollama_models:
            for m in self._ollama_models:
                if m and m not in candidates:
                    candidates.append(m)
        elif provider in PROVIDER_SPECS:
            for fb in PROVIDER_SPECS[provider].fallback_models:
                if fb and fb not in candidates:
                    candidates.append(fb)
        # In compact single-provider mode, split lightweight roles onto the provider's lighter model bucket
        if compact_mode and role in ("scout", "critic") and provider in PROVIDER_SPECS:
            fb_models = PROVIDER_SPECS[provider].fallback_models
            if fb_models and fb_models[0] in candidates and candidates[0] != fb_models[0]:
                candidates = [fb_models[0]] + [m for m in candidates if m != fb_models[0]]
        healthy = [m for m in candidates if (provider, m) not in self._exhausted_models]
        cooled = [m for m in candidates if (provider, m) in self._exhausted_models]
        return healthy + cooled

    def _pace_cloud_call(self, provider: str, compact_mode: bool) -> None:
        if not compact_mode or provider == "ollama" or self._min_cloud_interval_secs <= 0:
            return
        if getattr(self._call_provider, "__func__", None) is not FreeLLMRouter._call_provider:
            return
        last_ts = self._last_live_call_ts.get(provider)
        if last_ts is not None:
            wait_secs = self._min_cloud_interval_secs - (time.monotonic() - last_ts)
            if wait_secs > 0:
                time.sleep(wait_secs)
        self._last_live_call_ts[provider] = time.monotonic()

    def available_providers(self) -> List[str]:
        avail: List[str] = []
        if self.groq_key:
            avail.append("groq")
        if self.gemini_key:
            avail.append("gemini")
        if self.openrouter_key:
            avail.append("openrouter")
        if self.hf_key:
            avail.append("huggingface")
        if self._ollama_models is None:
            self._ollama_models = list_ollama_models(self.ollama_url)
        if self._ollama_models:
            avail.append("ollama")
        return avail

    def resolve_model(self, provider: str, role: str) -> str:
        if provider == "ollama":
            override = os.getenv("REACHBRIDGE_OLLAMA_MODEL", "").strip()
            if override:
                return override
            if self._ollama_models:
                return self._ollama_models[0]
        return PROVIDER_SPECS[provider].default_models.get(role, "default")

    def _call_provider(
        self,
        provider: str,
        model: str,
        system_prompt: str,
        user_prompt: str,
        schema_cls: Type[T],
        max_tokens: Optional[int] = None,
    ) -> Tuple[str, int, int]:
        schema_json = json.dumps(schema_cls.model_json_schema(), indent=2)
        sys_full = (
            f"{system_prompt}\n\n"
            f"Return ONLY valid JSON matching this JSON schema (no prose, no markdown):\n{schema_json}"
        )

        if provider == "groq":
            from groq import Groq

            client = Groq(api_key=self.groq_key, timeout=30.0)
            kwargs: Dict[str, Any] = {
                "model": model,
                "messages": [
                    {"role": "system", "content": sys_full},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.2,
                "response_format": {"type": "json_object"},
            }
            if max_tokens is not None:
                kwargs["max_tokens"] = max_tokens
            resp = client.chat.completions.create(**kwargs)
            content = resp.choices[0].message.content or "{}"
            pt = int(getattr(resp.usage, "prompt_tokens", 0) or 0)
            ct = int(getattr(resp.usage, "completion_tokens", 0) or 0)
            return content, pt, ct

        if provider == "gemini":
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=self.gemini_key)
            cfg_kwargs: Dict[str, Any] = {
                "system_instruction": sys_full,
                "temperature": 0.2,
                "response_mime_type": "application/json",
            }
            if max_tokens is not None:
                cfg_kwargs["max_output_tokens"] = max_tokens
            resp = client.models.generate_content(
                model=model,
                contents=user_prompt,
                config=types.GenerateContentConfig(**cfg_kwargs),
            )
            content = resp.text or "{}"
            meta = getattr(resp, "usage_metadata", None)
            pt = int(getattr(meta, "prompt_token_count", 0) or 0)
            ct = int(getattr(meta, "candidates_token_count", 0) or 0)
            return content, pt, ct

        if provider in ("openrouter", "huggingface"):
            is_or = provider == "openrouter"
            endpoint = (
                "https://openrouter.ai/api/v1/chat/completions"
                if is_or
                else "https://router.huggingface.co/v1/chat/completions"
            )
            token = self.openrouter_key if is_or else self.hf_key
            headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
            if is_or:
                headers["HTTP-Referer"] = "https://github.com/FANGxPC/startup-distribution-partner-agents"
                headers["X-Title"] = "ReachBridge"
            body: Dict[str, Any] = {
                "model": model,
                "messages": [
                    {"role": "system", "content": sys_full},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.2,
            }
            if max_tokens is not None:
                body["max_tokens"] = max_tokens
            resp = httpx.post(
                endpoint,
                headers=headers,
                json=body,
                timeout=45.0,
            )
            resp.raise_for_status()
            data = resp.json()
            content = str(data["choices"][0]["message"]["content"] or "{}")
            usage = data.get("usage", {})
            pt = int(usage.get("prompt_tokens", 0) or 0)
            ct = int(usage.get("completion_tokens", 0) or 0)
            return content, pt, ct

        if provider == "ollama":
            payload = {
                "model": model,
                "messages": [
                    {"role": "system", "content": sys_full},
                    {"role": "user", "content": user_prompt},
                ],
                "format": "json",
                "think": False,
                "stream": False,
                "options": {"temperature": 0.2, "num_ctx": 4096, "num_predict": max_tokens or 1400},
            }
            resp = httpx.post(
                f"{self.ollama_url.rstrip('/')}/api/chat",
                json=payload,
                timeout=180.0,
            )
            resp.raise_for_status()
            data = resp.json()
            content = str(data.get("message", {}).get("content", "{}"))
            pt = int(data.get("prompt_eval_count", 0) or 0)
            ct = int(data.get("eval_count", 0) or 0)
            return content, pt, ct

        raise ValueError(f"Unsupported provider: {provider}")

    def call_structured(
        self,
        role: str,
        system_prompt: str,
        user_prompt: str,
        schema_cls: Type[T],
        run_id: str,
        node_name: str,
        use_cache: bool = True,
        avoid_provider: str = "",
        max_tokens: Optional[int] = None,
    ) -> Tuple[T, str, str]:
        """Call the best available free provider/model for `role`, with SQLite caching and quota-safe failover."""
        avail = self.available_providers()
        if not avail:
            raise NoLLMProviderError(
                "No free LLM provider is configured or reachable. Provide at least one free API key "
                "(Groq, Gemini, OpenRouter, or Hugging Face) or run Ollama locally."
            )

        compact_mode = len(avail) <= 1
        priority = [p for p in ROLE_PROVIDER_PRIORITY.get(role, avail) if p in avail]
        for p in avail:
            if p not in priority:
                priority.append(p)

        # Keep Strategist & Critic on distinct model families whenever >1 provider exists
        if avoid_provider and len(priority) > 1 and priority[0] == avoid_provider:
            priority = [p for p in priority if p != avoid_provider] + [avoid_provider]

        per_provider = {p: self._candidate_models(p, role, compact_mode=compact_mode) for p in priority}
        max_depth = max((len(ms) for ms in per_provider.values()), default=0)
        attempt_plan: List[Tuple[str, str]] = [
            (provider, per_provider[provider][depth])
            for depth in range(max_depth)
            for provider in priority
            if depth < len(per_provider[provider])
        ]

        supports_max_tokens = "max_tokens" in inspect.signature(self._call_provider).parameters
        errors: List[str] = []
        failed_prev = ""

        for idx, (provider, model) in enumerate(attempt_plan):
            cache_key = f"{provider}|{model}|{schema_cls.__name__}|{system_prompt}|{user_prompt}"

            if use_cache:
                cached = self.db.get_llm_cache(cache_key)
                if cached is not None:
                    try:
                        parsed = schema_cls.model_validate_json(cached["response_json"])
                        self.db.log_llm_usage(
                            run_id,
                            LLMUsageRecord(
                                provider=provider,
                                model=model,
                                node_name=node_name,
                                prompt_tokens=cached["prompt_tokens"],
                                completion_tokens=cached["completion_tokens"],
                                cached=True,
                                failover_from=failed_prev,
                                latency_ms=1,
                            ),
                        )
                        return parsed, provider, model
                    except ValidationError:
                        pass

            is_last_candidate = idx == len(attempt_plan) - 1
            rate_retried = False
            for attempt in range(2):
                t0 = time.perf_counter()
                prompt_to_send = user_prompt
                if attempt == 1 and not rate_retried:
                    prompt_to_send += "\n\nIMPORTANT: Ensure every required JSON field strictly matches the schema types."
                try:
                    self._pace_cloud_call(provider, compact_mode=compact_mode)
                    call_kwargs: Dict[str, Any] = {
                        "provider": provider,
                        "model": model,
                        "system_prompt": system_prompt,
                        "user_prompt": prompt_to_send,
                        "schema_cls": schema_cls,
                    }
                    if max_tokens is not None and supports_max_tokens:
                        call_kwargs["max_tokens"] = max_tokens
                    raw_text, pt, ct = self._call_provider(**call_kwargs)
                    json_str = _strip_json_fences(raw_text)
                    parsed = schema_cls.model_validate_json(json_str)
                    latency_ms = int((time.perf_counter() - t0) * 1000)
                    self._exhausted_models.discard((provider, model))

                    if use_cache:
                        self.db.set_llm_cache(
                            prompt_key=cache_key,
                            provider=provider,
                            model=model,
                            response_json=parsed.model_dump_json(),
                            prompt_tokens=pt,
                            completion_tokens=ct,
                        )
                    self.db.log_llm_usage(
                        run_id,
                        LLMUsageRecord(
                            provider=provider,
                            model=model,
                            node_name=node_name,
                            prompt_tokens=pt,
                            completion_tokens=ct,
                            cached=False,
                            failover_from=failed_prev,
                            latency_ms=latency_ms,
                        ),
                    )
                    return parsed, provider, model
                except (ValidationError, json.JSONDecodeError) as exc:
                    errors.append(f"{provider}/{model} schema error (attempt {attempt + 1}): {exc}")
                    continue
                except Exception as exc:
                    errors.append(f"{provider}/{model} call error: {type(exc).__name__}: {exc}")
                    if _is_rate_limit_error(exc):
                        self._exhausted_models.add((provider, model))
                        delay = _extract_retry_delay_secs(exc)
                        if is_last_candidate and not rate_retried and delay is not None and 0 < delay <= 4.0:
                            rate_retried = True
                            time.sleep(delay)
                            continue
                    break

            next_provider = attempt_plan[idx + 1][0] if idx + 1 < len(attempt_plan) else ""
            failed_prev = f"{provider}({model})" if next_provider == provider else provider

        raise NoLLMProviderError("All available free providers failed: " + " | ".join(errors))

