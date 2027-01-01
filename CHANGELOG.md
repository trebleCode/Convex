# Changelog

## 0.1.0 (2027-01-01)

Initial complete implementation verified on `file://` in Chrome `159.0.0.0` and Microsoft Edge `159.0.0.0`.

- **P0:** Validated `file://` execution, inline Blob URL workers, IndexedDB persistence, embedded WASM, `BroadcastChannel`, session isolation, and crash recovery.
- **P1:** Convex Shell, dark/cyan/silver design tokens (WCAG 2.2 AA, no purple, no yellow), standalone embeddable Convex Player (`player.html`), 10 s auto-hide with persistent timeline, and `SCR-16` notifications/diagnostics.
- **P2:** Shared Media Library (`SCR-05`, `SCR-06`), async Blob-worker 64 KB header sniffer, 10-stage × 6-status Capability Registry, Universal Shortcut Registry, and 9-group Settings (`SCR-12`, `SCR-13`).
- **P3:** Studio Foundation (`SCR-07`), versioned JSON projects with `v0 → v1` migration, persistent bounded undo/redo, crash recovery (`SCR-17`), missing-media relinking (`SCR-15`), multi-window conflict banner, and hardened pure-JS `.convex.zip` archives.
- **P4:** Rational-timebase Timeline (`SCR-08`), independent Canvas Preview, shared serializable Processing Graph, Web Audio Mixer with Peak / RMS / ITU-R BS.1770 LUFS metering (`SCR-09`), categorized Effects (`SCR-10`), and Resource Manager pressure eviction.
- **P5:** Export Manager with preflight gating (`SCR-11`), pure-JS offline WAV/PCM writer, WebM/MP4 MediaRecorder pipeline, custom local presets (`SCR-14`), and opt-in original Convex WASM engine (`src/engines/convex-wasm.js`).
- **P6:** Release packaging, SBOM, SHA-256 checksum, security/accessibility/responsive audit, and final verification report.
