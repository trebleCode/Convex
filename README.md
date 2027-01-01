# Convex

**One Environment. Every Capability.**

Convex is an MIT-licensed, 100% local-first media player and non-destructive audio/video studio. It runs directly from disk in **Google Chrome** (primary) or **Microsoft Edge** (secondary) over `file://`—with **zero installation, zero servers, zero accounts, zero telemetry, and zero runtime dependencies**.

---

## Highlights

- **Convex Player (`index.html` / `player.html`)** — Smooth local playback with a 10-second auto-hide control bar, persistent seek timeline, queue management, playback speed control, and full keyboard navigation. Also available as a standalone embeddable player (`player.html`) with no Studio or IndexedDB overhead.
- **Shared Media Library** — Fast async 64 KB header sniffer (via inline Blob worker), playlists, favorites, grid/list views, and a **10-Stage Capability Registry** per file.
- **Convex Studio** — Non-destructive multi-track timeline (`V1`/`A1`+), rational timebase, frame-accurate preview, categorized effects with keyframes, Web Audio mixer with Peak / RMS / ITU-R BS.1770 LUFS metering, persistent IndexedDB undo/redo, and portable `.convex.zip` project archives.
- **Offline Export** — Preflight-gated export to pure-JS **WAV/PCM** or **WebM/MP4**.
- **Privacy & Security First** — Original media files are never modified. Untrusted media/ZIP inputs are hardened, and optional first-party WASM processing is **off by default**.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/convex-player.png" alt="Convex Player" width="100%" />
      <br /><sub><b>Convex Player</b> — Transport controls, queue, and auto-hide HUD</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/convex-library.png" alt="Shared Media Library" width="100%" />
      <br /><sub><b>Shared Media Library</b> — Inspector &amp; 10-Stage Capability Registry</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/convex-studio.png" alt="Convex Studio" width="100%" />
      <br /><sub><b>Convex Studio</b> — Non-destructive timeline, preview, and effects</sub>
    </td>
    <td width="50%">
      <img src="docs/screenshots/convex-settings.png" alt="Settings" width="100%" />
      <br /><sub><b>Settings</b> — 9 configuration categories &amp; optional local WASM</sub>
    </td>
  </tr>
</table>

---

## Quick Start

1. **Get Convex:** Download `convex-0.1.0.zip` from Releases (or clone this repository) and extract it.
2. **Launch:** Double-click **`index.html`** to open the full environment in Chrome or Edge.
   - *Need only the lightweight player?* Open **`player.html`** instead.
3. **Load Media:** Click **Open** (or drag and drop a file onto the window). A 10-second 720p H.264/AAC test clip is included at `samples/convex-sample.mp4`.
4. **Edit Non-Destructively:** Switch to **Studio** in the top navigation bar to edit clips on the timeline, apply effects, mix audio, save to IndexedDB, or export to WAV/WebM/`.convex.zip`.

### Player Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` / `K` | Play / Pause |
| `←` / `→` | Seek ±5 seconds |
| `↑` / `↓` | Volume up / down |
| `M` | Mute / Unmute |
| `F` | Fullscreen |

---

## Repository Structure

```text
├── index.html               # Full Convex environment (Player + Library + Studio + Settings)
├── player.html              # Standalone embeddable Convex Player (zero Shell/Studio/IndexedDB)
├── samples/
│   └── convex-sample.mp4    # 10s 1280×720 H.264/AAC test video
├── assets/icons/            # Flat geometric Convex SVG mark
├── src/
│   ├── app/                 # Shell & 9-group Settings view
│   ├── core/                # Namespace, strings, events, capabilities, shortcuts, storage, sessions, resource manager
│   ├── player/              # Embeddable Convex.Player component
│   ├── library/             # Shared Media Library store & UI
│   ├── media/               # Pure-JS async Blob-worker 64 KB header sniffer
│   ├── studio/              # Project schema/ZIP, ProjectManager, ProcessingGraph, AudioMixer, Studio UI
│   ├── export/              # ExportManager (preflight, WAV, WebM/MP4) & Export UI
│   ├── engines/             # Optional embedded first-party Convex WASM module (OFF by default)
│   └── styles/              # Dark charcoal / electric cyan / silver CSS tokens & layouts
├── docs/                    # Architecture decisions, traceability, risks, PoA, screenshots & test reports
├── LICENSE                  # MIT License
├── THIRD_PARTY_NOTICES.md   # Zero-runtime-dependency & codec patent notice
├── SECURITY.md              # Local-first threat model & ZIP hardening notes
├── CHANGELOG.md             # Release history
├── SBOM.json                # CycloneDX 1.5 SBOM (0 third-party runtime dependencies)
└── RELEASE_MANIFEST.json    # Release metadata
```

## Browser Support & License

- **Primary:** Google Chrome (desktop)
- **Secondary:** Microsoft Edge (desktop)
- **Offline:** Works 100% offline over `file://` or static hosting
- **License:** [MIT](LICENSE)
