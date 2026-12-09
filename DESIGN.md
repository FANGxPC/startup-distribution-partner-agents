---
name: ReachBridge
description: "Distribution Partner Verification & Deal Workbench — Vaulto Petrol Command design system"
colors:
  primary: "#0E7C86"
  primary-deep: "#0A5E6B"
  primary-ink: "#5ED3CF"
  primary-bright: "#7FE3DC"
  positive: "#2FBF71"
  positive-deep: "#12855C"
  positive-text: "#3ECF8E"
  warn: "#F0B87E"
  warn-text: "#F6C79B"
  danger: "#FF5A45"
  danger-text: "#FF8A75"
  canvas: "#081114"
  rail: "#0A1519"
  surface: "#102027"
  surface-elevated: "#16242B"
  surface-inset: "#0A1418"
  border-hairline: "rgba(255,255,255,0.08)"
  border-strong: "rgba(255,255,255,0.14)"
  text-ink: "#EFF6F4"
  text-body: "#D3E0DC"
  text-secondary: "#93ABA3"
  text-muted: "#7F9A92"
  text-label: "#A7BDB6"
typography:
  display:
    fontFamily: "Clash Display, Satoshi, -apple-system, sans-serif"
    fontSize: "2rem"
    fontWeight: 740
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Clash Display, Satoshi, -apple-system, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Satoshi, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  body:
    fontFamily: "Satoshi, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
  label:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
rounded:
  sm: "6px"
  brand: "7px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  panel: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
---

# Design System: ReachBridge

## Overview

**Creative North Star: "Vaulto Petrol Command"**

ReachBridge is a deep petrol-graphite partner-verification desk modelled on the Vaulto reference dashboard: smoked panels over a deep canvas, a grouped navigation rail, a centred URL omnibox, large white headline numbers over sentence-case muted labels, and one deep-teal primary action per screen. Every number, quote, and verdict is ReachBridge's own verified evidence — the reference supplies the craft (density, panel rhythm, chart discipline), never invented finance widgets. **Clash Display** carries display/numbers and **Satoshi** carries reading copy; **JetBrains Mono** carries only real telemetry (HTTP codes, CPA, timestamps, word counts) with tabular numerals.

**Key Characteristics:**
- Graphite canvas (`#081114`) with a soft top-centre luminance; translucent smoked-glass panels (alpha gradients + backdrop blur over an ambient orange/emerald glow field, 16px radius, 1px `white/10` hairlines, inset top specular).
- Deep teal (`#0E7C86` solid — white bold text at AA 4.6:1; `#5ED3CF` for text/accents on dark) reserved for the single primary action (`.btn-primary` pill). Active filters/tabs use soft white pills, never orange.
- Semantic verdict triad, always with explicit tier words: Verified Emerald (`#3ECF8E`), Caution Amber (`#F0B87E` / `#F6C79B` text), Blocked Crimson (`#FF5A45` / `#FF8A75` text); solid verdict fills deepen for white text (`#12855C`, `#B45309`, `#C02718`).
- Full `prefers-reduced-motion` parity; graph edges stay still (layout is the information).

## Colors

### Primary (Deep Teal)
- **Signal** (`#0E7C86`): `.btn-primary` fill, brand marks, active conduit, slider thumbs, focus-adjacent accents.
- **Deep** (`#0A5E6B`): pressed/active orange, stronger borders.
- **Ink** (`#5ED3CF`): links and accent text on dark (7.1:1 on panel).
- **Bright** (`#7FE3DC`): hover accents, selected graph nodes.

### Neutral (Graphite Stack)
- **Canvas** (`#081114`): root background; body adds faint top luminance, orange corner wash, emerald lower wash, fine grain (soft-light, 3%).
- **Rail** (`#0A1519`): navigation rail and workflow strip.
- **Surface / Elevated / Inset**: `#102027` panels, `#16242B` raised/selected, `#0A1418` inputs and tracks.
- **Ink hierarchy**: `#EFF6F4` primary, `#D3E0DC` body, `#A7BDB6` labels, `#93ABA3` secondary, `#7F9A92` muted (all ≥5.4:1 on panel).

### Semantic Verdicts
- **Verified**: emerald text `#3ECF8E`, solid `#12855C`, bg `rgba(62,207,142,0.10–0.13)`.
- **Adjacent / Gate-paused**: amber `#F0B87E`, text `#F6C79B`, solid override `#B45309`, bg `rgba(240, 184, 126,0.10)`.
- **Blocked / Dropped**: red `#FF5A45`, text `#FF8A75`, solid reject `#C02718`, bg `rgba(255,90,69,0.10)`.

### Chart Telemetry
ProfitChart on graphite: white/emerald profit zones, signal-red net line, luminous cyan gross line (`#33C6D9`), grid `white/7`, axis labels muted mono (real values only, locale-formatted). OverlapNetwork: emerald overlap edges, amber adjacent, white/24 startup edges, red dropped; nodes are dark panels (`#151619`, startup `#1D1E22` with orange border).

## Typography

- **Display & UI Sans:** `Clash Display` (500–700, display/numbers) + `Satoshi` (400–900, UI/body) via Fontshare, `JetBrains Mono` for telemetry. Headline numbers are large (`32–40px`, tight tracking, tabular) in near-white; labels above them are sentence-case 11px muted sans with a small icon — never tracked-caps kickers except true telemetry/status records (`HTTP 200`, `PAUSED AT HUMAN DECISION GATE`, serials).
- **Telemetry Mono:** `JetBrains Mono` + `.tnum` for prices, CPA, HTTP status, timestamps, counts in chips/tables.

## Motion

- **View Transitions API** with a `transitionActive` guard so rapid navigation commits directly; flag resets on `finished`.
- **Spring shared pills** (`layoutId`, stiffness 420–450) for rail, workflow strip, filters, tabs.
- **Spotlight cards** (`--spot-x/--spot-y` DOM refs, 60fps, no re-renders); containers stay put, hover lifts 2px with an orange top rule (`lift-card`).
- **AnimatedNumber** exponential count-ups; **chart draw-in** 1150ms; graph edges still; accordion/drawer springs.
- **Reduced motion:** CSS kills spins, pulses, scans, lifts, conduit flow, radar sweep, seal orbit; state still reads via fill/border/text.

## Components

- **Primary pill (`.btn-primary`)**: the one orange action per screen; height 36px (44px touch), bold 12–13px white, ≤1px lift on hover, `scale(0.985)` press, graphite disabled fill (`#22313A`). Never two primaries competing in one viewport region (repeated row actions like Save-per-outcome-card are row-local).
- **Secondary pill (`.btn-secondary`)**: graphite `#16242B`, white/12 border, near-white text; Fetch URL, Mark as Reviewed, Pitch Page.
- **Filter/tab pills**: inactive = white/[0.035] fill + white/6 border, muted text; active = soft white (`#EFF6F4`) fill with `#0D181D` text (Discovery tiers, Audit claim filters, Kits tabs, drawer tabs). Active nav rail item = white/9 pill, white icon/label, badge right-aligned.
- **Panels (`.vault-panel` / `.paper-card`)**: 14–16px radius, gradient `#142228 → #0F1B20`, white/8 border, inset top specular, soft black drop. One panel per idea; never card-in-card.
- **KPI cards (Calculator)**: icon + sentence-case muted label, 32px white value (`stat-number`), mono subline with the real constraint (GP/signup, rev cap, max bounty). "Needs reach" is an honest empty state, never `unknown` grey text.
- **Verdict segmented control (Approvals)**: Approve emerald solid / Override AI amber solid / Reject red solid when chosen (white text), graphite segments when not; decision-missing hint is amber, rationale/minutes errors turn red only after a commit attempt or user input.
- **Tier chips & KPI band (Discovery)**: 29 real candidates as waffle cells (emerald/amber/red-45) with per-cell titles; tier words (`OVERLAP`, `ADJACENT`, `DROPPED`, `PASS`, `FLAGGED`) always accompany color.
- **Verification seal**: dark disc, tier-colored arc + dashed orbit, centre = count + "of N verified" (never color alone).
- **Inputs (`.input-clean`)**: inset `#0A1418`, white/12 border, orange focus ring; sliders thin track + orange thumb; selects inherit `color-scheme: dark`.

## Do's and Don'ts

- **Do** keep exactly one deep-teal primary action prominent per screen region; filters/tabs go white.
- **Do** pair every verdict color with its word; label unverified data honestly (`unknown` reach shown as "Needs reach", stripped claims counted).
- **Do** keep mono for measurement telemetry only; sentence-case sans for labels.
- **Do** preserve reduced-motion fallbacks and AA contrast on every new surface (check orange text on panel, amber/red text on alpha fills).
- **Don't** copy Vaulto finance widgets (balances, sparklines, fake % deltas) — translate the craft, keep ReachBridge facts.
- **Don't** add violet/lavender, generic gradients, glow halos, or decorative motion (flowing edges, scanning sweeps beyond the dossier entrance).
- **Don't** fabricate reach figures or auto-approve the human gate.
