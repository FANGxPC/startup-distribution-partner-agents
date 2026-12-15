"""Scout Agent: Generates reverse-competitor search queries and runs live public feed discovery."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from typing import List

import httpx

from src.db import ReachBridgeDB
from src.llm_router import FreeLLMRouter, NoLLMProviderError
from src.schemas import PartnerCandidate, ScoutQueries, StartupProfile
from src.tools.feeds import (
    USER_AGENT,
    discover_hn_newsletter_blogs,
    discover_newsletters_and_blogs,
    discover_podcasts_itunes,
)


def build_deterministic_queries(profile: StartupProfile) -> ScoutQueries:
    """Build clean live search queries directly from real profile inputs (0 LLM tokens)."""
    comps = [c.strip() for c in profile.competitors if c.strip()]
    kws = [k.strip() for k in profile.niche_keywords if k.strip()]
    pod_queries: List[str] = []
    web_queries: List[str] = []

    for c in comps[:2]:
        pod_queries.append(f"{c} podcast")
        web_queries.append(f"{c} newsletter")
    for k in kws[:2]:
        pod_queries.append(f"{k} podcast")
        web_queries.append(f"site:substack.com {k}")

    if not pod_queries:
        fallback_term = (profile.target_icp or profile.name or "SaaS").strip()[:40]
        pod_queries = [f"{fallback_term} podcast"]
    if not web_queries:
        fallback_term = (profile.target_icp or profile.name or "SaaS").strip()[:40]
        web_queries = [f"{fallback_term} newsletter"]

    dedup = lambda items: list(dict.fromkeys(items))[:4]
    return ScoutQueries(podcast_queries=dedup(pod_queries), web_queries=dedup(web_queries))


def run_scout(
    profile: StartupProfile,
    router: FreeLLMRouter,
    db: ReachBridgeDB,
    run_id: str,
    use_llm_queries: bool = True,
    max_tokens: int | None = None,
) -> List[PartnerCandidate]:
    comp_str = ", ".join(profile.competitors) if profile.competitors else "none listed"
    kw_str = ", ".join(profile.niche_keywords) if profile.niche_keywords else profile.target_icp

    if not use_llm_queries:
        queries = build_deterministic_queries(profile)
    else:
        sys_prompt = (
            "You are a startup distribution scout. Generate concise search queries to discover "
            "active podcasts and newsletters/blogs where the startup's buyers already hang out, "
            "prioritizing channels that have covered or reviewed the listed competitors."
        )
        user_prompt = (
            f"Startup: {profile.name}\n"
            f"One-liner: {profile.one_liner}\n"
            f"Target ICP: {profile.target_icp}\n"
            f"Niche keywords: {kw_str}\n"
            f"Competitors to reverse-engineer: {comp_str}\n"
            "Return 2-4 podcast_queries and 2-4 web_queries (for newsletters/blogs)."
        )
        try:
            queries, _, _ = router.call_structured(
                role="scout",
                system_prompt=sys_prompt,
                user_prompt=user_prompt,
                schema_cls=ScoutQueries,
                run_id=run_id,
                node_name="scout_queries",
                max_tokens=max_tokens,
            )
        except NoLLMProviderError:
            queries = build_deterministic_queries(profile)

    with httpx.Client(headers={"User-Agent": USER_AGENT}, follow_redirects=True) as client:
        with ThreadPoolExecutor(max_workers=3) as pool:
            f_pod = pool.submit(discover_podcasts_itunes, queries.podcast_queries, db, client, 4)
            f_web = pool.submit(discover_newsletters_and_blogs, queries.web_queries, db, client, 3)
            f_hn = pool.submit(
                discover_hn_newsletter_blogs,
                profile.competitors,
                profile.niche_keywords,
                db,
                client,
            )

            all_candidates: List[PartnerCandidate] = []
            for fut in (f_pod, f_web, f_hn):
                try:
                    all_candidates.extend(fut.result())
                except Exception:
                    continue

    return all_candidates

