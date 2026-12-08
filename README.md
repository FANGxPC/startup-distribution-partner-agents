# ReachBridge — Spatial Multi-Agent Distribution Studio

**ReachBridge** helps early-stage startup founders turn hours of weekly partner hunting into minutes of verified, margin-safe distribution—combining **LangGraph** cyclic debate & durable human checkpoints, live public feeds, deterministic anti-hallucination guardrails, and an interactive **React + React Flow + Tailwind** studio UI.

## Judge Flexibility (Zero-Setup to Multi-Model)
- **All 6 Free Providers Supported:** Groq, Google AI Studio (Gemini), OpenRouter (`:free` models), Mistral AI, Hugging Face Inference API, and any local Ollama model.
- **Zero-Key Extractive NLP Mode:** Even if you have zero API keys and no Ollama installed locally, ReachBridge runs 100% live feed ingestion (`iTunes`, `Substack/Blog RSS`, `YouTube Atom`, `GitHub`, `HN Algolia`) and deterministic quote/margin extraction without crashing or faking data.

## Quick Start (Python Only — Prebuilt React UI Included)

```bash
cd reachbridge
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Optional: add any free key (Groq, Gemini, OpenRouter, Mistral, HF)
uvicorn server:app --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000` in your browser.

## Run Automated Verification Suite

```bash
pytest -v
```
