# Convex — Requirements Traceability Matrix (`TRACEABILITY.md`)

Phases: **P0** PoA Prototype (`file://`) · **P1** Shell, Core & Player Vertical Slice · **P2** Media Library, Capability Registry & Settings · **P3** Studio Foundation, Projects, Persistence & History · **P4** Timeline, Preview, Audio Mixer & Effects · **P5** Export Pipeline & Optional Local WASM · **P6** Accessibility, Security Hardening & Release Package.

## 1. Architecture Requirements (`CONVEX_COMPLETE_APPLICATION_ARCHITECTURE.md`)

| ID | Requirement | Spec Section | UX Link | Validation Method | Phase |
|---|---|---|---|---|---|
| ARCH-001 | MIT license for original code; independent third-party license tracking | §2, §17 | — | Repo audit (`LICENSE`, `THIRD_PARTY_NOTICES.md`) | P6 |
| ARCH-002 | Standalone static ZIP; launch by opening `index.html` | §2, §3, §17 | — | Unzip to local folder, open `index.html` directly in Chrome & Edge | P0, P6 |
| ARCH-003 | No backend, accounts, cloud sync, marketplace, server, telemetry, ads, tracking | §2, §15 | §6 | Static grep + DevTools Network log (0 requests) offline | P0, P6 |
| ARCH-004 | No runtime CDN, remote fonts/scripts, external API, install/extension, updater | §2, §17 | §6 | Offline smoke test + static scan for `http://` / `https://` refs | P0, P6 |
| ARCH-005 | Minimal vanilla HTML/CSS/JS; zero frontend framework/runtime deps | §2 | — | Inspect release ZIP + manifest (0 runtime deps) | P0, P6 |
| ARCH-006 | Chrome primary, Edge secondary, Chromium best-effort; `file://` validated | §2, §3 | — | Run test matrix in Chrome & Edge via `file://` | P0–P6 |
| ARCH-007 | Immutable original media; non-destructive editing | §2, §5.2 | §2.6, §13 | Checksum original files pre/post edit & export | P1, P3, P5 |
| ARCH-008 | Separate resource/process ownership for Player vs. Studio / multi-project | §2, §8 | §2.4, §4.4, §5.3 | Concurrent audio/video session isolation test; teardown leak check | P0, P3, P4 |
| ARCH-009 | No user-facing stack traces; local-only user-exported diagnostics | §2, §16 | §8 | Fault-injection tests verifying error UI + local export JSON | P1, P6 |
| ARCH-010 | No third-party extension API, plugin runtime, permissions, marketplace, arbitrary code | §2 | §6 | Code & UI review | P2, P6 |
| ARCH-011 | Optional WASM: locally bundled, first-party, off/opt-in by default, non-blocking | §2, §13 | §6 | Startup with WASM off; toggle on/off in Settings; cancel active job | P0, P5 |
| ARCH-012 | Progressive startup: shell & Player first; probe capabilities; no unexpected autoplay | §6 | §3 | Cold start timing + verify paused state & capability probe | P1 |
| ARCH-013 | Media identity, ingestion, safe metadata/artwork, dedupe, folder scan where permitted | §7 | §4.3 | Import single, multi, folder, duplicate, corrupt & unsupported files | P2 |
| ARCH-014 | Distinguish catalogued vs. playable/editable; untrusted metadata rendered as text | §7, §15 | §4.3 | XSS payload metadata test + unsupported media import test | P2, P6 |
| ARCH-015 | Missing media preserves edit decisions; explicit validated relinking | §7 | §11 (#15) | Move/delete source, reopen project, relink valid & mismatched file | P3 |
| ARCH-016 | HTML media baseline + Web Audio routing/gain/filter/metering/crossfade | §8 | §4.1, §5.4 | Play audio/video fixtures; verify gain/pan/mute/meter response | P1, P4 |
| ARCH-017 | Independent playback sessions & full teardown releasing owned resources | §8 | §4.4, §5.3 | Switch Player ↔ Studio ↔ Project B; confirm no audio bleed or orphan URLs | P1, P3 |
| ARCH-018 | Versioned portable JSON project schema with explicit validated migration | §9 | §11 (#15) | Load v0/current/corrupt/future schema fixtures | P3 |
| ARCH-019 | Atomic validated edit commands; composite actions = 1 undo step; rollback on error | §9 | §5.2 | Unit tests for commit, composite undo/redo, forced failure rollback | P3 |
| ARCH-020 | Timeline: A/V tracks, clips, ranges, transitions, markers, keyframes, automation, rational timebase, VFR | §9.1 | §5.2 | Rational math unit tests (29.97/23.976/60/VFR); clip edit tests | P4 |
| ARCH-021 | Serializable processing graph shared by Preview & Export; missing node resilience | §5.4, §9.2 | §5.3, §5.5 | Snapshot diff + preview/export output comparison; unknown node test | P4, P5 |
| ARCH-022 | Audio mixer: gain, pan, mute, solo, inserts, sends, buses, automation, Peak/RMS/LUFS | §9.3 | §5.4 | Known-tone calibration tests (-6 dBFS sine, silence, stereo pan) | P4 |
| ARCH-023 | Video graph: ordering, alpha, transform, crop, text/overlay, transitions, keyframes, honest HDR | §9.4 | §5.5 | Fixture render checks; HDR metadata notice verification | P4, P5 |
| ARCH-024 | Export Manager: snapshot, preflight, encode, mux, finalize, validate; codec/muxer separate | §10 | §5.6 | Preflight rejection matrix + finalized output re-import playback test | P5 |
| ARCH-025 | Target export families gated by capability & license (FLAC, WAV, MP3, AAC, Opus, FFV1/MKV, H.264/MP4, AV1/WebM) | §10 | §5.6 | Verify unavailable combos blocked with reason; never simulated | P0, P5 |
| ARCH-026 | Distinct state layers (app/workspace/session/project/recovery) in IndexedDB + portable JSON/ZIP | §11 | §6, §11 (#17) | Close/reopen browser restart test; portable export w/ & w/o media | P0, P3 |
| ARCH-027 | Transactional autosave/recovery journal (no shutdown-event dependency); bounded persistent undo (200 ops / 256 MB, `Ctrl+Z`/`Ctrl+Y`) | §11 | §5.2, §11 (#17) | Simulate abrupt tab close; confirm recovery prompt preserves newer save; cap test | P0, P3 |
| ARCH-028 | Resource Manager: pressure states (`normal`/`constrained`/`critical`), priority order, anti-starvation | §12 | §5.3, §11 (#16) | Synthetic pressure tests; confirm playback/saves protected, export quality untouched | P3, P4 |
| ARCH-029 | Multi-project support & best-effort hybrid multi-window coordination (no silent overwrite, no auto-merge) | §12 | §11 (#16) | Two-tab conflict test: reload / save-as-copy / preserve / reconcile | P0, P3 |
| ARCH-030 | Bounded dynamic workers with op ID, progress, cancel, structured errors; transferable buffers (no SAB) | §13 | §8 | Worker cancel/error/fallback tests on `file://` | P0, P2, P5 |
| ARCH-031 | Dynamic Capability Registry: 10 distinct stages × 6 statuses; behavioral testing (not API presence) | §5.3, §14 | §2.7, §4.3 | Unit + live browser probe report across Chrome & Edge | P0, P2 |
| ARCH-032 | WASM disable drains/cancels work, releases memory, disables dependent UI cleanly | §13 | §6 | Toggle WASM off mid-job test | P5 |
| ARCH-033 | Security hardening: ZIP bomb, traversal, symlink, size/count limits, malformed JSON, no `eval`/HTML injection | §15 | §8 | Adversarial fixture suite (bomb, `../`, dupes, XSS, oversized JSON) | P3, P6 |
| ARCH-034 | Dependency/license records, SBOM, SHA-256 checksum, security policy, changelog, test report | §15, §17 | — | Release artifact audit script | P6 |
| ARCH-035 | WCAG 2.2 AA accessibility; global prefs cannot be overridden by projects | §16 | §2.8, §9 | Keyboard-only walkthrough, focus ring, contrast, screen-reader labels, reduced motion | P1–P6 |
| ARCH-036 | Universal shortcut registry (Default, Audio Editing, Video Editing, Custom profiles) | §16 | §2.3, §6 | Profile switch, conflict detection, persistence, core a11y protection | P2, P4 |
| ARCH-037 | English (US) centralized strings, Unicode metadata, locale-independent internal time | §16 | §10 | Unicode filenames/tags test (CJK/RTL/emoji); string audit | P1, P2 |
| ARCH-038 | Central error model (8 categories), actionable messages, local exportable diagnostic bundle | §16 | §8, §11 (#16) | Trigger each category; verify copy/export & zero stack traces | P1, P6 |
| ARCH-039 | Manual updates only; release ZIP contents verified | §17 | — | Verify manifest, README, MIT, notices, checksum, SBOM | P6 |
| ARCH-040 | Pre-implementation PoA gate (8 proofs in Chrome & Edge) | §17, §18 | — | Signed PoA report before starting P1 | P0 |
| ARCH-041 | Standalone / embeddable Convex Player usable for static resource playback without Studio weight | User directive (`DEC-025`), §1, §5.5 | §3, §4 | Open `player.html` standalone (`file://`); mount `Convex.Player` with zero Studio/Shell/IndexedDB scripts | P1, P6 |

## 2. User Experience Requirements (`CONVEX_USER_EXPERIENCE.md`)

| ID | Requirement | Spec Section | Arch Link | Validation Method | Phase |
|---|---|---|---|---|---|
| UX-001 | Coherent single shell hosting Convex Player & Convex Studio; consistent terminology | §1, §10 | ARCH-001 | UX walkthrough & terminology lint | P1 |
| UX-002 | Progressive disclosure; approachable Player default, pro controls in Studio | §2.1, §3 | ARCH-012 | First-run test: open & play file without entering Studio | P1 |
| UX-003 | Visible system state (selected, playing, modified, saving, exporting, unavailable, permission) | §2.5 | ARCH-031 | State-matrix UI check across Player & Studio | P1–P5 |
| UX-004 | Player default entry; no autoplay; no surprising prior project; explicit Studio switch | §3 | ARCH-012 | Cold launch + file-open check | P1 |
| UX-005 | Editing disabled in config hides Studio cleanly (no broken placeholders); Player stays full | §3 | ARCH-012 | Toggle config flag; inspect nav & shortcuts | P1, P2 |
| UX-006 | Player controls: play/pause, seek, volume, speed, fullscreen, tracks/subtitles, queue/playlist | §4.1 | ARCH-016 | Manual + automated playback interaction tests | P1, P2 |
| UX-007 | Controls auto-hide after 10 s (configurable); timeline stays visible; never hide while interacting/focused | §4.2 | ARCH-035 | Idle timer, hover, pointer, and keyboard focus tests | P1 |
| UX-008 | Library: list & grid views, search, filters, metadata, artwork, status, collections/playlists | §4.3 | ARCH-013, ARCH-014 | Filter/sort/switch view tests with mixed supported/unsupported files | P2 |
| UX-009 | Plain-language unsupported file reasons distinguishing audio-only, video-only, combined A/V | §4.3 | ARCH-031 | Load audio-only, video-only, unsupported, corrupt fixtures | P2 |
| UX-010 | Session-owned playback continuity; no bleed across workspaces/projects | §4.4 | ARCH-008, ARCH-017 | Switch Player ↔ Studio during active playback | P1, P3 |
| UX-011 | Studio workspace: resizable, dockable, rearrangeable, toggleable panels + saved layouts | §5.1 | ARCH-026 | Resize, hide/show, reset, save/restore layout | P3, P4 |
| UX-012 | Timeline UX: ms + frame ruler, multi-track headers, move/trim/split/ripple/snap/markers/zoom/keyframes | §5.2 | ARCH-020 | End-to-end editing workflow + keyboard operation | P4 |
| UX-013 | Studio Preview independent of Player; quality toggle doesn't alter export/sources | §5.3 | ARCH-021 | Change preview quality; verify export snapshot unchanged | P4, P5 |
| UX-014 | Audio mixer UX: strips, meters, faders, pan, mute/solo, inserts, sends, buses, master, non-color cues | §5.4 | ARCH-022, ARCH-035 | Visual + grayscale + screen-reader meter/status check | P4 |
| UX-015 | Effects organized by category; common first, advanced contextual; unavailable reasons; no clutter | §5.5 | ARCH-021, ARCH-031 | Panel audit + unavailable effect state | P4 |
| UX-016 | Export UX: format/target/codec/container/res/fps/quality/dest/preflight, presets, pause/resume, no silent downgrade | §5.6 | ARCH-024, ARCH-025 | Preflight error test, custom preset save, pause/resume/cancel | P5 |
| UX-017 | Settings categories (9 groups): General, Interface & Workspace, Playback, Performance & Processing, Export, Shortcuts, Accessibility, Storage/Recovery, About/Diagnostics | §6 | ARCH-026, ARCH-036 | Verify all 9 sections present, persisted, accessible | P2–P5 |
| UX-018 | Saved layouts, compact mode, auto-hide timeout, preview quality, resource limits, WASM opt-in | §6 | ARCH-011, ARCH-028 | Edit, restart, verify persistence | P2, P3, P5 |
| UX-019 | Zero extension/plugin/marketplace/script-loading controls anywhere in UI | §6 | ARCH-010 | UI audit | P6 |
| UX-020 | Palette: dark charcoal/graphite/blue-black, electric cyan/blue accent, silver neutral; **no purple**, **no yellow in editing UI** | §7.2 | — | CSS token audit + screenshot review | P1–P6 |
| UX-021 | Restrained typography/icons/glow; crisp accessible icons with labels; no decorative sci-fi text | §7.3, §7.4 | ARCH-035 | Design review + contrast checker | P1–P6 |
| UX-022 | Defined control states (default/hover/focus/active/disabled/loading/success/error); no hover-only essentials | §8, §9 | ARCH-035 | Component state checklist + keyboard/touch check | P1–P6 |
| UX-023 | Desktop-first responsive panel adaptation without hiding essential controls | §9 | — | Test at 1280×720, 1440×900, 1920×1080, narrow 900 px | P1–P4 |
| UX-024 | Consistent Convex naming (Player, Studio, Media Library, Project, Timeline, Preview, Mixer, Export) | §10 | — | Copy & label review | P1–P6 |

## 3. Required Screen Inventory (`CONVEX_USER_EXPERIENCE.md` §11)

| ID | Screen / State | Primary Phase | Notes |
|---|---|---|---|
| SCR-01 | Player — empty / first launch | P1 | Calm entry, open file/folder, link to Library & Studio |
| SCR-02 | Player — audio playback | P1 | Artwork/metadata/waveform or visual placeholder, controls |
| SCR-03 | Player — video playback with controls visible | P1 | Full transport, seek, volume, speed, tracks, fullscreen |
| SCR-04 | Player — controls auto-hidden with timeline visible | P1 | 10 s default fade; timeline remains visible |
| SCR-05 | Media Library — grid & list, search/filter, selected item | P2 | Collections/playlists, recent, artwork, status badges |
| SCR-06 | Media Library — unsupported/partially supported explanation | P2 | Plain-language reason, audio-only/video-only/A/V distinction |
| SCR-07 | Studio — default editing workspace | P3/P4 | Approachable layout: bin, preview, timeline, inspector |
| SCR-08 | Studio — expanded timeline and track controls | P4 | Headers, mute/solo/lock/visibility, keyframes, markers |
| SCR-09 | Studio — audio mixer | P4 | Strips, meters, pan, inserts, sends, buses, master |
| SCR-10 | Studio — effects / parameter panel | P4 | Categorized, progressive disclosure, unavailable states |
| SCR-11 | Studio — export setup and preflight | P5 | Presets, capability-gated matrix, destination, preflight |
| SCR-12 | Settings — Interface & Workspace | P2 | Layouts, compact mode, auto-hide, editing toggle |
| SCR-13 | Settings — Playback and Performance | P2/P5 | Speed, preview quality, resource limits, WASM opt-in |
| SCR-14 | Settings — Export presets | P5 | Default & local custom presets |
| SCR-15 | Project properties & missing-media / relink state | P3 | Non-destructive relink with validation |
| SCR-16 | Notifications / progress / error center | P1/P2 | Actionable non-blocking status, cancel, export diagnostics |
| SCR-17 | Recovery prompt after interrupted work | P3 | Compare timestamps, restore vs. discard without overwriting newer save |
