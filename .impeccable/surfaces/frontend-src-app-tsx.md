---
version: 2
slug: "frontend-src-app-tsx"
primary_target: "frontend/src/App.tsx"
related_targets: ["frontend/src/workspaces/DiscoveryWorkspace.tsx","frontend/src/workspaces/CheckpointWorkspace.tsx","frontend/src/workspaces/KitsWorkspace.tsx","frontend/src/workspaces/BreakevenWorkspace.tsx","frontend/src/workspaces/AuditWorkspace.tsx"]
---

# Surface brief — ReachBridge workbench (primary target: frontend/src/App.tsx)

Scope: full-surface visual world replacement (shell + 5 workspaces + drawer + network graph + profit chart), preserving all API contracts, LangGraph HITL gate integrity, unit-economics math, and responsible-AI truthfulness rules.
Mode: Operate (with hackathon judge evaluation lens — immediate 10-second comprehension and high-craft animated polish).
Audience: Hackathon judges evaluating unassisted on desktop/laptop, plus early-stage startup founders executing weekly distribution verification.
Dials: DESIGN_VARIANCE=8, MOTION_INTENSITY=9, VISUAL_DENSITY=6.

## Direction contract

THESIS: ReachBridge re-skinned in the Vaulto reference world — a judge opening it should feel the same composed, luminous, panel-built confidence as the reference dashboard, while every number, quote, and verdict remains ReachBridge's own verified evidence; it refuses both the generic purple SaaS template and a copy of finance widgets with invented balances.
OWN-WORLD: Near-black graphite canvas (#0A0A0B) with a soft top-centre luminance, smoked panels (#141518 → #1C1D20, 16px radius, 1px white/8 hairlines, inset top specular), signal orange (#D93A06 solid AA, #FF7A45 text) for the single primary action, luminous verdict triad (emerald #3ECF8E verified, amber #EFB44F adjacent/gate, red #FF8A75 blocked) always with explicit tier words; Host Grotesk sentence-case labels over large white values, JetBrains Mono only for real telemetry (HTTP, CPA, timestamps); fine chart grids, still graph edges, quiet spotlight sheen.
STORY: A judge opens ReachBridge and immediately reads the verified-partner headline numbers in a Vaulto-style KPI band, scans the dark channel index, inspects a spotlight-lit evidence dossier, steps via View Transitions through break-even stress-testing, the human Decision Gate, outreach kits, and outcome calibration — understanding within seconds that nothing is sent until a human commits, at $0.00 AI cost.
FIRST VIEWPORT: Grouped dark left rail (wordmark + orange mark, active item soft white pill, counts right-aligned, real AI-spend card pinned bottom); Vaulto header — startup name + status chip left, startup-URL omnibox centre, Fetch ghost pill + orange "Find verified partners" pill; slim real telemetry subline; Discovery opens on a KPI band (viable count large, overlap/adjacent/dropped tier counts, 29-cell tier waffle) above the dark index/dossier split, gate CTA orange in the dossier banner.
FORM: Vaulto smoked-graphite command dashboard translated to ReachBridge's five-step partner desk — seed: none (pinned) "i want my UI/UX to look like this design , this is the inspiration" + confirmed "Full dark Vaulto".
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Motion Thesis

- **Focal moment:** View Transitions API (`document.startViewTransition`) cross-morphing between workspaces and Discovery List/Graph modes, paired with cursor-tracking spotlight sheen across smoked-glass evidence surfaces and animated profit/topology data rendering.
- **Continuity:** Spring-physics `layoutId` shared pills (`motion/react`) gliding across sidebar navigation, workflow step conduit, Discovery filter tabs, Kits correspondence tabs, and Drawer sections; spring slide-in InspectorDrawer with backdrop blur.
- **Feedback:** Smooth eased `AnimatedNumber` count-ups on KPIs and break-even outputs, tactile `0.97` press compression on buttons, animated check confirmations on copy/save, and pulsing signal indicators restricted strictly to active scans and paused human-gate items.
- **Budget:** Cursor spotlight mutates CSS custom properties directly via DOM refs without React state re-renders; `MotionConfig reducedMotion="user"` and CSS `@media (prefers-reduced-motion: reduce)` disable spatial travel while keeping opacity/color state feedback intact.
