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

<table>
  <tr>
    <td width="55%">
      <img src="docs/screenshots/convex-player.png" alt="Convex Player" width="100%" />
    </td>
    <td width="45%" valign="top">
      <ul>
        <li><strong>Play local files instantly:</strong> Drag and drop any video or audio file from your computer—no uploading or waiting.</li>
        <li><strong>Distraction-free viewing:</strong> Buttons fade out after 10 seconds while you watch, leaving the progress bar visible.</li>
        <li><strong>Full playback control:</strong> Build a queue, loop tracks, change speed (<code>1×</code>), and use simple keyboard shortcuts.</li>
        <li><strong>Player-only mode:</strong> Open <code>player.html</code> anytime for a lightweight player without editing tools.</li>
      </ul>
    </td>
  </tr>
</table>

### Convex Studio — Edit & Export

<table>
  <tr>
    <td width="55%">
      <img src="docs/screenshots/convex-studio.png" alt="Convex Studio — Timeline and Effects" width="100%" />
    </td>
    <td width="45%" valign="top">
      <strong>Timeline, Dual Video+Audio Tracks &amp; Effects</strong>
      <ul>
        <li><strong>Visual tracks &amp; accurate waveforms:</strong> Video clips display both a frame filmstrip and their audio waveform (<code>V+A</code>), while audio tracks show detailed waveforms (<code>AUD</code>).</li>
        <li><strong>Safe, non-destructive editing:</strong> Split clips at the playhead, add markers, lock/mute/solo tracks, and undo/redo safely—your original files are never modified.</li>
        <li><strong>Live effects &amp; keyframes:</strong> Apply adjustments like <em>Brightness &amp; Contrast</em> or <em>Transform &amp; Opacity</em>, preview changes in real time, and animate parameters with keyframes.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="55%">
      <img src="docs/screenshots/convex-studio-mixer.png" alt="Convex Studio — Audio Mixer" width="100%" />
    </td>
    <td width="45%" valign="top">
      <strong>Audio Mixer &amp; Level Metering</strong>
      <ul>
        <li><strong>Track faders &amp; pan:</strong> Balance volume and left/right pan for every audio track independently.</li>
        <li><strong>Bus A &amp; Master output:</strong> Route tracks to Bus A and shape your final mix with a dedicated Master fader.</li>
        <li><strong>Live loudness meters:</strong> Monitor Peak, RMS, and LUFS readouts right inside the Studio inspector.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="55%">
      <img src="docs/screenshots/convex-studio-export.png" alt="Convex Studio — Export and Preflight" width="100%" />
    </td>
    <td width="45%" valign="top">
      <strong>Offline Export &amp; Portable Backups</strong>
      <ul>
        <li><strong>Automatic preflight check:</strong> Verifies all media sources, effects, and encoders before rendering starts.</li>
        <li><strong>Export finished files locally:</strong> Render lossless WAV audio or WebM/MP4 video directly in your browser with zero uploads.</li>
        <li><strong>Portable project archives:</strong> Save or share your entire project—including media and edits—as a single <code>.convex.zip</code> file.</li>
      </ul>
    </td>
  </tr>
</table>

### Shared Media Library — Organize & Check Formats

<table>
  <tr>
    <td width="55%">
      <img src="docs/screenshots/convex-library.png" alt="Shared Media Library" width="100%" />
    </td>
    <td width="45%" valign="top">
      <ul>
        <li><strong>Stay organized:</strong> Import files or folders, switch between grid and list views, mark favorites, and build playlists.</li>
        <li><strong>Instant format check:</strong> Click any file to open the Inspector on the right and see at a glance what your browser can play, edit, and export.</li>
        <li><strong>One-click handoff:</strong> Jump straight into playback with <em>Play in Player</em> or pull clips into Studio.</li>
      </ul>
    </td>
  </tr>
</table>

### Settings & Privacy

<table>
  <tr>
    <td width="55%">
      <img src="docs/screenshots/convex-settings.png" alt="Convex Settings" width="100%" />
    </td>
    <td width="45%" valign="top">
      <ul>
        <li><strong>Customize your workspace:</strong> Adjust playback behavior, keyboard shortcuts, accessibility options, and even hide Studio for a clean Player-only view.</li>
        <li><strong>100% offline &amp; private:</strong> No accounts, no internet connection required, and nothing ever leaves your computer.</li>
        <li><strong>Optional local processing:</strong> Extra local processing stays off by default and requires zero downloads.</li>
      </ul>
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
