# ReachBridge — Weekly Distribution-Partner Agent

**ReachBridge** helps early-stage startup founders turn hours of weekly partner hunting into minutes of verified, margin-safe distribution—using free-tier AI models (`Groq`, `Google AI Studio`, `Mistral`, `Ollama`), live public feeds, deterministic anti-hallucination guardrails, and a durable LangGraph human-in-the-loop checkpoint.

## Architecture Highlights
1. **Reverse-Competitor Scout:** Queries free public feeds (Apple iTunes Podcast Search + RSS, Substack/Blog RSS, YouTube public Atom RSS, GitHub REST API, HN Algolia, DuckDuckGo) to find channels covering your niche or featuring your competitors.
2. **Zero-Token Deterministic Firewall:** Drops channels inactive `>45` days, verifies `HTTP 200` & public `/guest` or `/partners` links (zero private PII scraping), computes a transparent `0–100` Leverage Score, and enforces LTV/COGS margin ceilings.
3. **Cross-Model Strategist ↔ Red-Team Critic Loop:** Strategist drafts `<145`-word citation-backed pitches and Plug-and-Play Partner Kits; a distinct model family acts as Red-Team Critic alongside deterministic anti-slop & quote-grounding verifiers.
4. **Durable LangGraph Human Checkpoint (`interrupt()` / `SqliteSaver`):** Pauses execution until the founder arbitrates Critic flags, locks offer terms under the Margin Guard, enforces their weekly time budget, and logs a rationale.
5. **Break-Even Negotiation & Closed-Loop Memory:** Evaluates pasted sponsor quotes against deterministic break-even math, exports `.md`/`.csv`/`.ics`, and learns from logged weekly conversion outcomes.

## Quick Start

```bash
cd reachbridge
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # Add free GROQ_API_KEY / GEMINI_API_KEY / MISTRAL_API_KEY or run Ollama locally
uvicorn server:app --host 0.0.0.0 --port 8000
```

Then open `http://localhost:8000` in your browser.

## Run Automated Verification Suite

```bash
pytest -v
```

# startup-distribution-partner-agents
# startup-distribution-partner-agents
# startup-distribution-partner-agents
