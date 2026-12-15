# Progressive Disclosure Flow — Implementation Plan

> **Historical frontend plan:** This describes an earlier UI polish pass, not current feature scope. The frontend is considered sufficient for this project phase; prioritize evidence, founder decision quality, and outcome learning as described in [README.md](README.md) and [HACKATHON_EVIDENCE_PLAN.md](HACKATHON_EVIDENCE_PLAN.md).

## Guiding Principle
**Nothing important is removed.** Everything the user needs is still reachable, but the default view is streamlined. Information is revealed step-by-step as the user clicks through a professional workflow, exactly as the user requested: "when user click this then he need to see further information, like that's how actually things work ... a flow of info, very professionally."

---

## Overview of Flow Per Workspace

| Workspace | Default View (first screen) | On First Click/Expand | On Subsequent Clicks |
|-----------|----------------------------|----------------------|----------------------|
| **Discovery** | Channel list/masthead + KPI band + filter controls | Select a channel → dossier opens with verification seal, title, meta | Evidence excerpts collapse; unverified/stripped accordion; reach override inline |
| **Checkpoint (Approvals)** | Queue of partners needing decisions + weekly cap + primary CTA | Select a partner → brief triptych + form appears inline | Verdict controls persist; critic audit expandable; outreach drawer |
| **Breakeven (Calculator)** | Quote controls (partner, fee, reach, CTR, conv) + recommendation bar | Chart + sensitivity grid appear below controls after computation | Counter-offer drawer expands on button; sensitivity table toggle |
| **Kits (Outreach)** | Generated kits list + summary | Select a kit → full draft + copy/export controls | Export, edit, and resend flow |
| **Audit (Outcomes)** | Outcomes table + calibration form | Select an outcome → edit form + delete | Delete / re-calibrate |

---

## 1. Discovery Workspace — "Channel → Gate → Verdict → Evidence"

### Current problem
The gate banner (`awaiting_human`) appears immediately above the dossier, before the user has identified which channel they're looking at. Evidence excerpts are always visible. The "fetched at" timestamps add noise.

### New flow
1. **Load** — KPI band (verified count + tier bars) + channel list (left) + empty state prompting "select a channel"
2. **Select a channel** (SpotlightCard click) → Right column reveals the **dossier masthead** with the channel name, verification seal, HTTP status, days ago, channel type, feed URL button
3. **Gate appears only when status = awaiting_human** — "Paused at Human Decision Gate" banner slides in below the masthead (not before). The user now has context: *this is the channel, here's the gate, now I decide.*
4. **Evidence excerpts** — verified verbatim claims appear in a collapsible section ("Verified Feed Excerpts") that the user expands when they want to read quotes. No "fetched at" timestamps on the main view.
5. **Unverified / Stripped accordion** — collapsible, spring‑height, labeled "Unverified / Stripped Records". Expands on demand.
6. **Decision gate button** — always present when `awaiting_human`, labeled "Open Decision Gate", navigates to Checkpoint.

### UI changes (DiscoveryWorkspace.tsx)
- Move the gate SpotlightCard **below** the dossier masthead in reading order (masthead → gate → tier badks → evidence).
- Remove "fetched at" from the masthead metadata line (keep only: HTTP status, days ago, posts/mo, channel type, feed URL).
- Collapse the verified excerpts section by default; header says "Verified Feed Excerpts ({count})" — expands on click.
- Collapse the unverified/stripped accordion by default; header says "Unverified / Stripped Records" — expands on click.
- Keep the gate banner but repositioned; its content stays the same (viable count, green overlap count, "Nothing is sent until you decide").

### Visual polish
- Masthead: thinner padding, tighter vertical rhythm, the verification seal sits left of the channel name.
- Gate banner: soft gradient background (from `#211A12` via `#211A12` to `#F7FBFA`), subtle pine‑cone icon, font‑weight bold for the "Paused at Human Decision Gate" label.
- Excerpt cards: keep SpotlightCard styling but remove the ping animation from inside excerpt list (it was for live crawl — now optional drawer only).

---

## 2. Checkpoint Workspace — "Brief → Audit → Verdict → Outreach"

### Current problem
The order is: verdict form first, then brief triptych (case for / risks / gaps), then critic audit accordion, then outreach controls. New users don't know where to start.

### New flow
1. **Queue list** (left column) — always visible. Shows which partners need decisions, with their current verdict (approved/rejected/no verdict). Pending count + weekly cap at top.
2. **Select a partner** (click a queue card) → Right column reveals the partner's profile: name, channel type, reach, days inactive, overlap status.
3. **Decision Brief Triptych** appears **first** above the form — three stacked cards:
   - **Case For** (pro arguments, up to 3 items from the brief)
   - **Risks** (critic blockers, up to 5 items)
   - **Gaps** (unverified claims, up to 5 items)
   *These are the "what I need to consider" step.*
4. **Verdict & Outreach Controls** appear **below** the brief — a persistent row with:
   - Verdict pills (Approve / Override AI / Reject)
   - Deal Format dropdown
   - Offer Type dropdown
   - Focus Minutes input
   - Offer Summary / Rationale fields
   - Outreach Email textarea (with word‑count / max‑pitch‑words indicator)
   - Predicted Outcome + Expected Signups
5. **Critic Audit** — collapsible accordion titled "Strategist / Critic Audit ({count})", appears below the verdict row. Expands on demand for detail.
6. **Commit CTA** — primary button "Commit Decisions & Generate Kits" stays at the bottom of the right column, disabled until all pending partners are reviewed.

### UI changes (CheckpointWorkspace.tsx)
- Reorder the `order-*` classes so the brief triptych becomes `order-1`, critic audit becomes `order-2`, verdict/outreach controls become `order-3`.
- The masthead/partner header stays `order-1` (already there). The brief triptych moves **above** the critic audit.
- Keep the verdict row at the bottom of the profile section (it was `order-4`, now `order-3` after the brief moves up).
- Mark as Reviewed button stays right below the partner header, before the brief.
- Collapse the critic audit by default; expand on click.
- The "Commit Decisions" primary button stays visible and primary; its label changes based on state:
  - If pending reviews remain: "Review X Pending Proposal"
  - If invalid decisions: "Fix X Invalid Decision"
  - If over budget: "Over Weekly Cap — Reduce Focus Time"
  - If ready: "Commit Decisions & Generate Kits"

### Visual polish
- Brief triptych cards: elevated (`lift-card`), subtle shadow, left‑aligned titles, body text with `leading-relaxed`.
- Critic audit: same card style, but collapsed by default (height: 0, opacity: 0).
- Verdict row: consistent button styling, decision pills with soft fill bg, hover states.
- Weekly cap progress bar: keep existing style, add "over cap" warning inline.

---

## 3. Breakeven Workspace — "Controls → Chart → Counter‑Offer"

### Current problem
The profit chart and sensitivity table are always visible taking up screen real estate. The bar panel uses absolute positioning (`h-[124px] w-full items-end justify-center`) that doesn't ground to a baseline.

### New flow
1. **Quote controls** (left column) — partner selector, flat fee ask, rev‑share %, reach (blank = unknown), CTR %, click‑to‑paid conv %, partner quote note, "Verify & Draft Counter-Offer" primary button.
2. **Chart appears below controls** — ProfitChart component rendered under the controls. Shows the frontier curve (gross + net lines) with:
   - Labelled € gridlines at quarter ticks (€0, €511, €997, €1,482, €1,968 etc.)
   - End‑point markers on the gross (teal) and net (peach) lines, with white strokes so they read on light ground
   - Zero line stays dashed and stronger
3. **Paired bar panel** — replaces the old floating bar layout. Now sits on a **baseline rule** (`border-b border-slate-700/20`) instead of `h-[124px]` absolute div. Each conversion rate shows a bar whose height corresponds to net profit (or break‑even reach if reach unknown). Active bar highlighted with aqua ring.
4. **Sensitivity table** — collapsible "CTR x Conversion Sensitivity" section, collapsed by default. Expands on button click ("16‑Row Table / Hide 16-Row Table").
5. **Counter‑offer drawer** — the counter‑offer summary, subject, and body are **collapsed by default**. A button "Copy Counter‑Offer" appears below the chart; on click the drawer expands, revealing the pre‑written reply subject/body and a Copy button. On copy, the button reads "Copied".

### UI changes (BreakevenWorkspace.tsx)
- Move the ProfitChart to appear **after** the 3‑metric verdict strip and **before** the paired bar panel.
- Replace the `flex h-[124px] w-full items-end justify-center border-b border-slate-700/20` wrapper with a grounded baseline rule. The bar `div`s now have `height: ${hPct}%` relative to this container.
- Add euro labels on the quarter‑tick gridlines in ProfitChart (already done in prior edit — keep).
- Add end‑point marker circles on the gross and net frontier lines (already done — keep).
- Collapse the sensitivity table by default; the "16‑Row Table" button toggles it.
- Collapse the counter‑offer drawer by default; "Copy Counter‑Offer" button toggles it.
- The recommendation paragraph stays visible below the chart.

### Visual polish
- Chart gridlines: euro‑denominated, 1pt stroke, `#56726B` text, calibrated to min/max profit.
- End‑point markers: small circles (r=3.5/4) with white stroke, centered on the last gross/net point.
- Bar panel: baseline rule `#F7FBFA/90` (the same light mist gray as the KPI band), bars with soft shadow, active bar with `ring-1 ring-white/50`.
- Sensitivity cells: keep heatmap coloring (safe/warn/danger), add subtle ring when near current assumptions.
- Counter‑offer drawer: soft fill, divider between subject/body, Copy button with checkmark state.

---

## 4. Kits Workspace — "Generated Kits → Edit → Export"

### Current problem
(We'll keep this simple — maintain existing layout but ensure the flow from Checkpoint → Kits is smooth.)

### New flow
1. **Kits list** — cards showing each generated outreach kit (subject + body preview).
2. **Select a kit** — opens a read‑only view with the full subject/body, plus Edit and Resend buttons.
3. **Edit** — opens a textarea overlay; changes auto‑save to draft; Cancel/discard.
4. **Resend** — triggers a new negotiate API call with the edited pitch.

### UI changes
- Minimal — ensure the "Open Outreach Kits" button from Checkpoint focuses focus into the kits area.
- Keep existing card layout, but add a "Ready to send?" badge if all decisions are committed.

---

## 5. Audit Workspace — "Outcomes → Calibrate → Outcomes Table"

### Current problem
Outcomes table + calibration form are always visible.

### New flow
1. **Outcomes table** — condensed, collapsed by default. Header shows count + "Calibrate outcomes" button.
2. **Calibration form** — appears below the table on button click. Fields: outcome name, status, signups, GP, net profit.
3. **Select an outcome** — inline edit; save changes.

### UI changes
- Collapse the outcomes table by default.
- Add a "Calibrate outcomes" CTA button above the table.
- On click, reveal the calibration form and make the table rows editable inline.

---

## 6. Cross‑Workspace UI Patterns

### Sidebar (always visible)
- Persistent navigation: Discovery | Calculator | Approvals | Outreach Kits | Outcomes
- Highlight the current workspace with the aqua focus ring (`#5ED3CF`) and a soft shadow.
- Show badges: viable count, pending reviews, kits generated, outcomes calibrated.

### Top bar (always visible)
- Profile avatar + name
- Status badge (running/completed/awaiting_human/idle)
- Quick actions: Find verified partners (launch scan), Import profile URL, Guardrails config
- workspace label reflecting current step

### Drawer (optional, on demand)
- **Inspector Drawer** — remains as the "telemetry / extra info" pane. Contains: live crawl speed graph, per‑excerpt fetched timestamps, full API logs. Hidden by default; user opens it when they want deep‑dive data.
- **Demo / Guardrails drawers** — unchanged, remain as sidebar icons.

### Focus-visible states
- All interactive buttons/links get `focus-visible:ring-2 focus-visible:ring-[#5ED3CF]` (already applied to OverlapNetwork; apply broadly).
- Skip‑to‑content link stays top of page.
- Focus rings on input elements match the aqua accent.

### Reduced motion
- If `prefers-reduced-motion: reduce` is set, skip the IntroSequence animation, skip view‑transition animations, use instant layout changes.

---

## 7. Migration Path (step-by-step, no broken builds)

| Phase | File(s) | Change | Verify |
|-------|---------|--------|--------|
| **0** | `App.tsx` | Ensure `navigateWorkspace` uses view transition; keep lazy‑loading of workspaces | `npm run build` passes |
| **1** | `DiscoveryWorkspace.tsx` | Move gate below masthead; collapse excerpts/accordions; remove "fetched at" from masthead | Build + Chrome screenshot of new reading order |
| **2** | `CheckpointWorkspace.tsx` | Reorder `order-*`: brief triptych → critic audit → verdict row; collapse critic audit; keep primary CTA at bottom | Build + pytest 19 passed |
| **3** | `BreakevenWorkspace.tsx` | ProfitChart before bar panel; baseline rule instead of absolute h‑[124px]; collapse sensitivity table & counter‑offer drawer; add euro gridline labels + end‑point markers (already in ProfitChart) | Build + Chrome screenshot of chart polish |
| **4** | `ProfitChart.tsx` | Keep euro gridline labels; keep end‑point markers; verify both variants work | Build + detector clean |
| **5** | `OverlapNetwork.tsx` | Keep focus‑visible ring `#5ED3CF` + shadow (already done) | Build |
| **6** | `index.css` / `DESIGN.md` / `.impeccable/design.json` | Update token docs to reflect new ordering & collapsed defaults | Build + `impeccable detect` clean |
| **7** | All workspaces | Add `focus-visible:ring-2 focus-visible:ring-[#5ED3CF]` to any interactive elements still missing it | Build + manual keyboard test |
| **8** | Final run | `npm run build`; `pytest -q`; `impeccable detect --json --changed`; Chrome screenshots of all 5 workspaces in flow | All green |

---

## 8. Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Reordering `order-*` breaks layout on some viewport sizes | Test at 320px, 1024px, 1920px; the `grid-cols-12` structure is stable, `order` is CSS‑only |
| Collapsing sections lose user data (e.g., filled inputs) | All inputs remain in the DOM; collapse only changes `display`/`visibility` + height animation. State is preserved in React state. |
| Users rely on "fetched at" timestamps for audit | Kept in the optional **Inspector Drawer** (not on main screens). A migration link can surface them on demand. |
| The gate banner disappearing surprises some users | Add a subtle "New: gate appears after channel selection" inline note on first load (can be dismissed). |
| Sensitivity table collapse/expand cuts off text | Use `overflow-x: auto` on the table wrapper; keep `tabIndex={0} role="region" aria-label` intact. |

---

## 9. Success Criteria (what "done" looks like)

- [ ] **Discovery**: New user lands, sees channel list → clicks one → masthead + verification info appears → gate banner appears below it → evidence excerpts collapse on demand. No "fetched at" on main view.
- [ ] **Checkpoint**: New user sees queue → selects partner → brief triptych (case for / risks / gaps) appears first → verdict + outreach controls below → critic audit collapsible below that → primary CTA at bottom.
- [ ] **Breakeven**: New user sees controls → chart renders with euro gridlines and end‑point markers → bar panel sits on baseline rule → sensitivity table collapsed by default → counter‑offer drawer collapsed by default.
- [ ] **All workspaces**: `focus-visible` rings aqua `#5ED3CF` on every interactive element; skip‑to‑content works; reduced‑motion disables intro; build passes (tsc + vite); `impeccable detect` returns `[]`; pytest 19 passed.
- [ ] **Chrome screenshots**: Discovery dossier in new order, Approvals brief‑first, Calculator chart with labelled grid + end dots, Kits list, Audit calibration form collapsed.

---
*This plan keeps every piece of data the hackathon requires, but reorganizes it into a professional, step‑by‑step flow that a new user can understand without cognitive overload. The core math, data fetching, and export functionality are completely untouched.*
