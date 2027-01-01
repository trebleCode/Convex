# Convex

**One Environment. Every Capability.**

Convex is an MIT-licensed, 100% local-first media player and non-destructive audio/video studio. It runs directly from disk in **Google Chrome** (primary) or **Microsoft Edge** (secondary) over `file://`—with **zero installation, zero servers, zero accounts, zero telemetry, and zero runtime dependencies**.

## Table of Contents

- [What You Can Do](#what-you-can-do)
  - [Convex Player — Watch & Listen](#convex-player--watch--listen)
  - [Convex Studio — Edit & Export](#convex-studio--edit--export)
  - [Shared Media Library — Organize & Check Formats](#shared-media-library--organize--check-formats)
  - [Settings & Privacy](#settings--privacy)
- [Quick Start](#quick-start)
  - [Player Keyboard Shortcuts](#player-keyboard-shortcuts)
- [Embed Just the Player](#embed-just-the-player)
- [Repository Structure](#repository-structure)
- [Browser Support & License](#browser-support--license)

---

## What You Can Do

### Convex Player — Watch & Listen

![Convex Player](docs/screenshots/convex-player.png)

- **Play local files instantly:** Drag and drop any video or audio file from your computer—no uploading or waiting.
- **Distraction-free viewing:** Buttons fade out after 10 seconds while you watch, leaving the progress bar visible.
- **Full playback control:** Build a queue, loop tracks, change speed (`1×`), and use simple keyboard shortcuts.
- **Player-only mode:** Open `player.html` anytime for a lightweight player without editing tools.

### Convex Studio — Edit & Export

#### Timeline & Dual Video+Audio Tracks
![Convex Studio — Timeline and Dual Video+Audio Tracks](docs/screenshots/convex-studio.png)

- **Visual tracks & accurate waveforms:** Video clips display both a frame filmstrip and their audio waveform (`V+A`), while audio tracks show detailed waveforms (`AUD`).
- **Safe, non-destructive editing:** Split clips at the playhead, add markers, lock/mute/solo tracks, and undo/redo safely—your original files are never modified.

#### Built-in Effects & Keyframes
![Convex Studio — Built-in Effects and Keyframes](docs/screenshots/convex-studio-effects.png)

- **Categorized built-in effects:** Add effects from *Color & Tone* (Brightness, Contrast, Gamma, Saturation), *Transform & Crop* (Opacity, Scale, Position, Rotation), *Audio Dynamics & EQ* (Low-Pass, High-Pass, Resonance), and *Advanced Processing* (LUFS Normalization).
- **Live preview & keyframes:** Adjust sliders with instant preview feedback and animate any parameter over time using `+ Keyframe`.

#### Audio Mixer & Level Metering
![Convex Studio — Audio Mixer](docs/screenshots/convex-studio-mixer.png)

- **Track faders & pan:** Balance volume and left/right pan for every audio track independently.
- **Bus A & Master output:** Route tracks to Bus A and shape your final mix with a dedicated Master fader.
- **Live loudness meters:** Monitor Peak, RMS, and LUFS readouts right inside the Studio inspector.

#### Offline Export & Portable Backups
![Convex Studio — Export and Preflight](docs/screenshots/convex-studio-export.png)

- **Automatic preflight check:** Verifies all media sources, effects, and encoders before rendering starts.
- **Export finished files locally:** Render lossless WAV audio or WebM/MP4 video directly in your browser with zero uploads.
- **Portable project archives:** Save or share your entire project—including media and edits—as a single `.convex.zip` file.

### Shared Media Library — Organize & Check Formats

![Shared Media Library](docs/screenshots/convex-library.png)

- **Stay organized:** Import files or folders, switch between grid and list views, mark favorites, and build playlists.
- **Instant format check:** Click any file to open the Inspector on the right and see at a glance what your browser can play, edit, and export.
- **One-click handoff:** Jump straight into playback with *Play in Player* or pull clips into Studio.

### Settings & Privacy

![Convex Settings](docs/screenshots/convex-settings.png)

- **Customize your workspace:** Adjust playback behavior, keyboard shortcuts, accessibility options, and even hide Studio for a clean Player-only view.
- **100% offline & private:** No accounts, no internet connection required, and nothing ever leaves your computer.
- **Optional local processing:** Extra local processing stays off by default and requires zero downloads.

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
