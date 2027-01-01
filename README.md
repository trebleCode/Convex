# Convex

**One Environment. Every Capability.**

Convex is an MIT-licensed, 100% local-first media player and non-destructive audio/video studio. It runs directly from disk in **Google Chrome** (primary) or **Microsoft Edge** (secondary) over `file://`—with **zero installation, zero servers, zero accounts, zero telemetry, and zero runtime dependencies**.

## Table of Contents

- [What You Can Do](#what-you-can-do)
  - [Convex Player — Watch & Listen](#convex-player--watch--listen)
  - [Convex Studio — Edit & Export](#convex-studio--edit--export)
  - [Media Library & Privacy](#media-library--privacy)
- [Screenshots](#screenshots)
- [Quick Start](#quick-start)
  - [Player Keyboard Shortcuts](#player-keyboard-shortcuts)
- [Embed Just the Player](#embed-just-the-player)
- [Repository Structure](#repository-structure)
- [Browser Support & License](#browser-support--license)

---

## What You Can Do

### Convex Player — Watch & Listen
- **Play local video and audio instantly:** Drag and drop files from your computer with no uploading or waiting.
- **Distraction-free viewing:** Playback buttons gently fade out after 10 seconds while you watch, keeping the progress bar visible.
- **Full playback control:** Build a queue of files, loop tracks, adjust playback speed, and control everything with simple keyboard shortcuts.
- **Player-only mode:** Open `player.html` anytime you want a fast, lightweight player without any editing tools.

### Convex Studio — Edit & Export
- **Safe, non-destructive editing:** Trim, split, and arrange video and audio clips on a timeline—your original files on disk are never altered.
- **Visual effects & live preview:** Scrub frame by frame, adjust brightness, contrast, or position/opacity, and animate changes over time.
- **Built-in audio mixing:** Balance volume and pan across multiple audio tracks with live level meters.
- **Save & export your work:** Your project and undo history stay saved locally in your browser, and you can export finished audio/video files or portable `.convex.zip` project backups.

### Media Library & Privacy
- **Stay organized:** Group your files into playlists, mark favorites, and see at a glance which formats your browser supports.
- **100% offline & private:** No accounts, no internet connection required, and nothing ever leaves your computer.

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

No installation, command line, or account required:

1. **Download & Unzip:** [**Download Convex (`convex-0.1.0.zip`)**](https://github.com/trebleCode/Convex/raw/main/convex-0.1.0.zip) (or download the [repository ZIP](https://github.com/trebleCode/Convex/archive/refs/heads/main.zip) from [trebleCode/Convex](https://github.com/trebleCode/Convex)) and extract the folder anywhere on your computer.
2. **Open Convex:** Open the extracted folder and double-click **`index.html`**. It launches directly in **Google Chrome** or **Microsoft Edge**.
   - *Just want a simple media player?* Double-click **`player.html`** instead.
3. **Play Something:** Drag and drop any video or audio file onto the window, or click **Open** to browse your computer (a sample video is included in the `samples` folder).
4. **Edit Safely (Optional):** Click **Studio** at the top to trim clips, adjust audio, add effects, and export a new copy. Your original files are never modified.

### Player Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` / `K` | Play / Pause |
| `←` / `→` | Seek ±5 seconds |
| `↑` / `↓` | Volume up / down |
| `M` | Mute / Unmute |
| `F` | Fullscreen |

---

## Embed Just the Player

Convex Player can be embedded in any static web page without loading Studio, Media Library, or IndexedDB (see [`player.html`](player.html) for the full standalone page):

```html
<!-- 1. Player styles -->
<link rel="stylesheet" href="src/styles/tokens.css">
<link rel="stylesheet" href="src/styles/player.css">

<!-- 2. Mount container -->
<div id="my-player" style="width: 100%; height: 480px;"></div>

<!-- 3. Player-only scripts (zero Shell, Studio, or IndexedDB) -->
<script defer src="src/core/namespace.js"></script>
<script defer src="src/core/strings.js"></script>
<script defer src="src/core/events.js"></script>
<script defer src="src/player/player-core.js"></script>
<script>
  document.addEventListener('DOMContentLoaded', () => {
    window.Convex.Player.mount(document.getElementById('my-player'), {
      autoHideEnabled: true,
      autoHideSeconds: 10,
      allowLocalOpen: true,
      sources: [
        { title: 'Sample Video', src: 'samples/convex-sample.mp4', type: 'video/mp4', kind: 'video' }
      ]
    });
  });
</script>
```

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
