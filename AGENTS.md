# Convex — Agent Instructions (`AGENTS.md`)

## Authority Order

1. `CONVEX_COMPLETE_APPLICATION_ARCHITECTURE.md` — technical source of truth.
2. `CONVEX_USER_EXPERIENCE.md` — user-facing behavior and UX source of truth.
3. `visual-reference-package/` — visual inspiration only; never overrides written specs.

When documents conflict, **stop and report the conflict** in `docs/OPEN_QUESTIONS.md`. Do not silently choose.

## Project Invariants

- **Product:** Convex — one local-first media environment with two experiences: **Convex Player** and **Convex Studio**.
- **Embeddable Player deliverable:** **Convex Player** must remain independently mountable/embeddable (`src/player/` + `src/styles/player.css` + `player.html`) for static resource playback without requiring Convex Studio, Shell, or IndexedDB weight.
- **Concept line:** "One Environment. Every Capability."
- **License:** MIT for original application code; third-party licenses tracked separately (`THIRD_PARTY_NOTICES.md`, SBOM).
- **Distribution:** Standalone static ZIP launched by opening `index.html` (`file://`). Never introduce a server requirement to work around browser limits.
- **Zero runtime deps / zero network:** Vanilla HTML, CSS, and JavaScript only in the released runtime. No frameworks, CDNs, remote fonts/scripts, APIs, accounts, telemetry, ads, or updates over the network.
- **No third-party extensibility:** No extension API, plugin runtime, marketplace, or arbitrary executable loading.
- **Browser targets:** Chrome (primary), Edge (secondary), other Chromium best-effort.
- **Non-destructive:** Original media files are immutable during normal operation. Edits are project state; export writes a separate file.
- **Session isolation:** Player playback and Studio preview/projects own separate state and resources.
- **Optional WASM:** Locally bundled, first-party only, opt-in / off by default, never required for startup or basic playback.
- **Security:** Treat media, metadata, project JSON, ZIPs, and cross-window messages as untrusted. No `eval`, no unsafe HTML injection, no user-facing stack traces.
- **Accessibility:** Target WCAG 2.2 AA; keyboard, screen-reader, contrast, reduced-motion, non-color cues.
- **Palette:** Dark charcoal/graphite/blue-black surfaces, electric cyan/blue accent, silver/light gray neutral. **No purple. No yellow in editing UI.** No excessive glow/bloom/chrome.

## Workflow & Governance

- **Do not begin broad feature implementation** until `docs/IMPLEMENTATION_PLAN.md`, `docs/RISKS.md`, and `docs/OPEN_QUESTIONS.md` are reviewed and approved, and the `P0` Proof-of-Architecture prototype passes in Chrome and Edge.
- Implement one vertical slice at a time with runnable checkpoints. Record changes, tests run, failures, and next step.
- Consult the source specs directly rather than restating them in prompts.
- Keep context lean: update these files instead of repeating long discussions:
  - `docs/DECISIONS.md` — approved decisions, date, rationale, affected requirements.
  - `docs/OPEN_QUESTIONS.md` — unresolved questions and spec conflicts.
  - `docs/RISKS.md` — technical, `file://`, codec/license, feasibility, and security risks.
  - `docs/TRACEABILITY.md` — requirements traceability matrix.
  - `docs/IMPLEMENTATION_PLAN.md` — phased plan and `P0` PoA prototype specification.
- Only consult `visual-reference-package/` images during branding/layout tasks.
