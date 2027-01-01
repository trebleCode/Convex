# Convex

**One Environment. Every Capability.**

Convex is a free, MIT-licensed, 100% local-first media player and non-destructive audio/video studio. It runs directly from your computer in **Google Chrome** (primary) or **Microsoft Edge** (secondary) with **zero installation, zero servers, zero accounts, zero telemetry, and zero runtime dependencies**.

---

## Screenshots

### Convex Player
![Convex Player](docs/screenshots/convex-player.png)

### Shared Media Library & 10-Stage Capability Registry
![Convex Media Library](docs/screenshots/convex-library.png)

### Convex Studio
![Convex Studio](docs/screenshots/convex-studio.png)

### Settings
![Convex Settings](docs/screenshots/convex-settings.png)

---

## Try It Out in 2 Minutes (Step-by-Step)

### Step 1: Download or Clone
- **From GitHub Releases:** Download `convex-0.1.0.zip` and extract it to any folder on your computer.
- **From GitHub Source:** Clone or download this repository as a ZIP and extract it.

### Step 2: Launch Convex
1. Open the extracted folder.
2. Double-click **`index.html`** (it opens directly in Chrome or Edge via `file://`).
   - *Want only the lightweight embeddable player?* Double-click **`player.html`** instead.

### Step 3: Try Convex Player (Default View)
1. Click **Open Files** (or drag and drop directly onto the window).
2. Select **`samples/convex-sample.mp4`** (included in this package — a 10-second 720p H.264/AAC test video).
3. Click the **Play** button (Convex never autoplays unexpectedly).
4. Try:
   - Moving your mouse away during playback — controls fade after **10 seconds** while the **timeline stays visible**.
   - Keyboard shortcuts: **`Space`** / **`K`** (Play/Pause), **`←`** / **`→`** (±5 s), **`↑`** / **`↓`** (Volume), **`M`** (Mute), **`F`** (Fullscreen).
   - Opening the **Queue** button (bottom right).

### Step 4: Try the Shared Media Library
1. Click **Media Library** in the top navigation bar.
2. Click **Import Files** and select **`samples/convex-sample.mp4`** (plus any audio/video files on your computer).
3. Click the imported card to open the right-hand **Inspector**:
   - View detected container/technical properties and the **10-Stage Capability Registry** breakdown.
   - Toggle **Grid / List** view, create a **Playlist** on the left, or click **Play in Player**.

### Step 5: Try Convex Studio (Non-Destructive Editing)
1. With `samples/convex-sample.mp4` loaded in **Player**, click **Studio** in the top navigation bar.
   - Studio automatically loads the Player's file into your empty project's **Project Bin** and **Timeline** (without modifying the original file on disk, and without overwriting if you already have a Studio project open).
2. Use the **`<`** and **`>`** buttons next to the project dropdown in the top bar to switch between projects (click **New Project** to create a second project and try switching).
3. Click the clip on track **`V1`**, scrub the **Ruler**, and try:
   - **Split at Playhead**, **+ Marker**, **+ Audio Track**, or **M / S / L / V** track flags.
   - **Effects** tab (right panel): add **Brightness & Contrast** or **Transform & Opacity**, adjust sliders, or add **Keyframes**.
   - **Audio Mixer** tab: adjust faders/pan and inspect Peak / RMS / ITU-R BS.1770 LUFS meters.
   - **Save** (`Ctrl+Z` / `Ctrl+Y` undo/redo persist in IndexedDB across browser restarts), **Export ZIP** (`.convex.zip` portable archive), or **Export** (preflight check + offline **WAV** or **WebM** render).

### Step 6: Try Settings & Optional WASM
1. Click **Settings** in the top bar to explore all 9 categories.
2. Under **Interface & Workspace**, you can turn off **Show Studio** for a clean Player-only experience.
3. Under **Performance & Processing**, **Optional local WASM** is **off by default** and can be opted in without any network download.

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
├── docs/                    # Architecture decisions, traceability, risks, PoA & test reports
├── LICENSE                  # MIT License
├── THIRD_PARTY_NOTICES.md   # Zero-runtime-dependency & codec patent notice
├── SECURITY.md              # Local-first threat model & ZIP hardening notes
├── CHANGELOG.md             # Release history
├── SBOM.json                # CycloneDX 1.5 SBOM (0 third-party runtime dependencies)
└── RELEASE_MANIFEST.json    # Release metadata
```

## Browser Support

- **Primary:** Google Chrome (desktop)
- **Secondary:** Microsoft Edge (desktop)
- **Offline:** Works 100% offline over `file://` or static hosting.
