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

THESIS: ReachBridge is a soft neumorphic founder distribution intelligence workspace. The craft comes from tactile raised panels, inset controls, readable candidate research, and evidence-led decisions. Every number, quote, status, and verdict remains grounded in ReachBridge's real state; the UI does not borrow CRM conventions that obscure the human decision gate.
OWN-WORLD: Neumorphic grey canvas (#E8E8E8), paired white (#FFFFFF) and grey (#D0D0D0) shadows, graphite type (#3F3F46 / #52525B), compact pastel blue (#C8E0F4) and pink (#F5E0E8) icon tiles, violet focus/progress (#7B68EE), and darker semantic verified/caution/blocked text paired with tier words; Inter for interface and reading copy, JetBrains Mono only for telemetry and measured values; raised cards, inset form controls, rounded pill buttons, shallow depth on dense evidence lists.
STORY: A founder opens ReachBridge and sees the current mission, weekly time budget, truthful scan counts, and one clear way to run discovery. Discovery presents the full candidate list with search, channel and activity filters, and clear status semantics. Selecting a candidate opens a focused evidence inspector. The founder reviews the three decision gates, margin and weekly time caps, and commits explicitly before any kit is generated.
FIRST VIEWPORT: Compact light navigation rail with grouped Workspace, Tools, and System links; contextual startup header with status, URL and fetch action; Overview opens on a plain-language mission, configured manual baseline, authentic metrics, and one "Run Weekly Discovery" action. Discovery uses a full-width list/table hybrid with concise counters, search, channel/activity/tier filters, sort and list/graph toggle; candidate evidence opens in a focused side inspector instead of a cramped permanent two-column split.
FORM: Neumorphism from the user's preferred style guide. Keep the reading and evidence surfaces high contrast because ReachBridge is a data-dense decision workspace; reserve pastel tints for compact chips and use paired shadows for depth.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Motion Thesis

- **Focal moment:** Clear workspace transitions and direct manipulation of the real overlap graph and break-even controls; evidence panels stay still and legible.
- **Continuity:** Subtle shared-layout selection across navigation and filters; a light, proportioned evidence inspector that does not use blur as decoration.
- **Feedback:** Small count-up only for real metrics, clear scan progress, copy confirmation, and a quiet state indicator for an active scan or paused human gate.
- **Budget:** Cursor spotlight mutates CSS custom properties directly via DOM refs without React state re-renders; `MotionConfig reducedMotion="user"` and CSS `@media (prefers-reduced-motion: reduce)` disable spatial travel while keeping opacity/color state feedback intact.
