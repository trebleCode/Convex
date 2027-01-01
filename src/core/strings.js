/* Convex Core — Centralized English (US) UI strings (ARCH-037). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};
  global.Convex.Strings = {
    appName: 'Convex',
    tagline: 'One Environment. Every Capability.',
    nav: {
      player: 'Player',
      library: 'Media Library',
      studio: 'Studio',
      settings: 'Settings',
      notifications: 'Notifications'
    },
    player: {
      emptyTitle: 'Open a file to start playing',
      emptyDesc: 'Local-first playback with zero uploads. Drop audio or video here, or choose files from your computer.',
      openFiles: 'Open Files',
      openFolder: 'Open Folder',
      emptyHint: 'Keyboard: Space/K play-pause · ←/→ seek · ↑/↓ volume · M mute · F fullscreen',
      play: 'Play',
      pause: 'Pause',
      prev: 'Previous item',
      next: 'Next item',
      back5: 'Back 5 seconds',
      fwd5: 'Forward 5 seconds',
      mute: 'Mute',
      unmute: 'Unmute',
      loop: 'Loop',
      speed: 'Speed',
      queue: 'Queue',
      closeQueue: 'Close queue',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit fullscreen',
      tracks: 'Tracks',
      subtitles: 'Subtitles',
      controlsHiddenLabel: 'Controls hidden — move pointer or press a key to show',
      audioOnlyBadge: 'Audio',
      videoBadge: 'Video',
      staticBadge: 'Static Resource',
      dropReady: 'Drop media files to play',
      noQueueItems: 'Queue is empty.',
      errorTitle: 'Unable to play this file',
      errorSafeNote: 'Your original media file has not been modified.'
    },
    shell: {
      libraryPhaseTitle: 'Media Library',
      libraryPhaseDesc: 'The shared Media Library (list/grid views, search, filters, collections, and detailed codec support reports) is scheduled for Phase P2.',
      libraryOpenHint: 'You can already open and queue multiple local files directly inside Convex Player.',
      studioPhaseTitle: 'Convex Studio',
      studioPhaseDesc: 'Non-destructive project editing, timeline, independent Preview, audio mixer, and export are scheduled for Phases P3–P5.',
      studioDisabledNote: 'You can hide Studio anytime in Settings for a focused Player-only experience.',
      settingsTitle: 'Settings',
      settingsLead: 'Local preferences saved in this browser. No account or network connection is used.',
      notifTitle: 'Notifications & Diagnostics',
      notifEmpty: 'No notifications yet.',
      notifClear: 'Clear',
      notifExport: 'Export Diagnostics'
    }
  };
})(window);
