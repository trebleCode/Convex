# Convex `0.1.0` — Final Verification & Test Report

**Release Artifact:** `convex-0.1.0.zip` (`94,313` bytes)  
**SHA-256:** `c6c4c13207e952dc870f0c1ed839f92141573c86d56179faa6a640a4373e45b7`  
**Targets Verified:** Google Chrome `159.0.0.0` & Microsoft Edge `159.0.0.0` (Windows, offline `file://`)

## Phase-by-Phase Automated & Visual Gate Results

| Phase | Scope | Chrome `159.0.0.0` | Edge `159.0.0.0` | Key Evidence |
|---|---|---|---|---|
| **P0** | PoA (`file://`, Blob workers, IndexedDB restart/moved folder, embedded WASM, `BroadcastChannel`, isolation, recovery) | PASS (with documented `file://` limits) | PASS | `docs/POA_REPORT.md` |
| **P1** | Shell, Tokens, Standalone Embeddable Player (`player.html`), `SCR-01`–`SCR-04`, `SCR-16` | 12/12 PASS | 12/12 PASS | 0 network reqs, 0 console errors |
| **P2** | Media Library (`SCR-05`, `SCR-06`), 64 KB Blob-worker sniffer, 10-stage Capability Registry, Shortcuts, 9-group Settings (`SCR-12`, `SCR-13`) | 12/12 PASS | 12/12 PASS | XSS filename safe, dedup, reload persistence |
| **P3** | Studio Foundation (`SCR-07`), v0→v1 schema, atomic rollback, persistent undo/redo, `SCR-17` recovery, `SCR-15` relink, 2-tab conflict, hardened ZIP | 10/10 PASS | 10/10 PASS | Traversal blocked, multi-window sync |
| **P4** | Rational-timebase Timeline (`SCR-08`), Canvas Preview, Processing Graph, Web Audio Mixer (`SCR-09`, -6 dBFS sine/silence/clip calibration), Effects (`SCR-10`), Resource Manager | 6/6 PASS | 6/6 PASS | Exact Peak/RMS/LUFS calibration |
| **P5** | Export Manager (`SCR-11` preflight, offline WAV/PCM + WebM VP9 exports), Custom Presets (`SCR-14`), Opt-in First-Party WASM (`scale_f32`) | 6/6 PASS | 6/6 PASS | FFV1/MKV & FLAC blocked honestly; WASM unload clean |
| **P6** | Unpacked `convex-0.1.0.zip` in spaces+Unicode `file://` path, 1440×900 & 900×700 responsive checks, button labels, standalone `player.html` | 5/5 PASS | 5/5 PASS | 0 network reqs, 0 console errors |

## Static Security & Invariant Audit
- Zero runtime dependencies (`SBOM.json`: 0 components).
- Zero `eval`, `new Function`, `innerHTML`, `outerHTML`, `document.write`, CDNs, or external URLs.
- Palette verified: dark charcoal/graphite/blue-black, electric cyan accent, silver neutral — **no purple, no yellow**.
