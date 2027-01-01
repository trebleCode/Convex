# Convex — P0 Proof-of-Architecture Report (`POA_REPORT.md`)

**Status:** **PASSED (with expected `file://` limitations & documented fallbacks)** — Tested automatically via CDP (zero-dependency Node v24 harness + `ffmpeg`-generated synthetic fixtures) in both **Chrome `159.0.0.0`** and **Microsoft Edge `159.0.0.0`**, cross-checked against user's normal Chrome `159.0.0.0` run.

## Test Environment
- **OS:** Windows (`Win32`/`Win64`, 16 GB RAM, 8 cores)
- **Chrome:** `159.0.0.0` (normal + headless)
- **Edge:** `159.0.0.0` (headless)
- **Paths tested:**
  - Primary (spaces + Unicode): `file:///.../Convex Test — Café/index.html`
  - Moved folder: `file:///.../Convex Test — Moved/index.html`
- **Network / Console:** **0 external HTTP/HTTPS requests** (offline emulation ON), **0 console errors** in both browsers.

## Synthetic Fixtures Generated (`ffmpeg`, zero copyrighted media)
- `sample.mp4` (H.264/AAC, 320×240, 30 fps, 2 s)
- `sample.webm` (VP9/Opus, 320×240, 30 fps, 2 s)
- `sample.wav` (PCM s16le, 2 s)
- `sample.flac` (FLAC, 2 s)
- `sample.mp3` (MP3, 2 s)
- `sample_ffv1.mkv` (FFV1 level 3 in MKV, 1 s)
- `corrupt.mp4` (8-byte invalid file)

## Proof Matrix

| Proof | Area | Chrome `159.0.0.0` (`file://`) | Edge `159.0.0.0` (`file://`) | Architecture Decision / Fallback |
|---|---|---|---|---|
| **PoA-1** | Static ZIP & `file://` launch (classic JS, CSS, SVG, Unicode/spaces, ESM probe) | **LIMITED (expected)** — classic JS, CSS, SVG, spaces & Unicode PASS; `type="module"` **blocked** | **LIMITED (expected)** — classic JS, CSS, SVG, spaces & Unicode PASS; `type="module"` **blocked** | Classic `<script defer>` files only (`DEC-017`). |
| **PoA-2** | Local file import, playback, canvas frame capture, URL revoke | **PASS** — MP4, WebM, WAV, FLAC, MP3 (`readyState: 4`); MP4 & WebM canvas capture OK (`2,549 B PNG`); FFV1/MKV & corrupt MP4 cleanly rejected (`errorCode: 4`); URL revoke OK | **PASS** — Identical results across all 7 fixtures | Standard `<input type="file">`, `webkitdirectory`, drag-and-drop baseline. Report FFV1/MKV playback as unsupported natively. |
| **PoA-3** | IndexedDB persistence (1 MB Blob, full restart, moved folder) | **PASS** — Survived full quit/relaunch (`checksumValid: true`, ~10.7 GB quota) AND **shared across moved folder path** | **PASS** — Survived full quit/relaunch (`checksumValid: true`, ~10.7 GB quota) AND **shared across moved folder path** | IndexedDB works reliably on `file://` in Chromium; still offer explicit JSON/ZIP backup (`DEC-022`). |
| **PoA-4** | Worker behavior (external classic vs. inline Blob URL, transferable, cancel, error) | **LIMITED (actionable)** — external worker **blocked** (origin `null`); **inline Blob URL worker PASS** (1 MB transferable, checksum `49`, 10 progress, error OK). **Cancel note:** synchronous busy-wait blocked `onmessage('cancel')` | **LIMITED (actionable)** — Identical | **Use inline Blob URL workers exclusively.** Make all worker jobs yield asynchronously between chunks (e.g., `setTimeout(0)`) so cancellation is responsive (`DEC-021`). |
| **PoA-5** | Optional local WASM (OFF default, `fetch`, embedded `Uint8Array`, worker, unload) | **LIMITED (expected)** — OFF default OK; `fetch('test.wasm')` **blocked**; **embedded `Uint8Array` PASS (`42`)**; **worker WASM PASS (`42`)**; clean unload OK | **LIMITED (expected)** — Identical | Bundle optional original WASM modules as JS `Uint8Array` payloads loaded lazily on opt-in (`DEC-023`). |
| **PoA-6** | Offline APIs, codecs & multi-window `BroadcastChannel` | **PASS** — `isSecureContext: true`, `crossOriginIsolated: false`, `SharedArrayBuffer: false`. All 4 WebCodecs APIs + VP9/AV1/H.264 encode `true`. `AudioWorklet`, `OfflineAudioContext`, `OffscreenCanvas`, `crypto.subtle`, `BroadcastChannel` (2-tab ping/pong **PASS!**). **Important:** real Chrome returned `showOpenFilePicker`/`showDirectoryPicker: false` (headless returned `true`). | **PASS** — Identical headless API & 2-tab `BroadcastChannel` ping/pong PASS | Treat FS Access API as optional enhancement only (rely on `<input type="file">`). Use `BroadcastChannel` as best-effort multi-window sync (`DEC-024`). Pure-JS WAV encoder needed since `MediaRecorder` lacks WAV/FLAC/MP3/Ogg-Opus. |
| **PoA-7** | Player vs. Studio session isolation & teardown | **PASS** — Dual independent `AudioContext` state/mute/teardown verified | **PASS** — Identical | Maintain independent `AudioContext` + object URL ownership per session. |
| **PoA-8** | Recovery after interruption & corrupt/older snapshot rejection | **PASS** — After reload: interrupted journal detected, prompt visible, corrupt/older candidate rejected, committed rev `1` protected | **PASS** — Identical | Carry forward validated journal + checksum snapshot pattern into `P3`. |

## `MediaRecorder` Support Matrix (Identical in Chrome & Edge `159.0.0.0`)
- **Supported:** `video/webm;codecs=vp8,opus`, `video/webm;codecs=vp9,opus`, `video/webm;codecs=av01.0.05M.08,opus`, `video/mp4;codecs=avc1.42E01E,mp4a.40.2`, `video/mp4;codecs=av01.0.05M.08,mp4a.40.2`, `video/x-matroska;codecs=avc1.42E01E,opus`, `audio/webm;codecs=opus`, `audio/mp4;codecs=mp4a.40.2`
- **Unsupported:** `audio/ogg;codecs=opus`, `audio/wav`, `audio/flac`, `audio/mpeg`

## Notable Headless vs. Normal Browser Discrepancy
- `showOpenFilePicker` / `showDirectoryPicker` returned `false` in the user's normal Chrome `159.0.0.0` session and `true` in headless Chrome/Edge. Normal-browser behavior is authoritative: **do not require File System Access API.**

## Artifacts
Raw JSON logs stored locally in scratch:
- `chrome-poa-auto.json`
- `edge-poa-auto.json`
