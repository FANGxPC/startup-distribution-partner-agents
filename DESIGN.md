---
name: ReachBridge
description: "Founder distribution intelligence and decision workspace"
colors:
  canvas: "#E8E8E8"
  surface: "#E8E8E8"
  highlight: "#FFFFFF"
  shadow: "#D0D0D0"
  accent-blue: "#C8E0F4"
  accent-pink: "#F5E0E8"
  accent-violet: "#7B68EE"
  ink: "#3F3F46"
  ink-secondary: "#52525B"
  ink-muted: "#52525B"
  verified: "#066747"
  caution: "#7A4814"
  blocked: "#A61F15"
  link: "#5342BD"
  border: "rgba(63,63,70,0.12)"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 650
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  telemetry:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
rounded:
  control: "9999px"
  field: "12px"
  panel: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
---

# ReachBridge design system

ReachBridge is a founder's distribution intelligence and decision workspace. It finds active public channels where competitors already earn attention, verifies the evidence, checks offers against unit economics, and prepares outreach for a founder to review. The interface keeps those steps visible and treats evidence and human judgment as first-class product features.

## Visual direction

Use soft neumorphism on an `#E8E8E8` canvas, with paired white highlights and `#D0D0D0` shadows to lift panels, navigation, and controls. Major panels use a diffuse `10px / 30px` shadow pair; compact controls use a `3px / 8px` pair, and fields press inward with a tight `2px / 4px` inset pair and a visible control edge. Use `#C8E0F4` and `#F5E0E8` only for compact icon tiles and subtle selection cues; use `#7B68EE` for focus and measured progress. Keep primary and secondary buttons on the neutral base, using stronger raised depth for the primary action. Keep headings `#3F3F46` and body copy `#52525B` for contrast. Verified, caution, and blocked states retain green, amber, and red semantic colors paired with clear labels; large status surfaces stay neutral and use color only on a slim accent rail, icon, and heading.

Use Inter for interface and reading copy. Use JetBrains Mono only for real telemetry, URLs, timestamps, identifiers, and financial values. Keep the evidence workspace calm: shallow shadows on dense lists, stronger paired shadows on major panels, inset fields, rounded pill controls, and no decorative effect that competes with evidence.

## Palette

| Role | Token | Use |
| --- | --- | --- |
| Canvas and surface | `#E8E8E8` | Shared neutral ground for extruded and inset surfaces |
| Highlight | `#FFFFFF` | Upper-left neumorphic shadow pair |
| Shadow | `#D0D0D0` | Lower-right neumorphic shadow pair |
| Blue accent | `#C8E0F4` | Compact icon tiles and selection cues |
| Pink accent | `#F5E0E8` | Compact secondary icon tiles |
| Violet | `#7B68EE` | Focus ring and progress accent |
| Heading | `#3F3F46` | Headings and key values |
| Supporting ink | `#52525B` | Body copy and secondary labels |
| Muted ink | `#52525B` | Quiet metadata with readable contrast on neutral and pastel surfaces |
| Verified ink | `#066747` | Verified status labels |
| Caution ink | `#7A4814` | Pending and adjacent status labels |
| Blocked ink | `#A61F15` | Rejected and unsafe status labels |
| Link | `#5342BD` | Interactive links and brand accent |
| Hairline | `rgba(63,63,70,0.12)` | Subtle separators |

## Contrast checks

Measured from the declared solid colors using the WCAG relative-luminance formula:

| Pair | Contrast |
| --- | ---: |
| Heading `#3F3F46` on canvas `#E8E8E8` | 8.52:1 |
| Body `#52525B` on canvas `#E8E8E8` | 6.31:1 |
| Body on blue cue `#C8E0F4` | 5.68:1 |
| Link `#5342BD` on canvas | 5.95:1 |
| Focus ring `#7B68EE` on canvas / blue cue | 3.39:1 / 3.05:1 |
| Control edge `#82828A` on canvas | 3.11:1 |
| Verified, caution, and blocked text on their soft state fills | 5.90:1, 6.47:1, 6.04:1 |
| White text on link, verified, caution, and blocked fills | 7.29:1, 6.91:1, 7.60:1, 7.43:1 |

## Application structure

- **Workspace:** Overview, Discovery, Decision Desk, Partner Kits, Outcomes.
- **Tools:** Negotiation Calculator and founder guardrails.
- **System:** AI Usage & Disclosure, demo/pipeline trace, and provider configuration.
- The contextual header shows the current startup, scan state, startup URL, and the current workspace action.
- The overview gives the weekly mission, startup profile, configured time budget, real scan counts, and agent progression.
- Discovery is a full-width searchable candidate workspace with channel, activity, tier, and sort filters. Selecting a candidate opens a focused evidence inspector; the list remains available behind it.
- The Decision Desk preserves the durable human checkpoint, critique context, margin limits, time cap, rationale, and explicit commit action.
- Partner Kits and Outcomes use only existing decisions and tracking data. Missing results stay empty rather than becoming invented metrics.
- Negotiation results come from the existing deterministic backend. Editable assumptions remain distinct from calculated outputs.
- AI disclosures distinguish live scans, cached demo snapshots, measured usage, and estimates.

## Evidence and product truth

- Never invent reach, citations, dates, source links, conversion, or revenue.
- Preserve the distinction between verified overlap, adjacent opportunity, and dropped channel. Missing citation does not prove that a competitor has no relationship with a channel.
- Keep original evidence links, verification status, and drop reasons easy to inspect.
- No external message or commercial commitment occurs without explicit founder approval.
- Preserve LangGraph pause/resume, SQLite state, deterministic margin calculations, exports, and demo presets.

## Interaction and accessibility

Use restrained workspace transitions, clear selected and focus states, and progress feedback only while a scan is active. Clickable cards lift `2px` on hover where hover exists; compact buttons press to `0.96` over `150ms`. Honor reduced-motion preferences and keep hover travel off when reduction is requested. Keep navigation and dialogs keyboard operable, text contrast accessible, and interactive targets comfortable on touch screens. At tablet and mobile widths, stack the workflow in reading order and make candidate evidence a focused full-screen detail view.
