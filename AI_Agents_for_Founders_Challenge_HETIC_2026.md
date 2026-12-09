# AI Agents for Founders Challenge — HETIC 2026

> *"Create AI agents that give founders back their most valuable asset: time to think."*  
> *"AI should not think for founders. It should free them to think better."*

## 1. Overview & Eligibility

| Item | Details |
|---|---|
| **Organizer** | **HETIC** (Paris-based digital school; hosted under its Master's program for future CMOs) |
| **Format & Scope** | Online, Public — Worldwide (excluding standard exceptions in official rules) |
| **Prize Pool** | **€1,000 cash** (Grand Prize: €600 · Runner-up: €250 · Critical Thinking by Design Award: €150) |
| **Categories** | Low/No Code · Machine Learning/AI · Productivity |
| **Eligibility** | Higher-education / college students, **18+** and above legal age of majority in country of residence (companies/professional orgs excluded) |
| **Team** | **Required — 2 to 4 members** |
| **Key Links** | [Challenge Page](https://ai-agents-founders-hetic-26.devpost.com/) · [Submit](https://devpost.com/submit-to/31480-ai-agents-for-founders-challenge-hetic-2026/manage/submissions) · [Rules](https://ai-agents-founders-hetic-26.devpost.com/rules) · [Resources](https://ai-agents-founders-hetic-26.devpost.com/resources) · [Participants](https://ai-agents-founders-hetic-26.devpost.com/participants) · [Discussions](https://ai-agents-founders-hetic-26.devpost.com/forum_topics) · [Updates](https://ai-agents-founders-hetic-26.devpost.com/updates) · [Gallery](https://ai-agents-founders-hetic-26.devpost.com/project-gallery) |
| **Team & Contact** | Find teammates via the Participants page or [Discord](https://discord.com/invite/HP4BhW3hnp). For questions, email the hackathon manager (address not listed in source). |

---

## 2. Schedule & Deadline Conflict

| Milestone | Date & Time |
|---|---|
| Registration opens | Mid-October 2026 |
| Kick-off & submissions open | 16 November 2026, 9:00 AM CET (Paris) |
| **Submission deadline (conflict)** | **18 Dec 2026, 5:00 PM CET (Paris)** *(per description, email & checklist)* **vs. 19 Dec 2026, 3:30 AM IST / GMT+5:30** *(per Devpost header)* |
| Judging | 19 December 2026 – 8 January 2027 |
| Winners announced | Week of 11 January 2027 |

> [!WARNING]
> **Confirm the deadline:** The two cutoffs above are not equivalent times. Verify the authoritative deadline on the live Devpost submission page or with HETIC before submitting.

---

## 3. Core Project Requirements

Build a **working AI agent or multi-step AI workflow** that satisfies all four pillars:

1. **Automate/accelerate one concrete founder task:** Focus on a single repetitive step (e.g., market scans, lead lists, meeting summaries, competitor tracking, first drafts) rather than a broad, unfocused assistant.
2. **Include at least one human checkpoint:** The founder must review, challenge, or validate outputs before any decision or external action occurs—keeping human judgment central.
3. **Show reasoning or sources:** Make outputs inspectable and verifiable where relevant.
4. **Comply with the Equal Access AI Policy** (see below).

### Project, AI & Data Rules
- **Runtime models (strict):** Must run **exclusively** on free-to-access models—either open-weight models or free tiers of commercial APIs. Paid credits, paid API plans, and premium subscriptions are prohibited at runtime.
- **AI-assisted building:** Using AI to write code or design workflows is allowed, **if declared**.
- **Frugality:** Free-tier limits change often—verify current limits, quote them in your AI Disclosure Statement, and design efficiently (cache results, keep prompts short, call models only when needed).
- **Secrets:** Never expose API keys or credentials in your repository, demo video, or workflow export.
- **Creation window & reuse:** Must be built during the submission period (starting 16 Nov 2026). Pre-existing libraries, templates, and open-source components are allowed if declared.
- **Data & IP:** No third-party personal data without a valid legal basis (synthetic or public data strongly recommended). No IP infringement or illegal, offensive, or harmful content.
- **Verification:** Judges may request a live demo or extra evidence; undeclared paid AI or false declarations result in **disqualification**.

---

## 4. Suggested Free Stack

*Verify current free-tier limits before building; none of these specific tools are mandatory.*

| Category | Tools & Free Access Stated |
|---|---|
| **Models & Inference** | [Hugging Face](https://huggingface.co) (free rate-limited Inference API) · [Ollama](https://ollama.com) (unlimited local open-weight models) · [Google AI Studio](https://aistudio.google.com) (Gemini free tier, daily limits) · [Groq](https://console.groq.com) (fast open-weight inference, rate-limited) · [Mistral AI](https://console.mistral.ai) (free experimentation plan) · [OpenRouter](https://openrouter.ai) (selection of free models) |
| **Agents & Automation** | [n8n](https://n8n.io) (free self-hosted Community Edition) · [Make](https://www.make.com) (free plan) · [LangChain / LangGraph](https://www.langchain.com) (open source, Python/JS) · [Flowise](https://flowiseai.com) (open-source, self-hosted) |
| **Repo, Diagrams & Video** | [GitHub](https://github.com) · [Excalidraw](https://excalidraw.com) · [YouTube](https://www.youtube.com) · [Vimeo](https://vimeo.com) |

---

## 5. Recommended Build Path & Agent Ideas

### 7-Step Build Process
1. **Pick one task** a founder actually performs (e.g., weekly competitor scan).
2. **Time the manual baseline** by doing the task once yourself.
3. **Design the agent + human checkpoint** (what the agent automates vs. what the human validates/decides).
4. **Build with free models** and log every model, provider, and tool used.
5. **Test with ≥2 people outside your team**—they must be able to run it unassisted.
6. **Measure time saved** by comparing the agent-assisted run against your manual baseline.
7. **Record demo (≤3 min) & submit** on Devpost.

### Example Agent Ideas *(or invent your own)*

| Stage | Agent Idea | Human Checkpoint |
|---|---|---|
| **Ideation** | Scan forums & reviews for recurring customer pain points | Founder chooses which problems are worth solving |
| **Customer discovery** | Draft interview guides & summarize notes into insights | Founder validates insights against what they heard |
| **Market research** | Build competitor map from public sites & pricing pages | Founder checks sources & decides positioning |
| **Lead generation** | Qualify target companies against an ICP | Founder approves each lead before outreach |
| **Go-to-market** | Draft personalized outreach messages per segment | Founder edits & approves messages before sending |
| **Investor preparation** | Challenge a pitch deck with likely investor questions | Founder decides which answers & edits to keep |

---

## 6. Submission Requirements & Pre-Submission Checklist

- [ ] **English Devpost page:** Project page in English (detailed docs may be in French if an English summary is included).
- [ ] **Demo video (≤3 min):** Hosted on YouTube or Vimeo; shows a complete run with the **human checkpoint clearly visible**.
- [ ] **Free judge access:** Deployed link, test environment, or workflow export with setup instructions so judges can test at zero cost.
- [ ] **Public repo or workflow export:** Includes clear installation/setup instructions.
- [ ] **No exposed secrets:** Zero API keys or credentials in repo, video, or workflow export.
- [ ] **Architecture diagram:** Explains the system clearly.
- [ ] **AI Disclosure Statement:** Lists every model, provider, tool, its role, plan/tier used, **current quoted free-tier limits**, and estimated tokens/calls per run (plus any AI coding/design assistance).
- [ ] **Time-Saved Report:** Explains before/after workflow, manual baseline vs. agent-assisted duration, and measured or reasonably estimated time saved.
- [ ] **Human Judgment section:** Explains what the agent does, what the human decides, and why the human retains that decision.
- [ ] **Responsible AI section:** Covers data used, privacy, known limitations, bias, and failure cases.
- [ ] **Submitted on time:** Before the confirmed deadline (confirm **18 Dec 5:00 PM CET** vs. **19 Dec 3:30 AM IST**).

---

## 7. Judging Criteria & Judges

*Jury decisions are final. Judges may request a live demo or additional information.*

| Criterion | Weight | Focus |
|---|---:|---|
| **Business value & time saved** | 25% | Solves a real founder problem with credible, measured time savings |
| **Human judgment by design** | 20% | Strengthens the founder's critical thinking instead of replacing it |
| **Agent design & reliability** | 20% | Coherent, robust, reproducible workflow with good error handling |
| **Frugality & accessibility** | 15% | Smart use of free models/resources; reusable by anyone |
| **User experience** | 10% | Usable by a founder without help from the team |
| **Documentation & responsible AI** | 10% | Transparent, well-documented, honest about limits |

### Panel of Judges
- **Michael NGUYEN** — Data / IA entrepreneur
- **RIJI KRISHNAN** — IT Senior Manager and Principal Architect
- **Prabhas Kumar** — Consultant in Boston Consulting Group (BCG)
- **Yunjie Yao** — Co-founder & CEO @ kuku
- **Sumit Bhasin** — Platform & AI Engineering Leader — Agentic AI · Cloud · Kubernetes · SRE — Building AI-driven platforms at scale — Ex-Walmart, TJX
- **Sudhindra Desai** — Engineering Leader, Agentic Payments @ Visa — Building Agents That Think, Remember & Pay Their Way
- **Jhan Liufu** — NeuroAI research @ Caltech
- **Abhishek Bora** — EAD digital growth at All Star Elite
- **Vasanthi Dande** — Application Engineer II @ HCA Healthcare — Vue — Python — React — React Native — PostgreSQL — Certified Vue Developer — Certified Google Cloud
