---
name: ReachBridge
description: "Distribution Partner Verification & Deal Workbench — Whitish Cobalt Command design system"
colors:
  primary: "#1C3F7C"
  primary-deep: "#142F5F"
  primary-ink: "#17356C"
  primary-bright: "#2B56A0"
  primary-tint: "#E9EEF7"
  positive: "#0E7A5A"
  positive-deep: "#0A5C45"
  positive-bg: "rgba(14,122,90,0.10)"
  warn: "#B45309"
  warn-deep: "#7A4700"
  warn-bg: "rgba(180,83,9,0.10)"
  danger: "#B02A1F"
  danger-deep: "#9E2418"
  danger-bg: "rgba(176,42,31,0.10)"
  canvas: "#F3F0E8"
  canvas-light: "#FAF7F0"
  canvas-lighter: "#FBF8F2"
  paper: "#F7F4EC"
  rail: "#FFFFFF"
  surface: "#FFFFFF"
  surface-elevated: "#F4F1E8"
  border-hairline: "rgba(24,22,15,0.08)"
  border-strong: "rgba(24,22,15,0.12)"
  text-ink: "#18160F"
  text-body: "#2C2922"
  text-secondary: "#625C4F"
  text-muted: "#6F695B"
  text-label: "#484337"
typography:
  display:
    fontFamily: "Host Grotesk, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Host Grotesk, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Host Grotesk, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  body:
    fontFamily: "Host Grotesk, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
  label:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.65625rem"
    fontWeight: 600
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
rounded:
  sm: "6px"
  brand: "7px"
  md: "8px"
  lg: "10px"
  xl: "12px"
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

**Creative North Star: "Whitish Cobalt Command"**

ReachBridge is a clean, warm whitish partner-verification desk where startup founders and hackathon judges inspect verified distribution evidence, competitor citation networks, and break-even deal math in one high-craft telemetry workbench. The aesthetic is light paper (`#F3F0E8` warm canvas) under deep desaturated cobalt brand (`#1C3F7C`), with flat buttons, hairline borders, and purposeful motion only. **Host Grotesk** carries sharp geometric headlines and reading copy; **JetBrains Mono** carries every recomputable metric, HTTP status, timestamp, and CPA limit with tabular numerals.

**Key Characteristics:**
- Warm paper canvas (`#F3F0E8`), lighter paper panels (`#FAF7F0`), hairline hairline borders (`rgba(24,22,15,0.08)`), and flat deep-cobalt primary buttons (`#142F5F`, 10px radius, no gradient or sheen).
- Deep cobalt (`#1C3F7C`) brand for active states, focus rings (`2px solid #1C3F7C`), and conduit/lift accents; brighter cobalt (`#2B56A0`) for hover links; cobalt ink (`#17356C`) for current-step labels.
- Semantic verdict triads that never rely on color alone: Verified Emerald (`#0E7A5A` / `#0A5C45`), Caution Amber (`#B45309` / `#7A4700`), Blocked Crimson (`#B02A1F` / `#9E2418`), always paired with explicit tier words (`OVERLAP`, `ADJACENT`, `DROPPED`, `PASS`, `FLAGGED`).
- Full `prefers-reduced-motion` parity via CSS overrides that disable spatial travel and continuous loops while preserving clear state transitions.

## Colors

### Primary (Cobalt)
- **Deep Cobalt** (`#1C3F7C`): Brand primary — active pills, focus rings, conduit accents, masthead brand marks, primary button fill.
- **Deep** (`#142F5F`): Primary button fill (flat, no gradient/sheen), stronger accents.
- **Ink** (`#17356C`): Current-step labels, selected graph nodes, active conduit state.
- **Bright** (`#2B56A0`): Hover links, secondary calls to action.
- **Tint** (`#E9EEF7`): Subtle filled backgrounds for active/selected states.

### Neutral (Warm Paper)
- **Canvas** (`#F3F0E8`): Root application background — warm paper, not stark white.
- **Canvas Light** (`#FAF7F0`): Detail panels and side sections.
- **Canvas Lighter** (`#FBF8F2`): Command headers and shrink-wrapped surfaces.
- **Paper** (`#F7F4EC`): Graph and neutral card surfaces.
- **Rail** (`#FFFFFF`): Navigation rail — white with hairline border + 2px cobalt left rule on active pill.
- **Surface** (`#FFFFFF`): Cards and raised containers.
- **Surface Elevated** (`#F4F1E8`): Selected state fills.

### Semantic Verdict Triads
- **Verified Emerald** (`#0E7A5A`, text `#0A5C45`, bg `rgba(14,122,90,0.10)`): Competitor overlap, critic pass, profitable break-even zone.
- **Caution Amber** (`#B45309`, text `#7A4700`, bg `rgba(180,83,9,0.10)`): Adjacent fit channels, paused Decision Gate, critic warnings, unverified-claim gaps.
- **Blocked Crimson** (`#B02A1F`, text `#9E2418`, bg `rgba(176,42,31,0.10)`): Eliminated/dropped channels, critic-flagged rejections, loss regions, validation alerts.

### Ink Hierarchy
- **Text Ink** (`#18160F`): Primary headings and dossier titles.
- **Text Body** (`#2C2922`): Reading copy.
- **Text Secondary** (`#625C4F`): Sub-labels, timestamps, channel meta.
- **Text Muted** (`#6F695B`): Kicker labels, secondary hints.
- **Text Label** (`#484337`): Form field labels.

## Typography

- **Display & UI Sans:** `Host Grotesk` (weights 400–800, `-0.02em` tight display tracking on `20px–26px` dossier and workspace heads).
- **Tabular Telemetry Mono:** `JetBrains Mono` (`.tnum` `font-variant-numeric: tabular-nums`) for all prices, CPA limits, HTTP status codes, timestamps, word counts, and durations.

## Motion

- **View Transitions API (`runWithViewTransition`)**: Morphs workspace switches (`Discovery`, `Calculator`, `Approvals`, `Outreach`, `Outcomes`) and Discovery `List / Graph` transitions. A module-level `transitionActive` guard commits rapid navigation directly instead of swallowing it; flag resets on `finished`.
- **Spring Shared Pills (`motion/react` `layoutId`)**: `stiffness: 420–450, damping: 34–35` glides active indicators across `SidebarNav`, the 5-step workflow conduit, Discovery filter/view pills, Kits tabs, Audit filters, and drawer sub-tabs.
- **Spotlight Cards (`SpotlightCard`)**: Cursor-following radial spotlight via `--spot-x` / `--spot-y` DOM refs at 60fps with zero React re-renders; containers stay stationary while subtle bars sweep on hover.
- **Numeric Easing (`AnimatedNumber`)**: Exponential ease-out `requestAnimationFrame` interpolation on KPI counters and break-even outputs.
- **Data Motion**: Profit curve stroke draw-in; ReactFlow network edges stay still (layout is the information, not motion); accordion and drawer spring disclosures.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables spins, pulses, scans, lifts, edge flow, and sheens while keeping state clarity (aria-pressed, borders, fills).

## Do's and Don'ts

- **Do** carry verdicts with explicit labels (`OVERLAP`, `ADJACENT`, `DROPPED`, `PASS`, `FLAGGED`) alongside semantic color triads; never rely on color alone.
- **Do** label unverified data honestly (`unknown` reach, `AI synthesis from feed`, `Unverified / Stripped Records`).
- **Do** maintain `@media (prefers-reduced-motion: reduce)` fallbacks on every animated surface.
- **Do** keep primary buttons flat deep cobalt (`#142F5F`), 10px radius, no gradient or sheen.
- **Don't** introduce purple/violet accents, generic gradient slop, template dashboard cards, or decorative motion.
- **Don't** fabricate reach figures or auto-approve pending human gate proposals.
