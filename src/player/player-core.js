/* Convex Player — Standalone, embeddable playback component (DEC-025).
 * Requires ONLY: namespace.js (optional), strings.js (optional), events.js (DOM helpers),
 * tokens.css, and player.css. Zero Shell, Studio, or IndexedDB dependency.
 *
 * Public API:
 *   const player = Convex.Player.mount(containerEl, {
 *     sources: [{ title, src, type, kind: 'audio'|'video', subtitleSrc? }], // optional static resources
 *     autoHideEnabled: true,
 *     autoHideSeconds: 10,
 *     volume: 1,
 *     muted: false,
 *     playbackRate: 1,
 *     allowLocalOpen: true,
 *     session: optionalSessionObject,
 *     onStateChange: fn,
 *     onError: fn,
 *     onNotify: fn,
 *     onPreferenceChange: fn
 *   });
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var ICONS = {
    play: [{ tag: 'polygon', points: '6 4 20 12 6 20 6 4', fill: 'currentColor', stroke: 'none' }],
    pause: [
      { tag: 'rect', x: '6', y: '4', width: '4', height: '16', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '14', y: '4', width: '4', height: '16', fill: 'currentColor', stroke: 'none' }
    ],
    prev: [
      { tag: 'polygon', points: '19 20 9 12 19 4 19 20', fill: 'currentColor', stroke: 'none' },
      { tag: 'line', x1: '5', y1: '19', x2: '5', y2: '5' }
    ],
    next: [
      { tag: 'polygon', points: '5 4 15 12 5 20 5 4', fill: 'currentColor', stroke: 'none' },
      { tag: 'line', x1: '19', y1: '5', x2: '19', y2: '19' }
    ],
    volHigh: [
      { tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5', fill: 'currentColor', stroke: 'none' },
      { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' },
      { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' }
    ],
    volMute: [
      { tag: 'polygon', points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5', fill: 'currentColor', stroke: 'none' },
      { tag: 'line', x1: '23', y1: '9', x2: '17', y2: '15' },
      { tag: 'line', x1: '17', y1: '9', x2: '23', y2: '15' }
    ],
    loop: [
      { tag: 'polyline', points: '17 1 21 5 17 9' },
      { d: 'M3 11V9a4 4 0 0 1 4-4h14' },
      { tag: 'polyline', points: '7 23 3 19 7 15' },
      { d: 'M21 13v2a4 4 0 0 1-4 4H3' }
    ],
    list: [
      { tag: 'line', x1: '8', y1: '6', x2: '21', y2: '6' },
      { tag: 'line', x1: '8', y1: '12', x2: '21', y2: '12' },
      { tag: 'line', x1: '8', y1: '18', x2: '21', y2: '18' },
      { tag: 'line', x1: '3', y1: '6', x2: '3.01', y2: '6' },
      { tag: 'line', x1: '3', y1: '12', x2: '3.01', y2: '12' },
      { tag: 'line', x1: '3', y1: '18', x2: '3.01', y2: '18' }
    ],
    fullscreen: [
      { d: 'M8 3H5a2 2 0 0 0-2 2v3' },
      { d: 'M21 8V5a2 2 0 0 0-2-2h-3' },
      { d: 'M3 16v3a2 2 0 0 0 2 2h3' },
      { d: 'M16 21h3a2 2 0 0 0 2-2v-3' }
    ],
    exitFs: [
      { d: 'M4 14h6v6' },
      { d: 'M20 10h-6V4' },
      { d: 'M14 10l7-7' },
      { d: 'M3 21l7-7' }
    ],
    close: [
      { tag: 'line', x1: '18', y1: '6', x2: '6', y2: '18' },
      { tag: 'line', x1: '6', y1: '6', x2: '18', y2: '18' }
    ],
    folder: [
      { d: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z' }
    ],
    file: [
      { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' },
      { tag: 'polyline', points: '14 2 14 8 20 8' }
    ],
    music: [
      { d: 'M9 18V5l12-2v13' },
      { tag: 'circle', cx: '6', cy: '18', r: '3' },
      { tag: 'circle', cx: '18', cy: '16', r: '3' }
    ],
    film: [
      { tag: 'rect', x: '2', y: '2', width: '20', height: '20', rx: '2.18', ry: '2.18' },
      { tag: 'line', x1: '7', y1: '2', x2: '7', y2: '22' },
      { tag: 'line', x1: '17', y1: '2', x2: '17', y2: '22' },
      { tag: 'line', x1: '2', y1: '12', x2: '22', y2: '12' }
    ],
    back5: [{ d: 'M11 19l-9-7 9-7v14z' }, { d: 'M22 19l-9-7 9-7v14z' }],
    fwd5: [{ d: 'M13 19l9-7-9-7v14z' }, { d: 'M2 19l9-7-9-7v14z' }]
  };

  var AUDIO_EXT_RE = /\.(wav|flac|mp3|m4a|aac|ogg|oga|opus|weba)$/i;
  var VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|mkv|ogv|avi)$/i;

  function detectKind(fileOrSrc) {
    var mime = (fileOrSrc.type || '').toLowerCase();
    var name = (fileOrSrc.name || fileOrSrc.title || fileOrSrc.src || '').toLowerCase();
    if (fileOrSrc.kind === 'audio' || fileOrSrc.kind === 'video') return fileOrSrc.kind;
    if (mime.indexOf('audio/') === 0) return 'audio';
    if (mime.indexOf('video/') === 0) return 'video';
    if (AUDIO_EXT_RE.test(name)) return 'audio';
    if (VIDEO_EXT_RE.test(name)) return 'video';
    return 'unknown';
  }

  function mediaErrorMessage(code, fileName) {
    var name = fileName || 'this file';
    switch (code) {
      case 1: return 'Playback was aborted before loading finished.';
      case 2: return 'The browser could not read "' + name + '" completely.';
      case 3: return 'The browser encountered a decoding error while reading "' + name + '". The file may be damaged or use an unsupported profile.';
      case 4: return 'This browser does not support the container or codec used by "' + name + '". (For example, archival FFV1/MKV is not natively playable in Chromium.)';
      default: return 'This browser could not play "' + name + '".';
    }
  }

  function mount(container, userOptions) {
    var dom = global.Convex.DOM;
    var h = dom.h;
    var icon = dom.svgIcon;
    var S = (global.Convex.Strings && global.Convex.Strings.player) || {
      emptyTitle: 'Open a file to start playing',
      emptyDesc: 'Local-first playback with zero uploads.',
      openFiles: 'Open Files',
      openFolder: 'Open Folder',
      emptyHint: 'Space play/pause · Arrows seek/volume · M mute · F fullscreen',
      play: 'Play',
      pause: 'Pause',
      prev: 'Previous',
      next: 'Next',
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
      audioOnlyBadge: 'Audio',
      videoBadge: 'Video',
      staticBadge: 'Static Resource',
      noQueueItems: 'Queue is empty.',
      errorTitle: 'Unable to play this file',
      errorSafeNote: 'Your original media file has not been modified.'
    };

    var opts = Object.assign({
      sources: [],
      autoHideEnabled: true,
      autoHideSeconds: 10,
      volume: 1,
      muted: false,
      playbackRate: 1,
      loop: false,
      allowLocalOpen: true,
      session: null,
      onStateChange: null,
      onError: null,
      onNotify: null,
      onPreferenceChange: null
    }, userOptions || {});

    var ownedLocalUrls = new Set();
    var queue = [];
    var currentIndex = -1;
    var activeMedia = null; // HTMLVideoElement or HTMLAudioElement
    var mode = 'empty'; // empty | audio | video | error
    var lastError = null;
    var hideTimer = null;
    var isScrubbing = false;
    var controlsHidden = false;
    var queueOpen = false;
    var destroyed = false;

    function registerUrl(url) {
      if (opts.session && opts.session.registerUrl) {
        opts.session.registerUrl(url);
      } else if (url && url.indexOf('blob:') === 0) {
        ownedLocalUrls.add(url);
      }
      return url;
    }

    function revokeUrl(url) {
      if (!url) return;
      if (opts.session && opts.session.revokeUrl) {
        opts.session.revokeUrl(url);
      } else if (ownedLocalUrls.has(url)) {
        try { URL.revokeObjectURL(url); } catch (_) {}
        ownedLocalUrls.delete(url);
      }
    }

    /* -------- Build DOM -------- */
    var videoEl = h('video', {
      className: 'cxp-video cx-hidden',
      preload: 'metadata',
      playsinline: true
    });
    var audioEl = h('audio', {
      className: 'cx-hidden',
      preload: 'metadata'
    });

    // Empty state (SCR-01)
    var fileInputEmpty = h('input', {
      type: 'file',
      multiple: true,
      accept: 'audio/*,video/*,.mkv,.flac,.wav,.mp3,.mp4,.webm,.ogg,.opus,.m4a,.mov',
      onchange: function (e) { loadFiles(e.target.files, { replaceQueue: queue.length === 0 }); e.target.value = ''; }
    });
    var folderInputEmpty = h('input', {
      type: 'file',
      webkitdirectory: true,
      multiple: true,
      onchange: function (e) { loadFiles(e.target.files, { replaceQueue: queue.length === 0 }); e.target.value = ''; }
    });

    var emptyView = h('div', { className: 'cxp-empty' }, [
      h('div', { className: 'cxp-empty-mark' }, [icon(ICONS.play)]),
      h('h2', { text: S.emptyTitle }),
      h('p', { text: S.emptyDesc }),
      opts.allowLocalOpen ? h('div', { className: 'cxp-empty-actions' }, [
        h('label', { className: 'cx-btn cx-btn-primary cx-file-label' }, [
          icon(ICONS.file),
          h('span', { text: S.openFiles }),
          fileInputEmpty
        ]),
        h('label', { className: 'cx-btn cx-file-label' }, [
          icon(ICONS.folder),
          h('span', { text: S.openFolder }),
          folderInputEmpty
        ])
      ]) : null,
      h('div', { className: 'cxp-empty-hint', text: S.emptyHint })
    ]);

    // Audio stage (SCR-02)
    var audioTitleEl = h('h2', { className: 'cxp-audio-title', text: '' });
    var audioSubEl = h('div', { className: 'cxp-audio-sub' });
    var audioStage = h('div', { className: 'cxp-audio-stage cx-hidden', dataset: { playing: 'false' } }, [
      h('div', { className: 'cxp-artwork' }, [icon(ICONS.music)]),
      h('div', { className: 'cxp-audio-meter', 'aria-hidden': 'true' }, [
        h('span', { className: 'cxp-meter-bar' }),
        h('span', { className: 'cxp-meter-bar' }),
        h('span', { className: 'cxp-meter-bar' }),
        h('span', { className: 'cxp-meter-bar' }),
        h('span', { className: 'cxp-meter-bar' })
      ]),
      h('div', { className: 'cxp-audio-meta' }, [audioTitleEl, audioSubEl])
    ]);

    // Error state
    var errTitleEl = h('h3', { text: S.errorTitle });
    var errMsgEl = h('p', { text: '' });
    var errSafeEl = h('p', { className: 'cxp-error-safe', text: S.errorSafeNote });
    var errOpenBtn = h('label', { className: 'cx-btn cx-btn-primary cx-file-label' }, [
      icon(ICONS.file),
      h('span', { text: 'Choose Another File' }),
      h('input', {
        type: 'file',
        multiple: true,
        onchange: function (e) { loadFiles(e.target.files, { replaceQueue: false }); e.target.value = ''; }
      })
    ]);
    var errorView = h('div', { className: 'cxp-error cx-hidden', role: 'alert' }, [
      h('span', { className: 'cx-badge cx-badge-danger', text: 'Playback Unavailable' }),
      errTitleEl,
      errMsgEl,
      errSafeEl,
      opts.allowLocalOpen ? errOpenBtn : null
    ]);

    // Top overlay bar
    var topBadgeEl = h('span', { className: 'cx-badge cx-badge-accent cx-hidden' });
    var topTitleEl = h('span', { className: 'cxp-now-title', text: '' });
    var fileInputBar = h('input', {
      type: 'file',
      multiple: true,
      onchange: function (e) { loadFiles(e.target.files, { replaceQueue: false }); e.target.value = ''; }
    });
    var topBar = h('div', { className: 'cxp-topbar cx-hidden' }, [
      h('div', { className: 'cxp-topbar-info' }, [topBadgeEl, topTitleEl]),
      opts.allowLocalOpen ? h('label', { className: 'cx-btn cx-file-label', title: 'Add files to queue' }, [
        icon(ICONS.file),
        h('span', { text: 'Open' }),
        fileInputBar
      ]) : null
    ]);

    // Bottom Dock: timeline (ALWAYS visible!) + controls row (auto-hides in video mode)
    var timeCurEl = h('span', { className: 'cxp-time', text: '0:00' });
    var timeEndEl = h('span', { className: 'cxp-time cxp-time-end', text: '0:00' });
    var seekBufferedEl = h('div', { className: 'cxp-seek-buffered' });
    var seekFillEl = h('div', { className: 'cxp-seek-fill' });
    var seekInput = h('input', {
      className: 'cxp-seek-input',
      type: 'range',
      min: '0',
      max: '1000',
      step: '1',
      value: '0',
      'aria-label': 'Seek timeline'
    });
    var timelineRow = h('div', { className: 'cxp-timeline-row' }, [
      timeCurEl,
      h('div', { className: 'cxp-seek-wrap' }, [
        seekInput,
        h('div', { className: 'cxp-seek-track' }, [seekBufferedEl, seekFillEl])
      ]),
      timeEndEl
    ]);

    var btnPrev = h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': S.prev, title: S.prev, onclick: prevItem }, [icon(ICONS.prev)]);
    var btnBack = h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': S.back5, title: S.back5, onclick: function () { skip(-5); } }, [icon(ICONS.back5)]);
    var btnPlay = h('button', { type: 'button', className: 'cx-btn cx-btn-primary cx-btn-icon', 'aria-label': S.play, title: S.play, onclick: togglePlay }, [icon(ICONS.play)]);
    var btnFwd = h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': S.fwd5, title: S.fwd5, onclick: function () { skip(5); } }, [icon(ICONS.fwd5)]);
    var btnNext = h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': S.next, title: S.next, onclick: nextItem }, [icon(ICONS.next)]);

    var btnMute = h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': S.mute, title: S.mute, onclick: toggleMute }, [icon(ICONS.volHigh)]);
    var volSlider = h('input', {
      type: 'range',
      className: 'cx-range cxp-volume-slider',
      min: '0',
      max: '1',
      step: '0.02',
      value: String(opts.volume),
      'aria-label': 'Volume'
    });

    var speedSelect = h('select', {
      className: 'cx-select',
      'aria-label': S.speed,
      onchange: function (e) { setPlaybackRate(parseFloat(e.target.value)); }
    }, [0.5, 0.75, 1, 1.25, 1.5, 2].map(function (r) {
      var optEl = h('option', { value: String(r), text: r + '×' });
      if (r === opts.playbackRate) optEl.selected = true;
      return optEl;
    }));

    var btnLoop = h('button', {
      type: 'button',
      className: 'cx-btn cx-btn-ghost cx-btn-icon',
      'aria-label': S.loop,
      'aria-pressed': String(opts.loop),
      title: S.loop,
      onclick: toggleLoop
    }, [icon(ICONS.loop)]);

    var queueCountEl = h('span', { text: S.queue });
    var btnQueue = h('button', {
      type: 'button',
      className: 'cx-btn cx-btn-ghost',
      'aria-expanded': 'false',
      'aria-label': 'Toggle playback queue',
      dataset: { role: 'queue-toggle' },
      onclick: toggleQueue
    }, [icon(ICONS.list), queueCountEl]);

    var btnFs = h('button', {
      type: 'button',
      className: 'cx-btn cx-btn-ghost cx-btn-icon',
      'aria-label': S.fullscreen,
      title: S.fullscreen,
      onclick: toggleFullscreen
    }, [icon(ICONS.fullscreen)]);

    var statusPill = h('span', { className: 'cxp-status-pill cx-sr-only', role: 'status', 'aria-live': 'polite' });

    var controlsRow = h('div', { className: 'cxp-controls-row' }, [
      h('div', { className: 'cxp-group' }, [btnPrev, btnBack, btnPlay, btnFwd, btnNext]),
      h('div', { className: 'cxp-group' }, [btnMute, volSlider]),
      h('div', { className: 'cxp-group' }, [speedSelect, btnLoop, btnQueue, btnFs]),
      statusPill
    ]);

    var dockEl = h('div', { className: 'cxp-dock cx-hidden' }, [timelineRow, controlsRow]);

    // Queue Drawer
    var queueListEl = h('ul', { className: 'cxp-queue-list' });
    var queueDrawer = h('aside', { className: 'cxp-queue cx-hidden', 'aria-label': 'Playback queue' }, [
      h('div', { className: 'cxp-queue-head' }, [
        h('h3', { text: 'Playback Queue' }),
        h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': S.closeQueue, onclick: toggleQueue }, [icon(ICONS.close)])
      ]),
      queueListEl
    ]);

    var stageEl = h('div', { className: 'cxp-stage' }, [videoEl, audioEl, emptyView, audioStage, errorView, topBar]);
    var rootEl = h('div', {
      className: 'cxp-root',
      tabindex: '0',
      'aria-label': 'Convex Player',
      dataset: { mode: 'empty', controlsHidden: 'false' }
    }, [stageEl, dockEl, queueDrawer]);

    container.textContent = '';
    container.appendChild(rootEl);

    /* -------- Core Playback Helpers -------- */
    function bindMediaElement(el) {
      el.addEventListener('loadedmetadata', function () {
        if (el !== activeMedia) return;
        updateTimeline();
        emitState();
      });
      el.addEventListener('loadeddata', function () {
        if (el !== activeMedia) return;
        updateTimeline();
      });
      el.addEventListener('timeupdate', function () {
        if (el !== activeMedia || isScrubbing) return;
        updateTimeline();
      });
      el.addEventListener('progress', function () {
        if (el !== activeMedia) return;
        updateBuffered();
      });
      el.addEventListener('play', function () {
        if (el !== activeMedia) return;
        syncPlayButton(true);
        audioStage.dataset.playing = 'true';
        scheduleAutoHide();
        emitState();
      });
      el.addEventListener('pause', function () {
        if (el !== activeMedia) return;
        syncPlayButton(false);
        audioStage.dataset.playing = 'false';
        showControls(true);
        emitState();
      });
      el.addEventListener('ended', function () {
        if (el !== activeMedia) return;
        if (currentIndex + 1 < queue.length) {
          selectIndex(currentIndex + 1, { autoPlay: true });
        } else {
          showControls(true);
          syncPlayButton(false);
          audioStage.dataset.playing = 'false';
        }
        emitState();
      });
      el.addEventListener('error', function () {
        if (el !== activeMedia) return;
        var item = queue[currentIndex];
        var code = el.error ? el.error.code : 0;
        var msg = mediaErrorMessage(code, item ? item.title : 'file');
        showError(msg, code);
      });
    }

    bindMediaElement(videoEl);
    bindMediaElement(audioEl);

    function setMode(nextMode) {
      mode = nextMode;
      rootEl.dataset.mode = nextMode;
      emptyView.classList.toggle('cx-hidden', nextMode !== 'empty');
      videoEl.classList.toggle('cx-hidden', nextMode !== 'video');
      audioStage.classList.toggle('cx-hidden', nextMode !== 'audio');
      errorView.classList.toggle('cx-hidden', nextMode !== 'error');
      topBar.classList.toggle('cx-hidden', nextMode === 'empty' || nextMode === 'error');
      dockEl.classList.toggle('cx-hidden', nextMode === 'empty' || nextMode === 'error');
      if (nextMode !== 'video') showControls(true);
    }

    function showError(message, code) {
      lastError = message;
      errMsgEl.textContent = message;
      setMode('error');
      syncPlayButton(false);
      if (typeof opts.onError === 'function') {
        opts.onError({ code: code || 'PLAYBACK_ERROR', message: message, item: queue[currentIndex] || null });
      }
      if (typeof opts.onNotify === 'function') {
        opts.onNotify({ level: 'error', title: S.errorTitle, message: message, category: 'decoding' });
      }
      emitState();
    }

    function syncPlayButton(playing) {
      btnPlay.textContent = '';
      btnPlay.appendChild(icon(playing ? ICONS.pause : ICONS.play));
      btnPlay.setAttribute('aria-label', playing ? S.pause : S.play);
      btnPlay.title = playing ? S.pause : S.play;
    }

    function syncMuteButton() {
      var isMuted = opts.muted || opts.volume === 0;
      btnMute.textContent = '';
      btnMute.appendChild(icon(isMuted ? ICONS.volMute : ICONS.volHigh));
      btnMute.setAttribute('aria-label', isMuted ? S.unmute : S.mute);
      btnMute.title = isMuted ? S.unmute : S.mute;
      volSlider.value = String(opts.muted ? 0 : opts.volume);
    }

    function updateTimeline() {
      if (!activeMedia) return;
      var cur = Number.isFinite(activeMedia.currentTime) ? activeMedia.currentTime : 0;
      var dur = Number.isFinite(activeMedia.duration) ? activeMedia.duration : 0;
      timeCurEl.textContent = dom.formatTime(cur);
      timeEndEl.textContent = dom.formatTime(dur);
      var pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
      seekFillEl.style.width = pct + '%';
      seekInput.value = String(Math.round(pct * 10));
    }

    function updateBuffered() {
      if (!activeMedia || !activeMedia.buffered || activeMedia.buffered.length === 0) {
        seekBufferedEl.style.width = '0%';
        return;
      }
      var dur = activeMedia.duration;
      if (!Number.isFinite(dur) || dur <= 0) return;
      var end = activeMedia.buffered.end(activeMedia.buffered.length - 1);
      seekBufferedEl.style.width = Math.min(100, (end / dur) * 100) + '%';
    }

    function applyAudioProps(el) {
      el.volume = opts.volume;
      el.muted = opts.muted;
      el.playbackRate = opts.playbackRate;
      el.loop = opts.loop;
    }

    function stopActiveMedia() {
      [videoEl, audioEl].forEach(function (el) {
        el.pause();
        while (el.firstChild) el.removeChild(el.firstChild);
        el.removeAttribute('src');
        el.load();
      });
      activeMedia = null;
      audioStage.dataset.playing = 'false';
      syncPlayButton(false);
    }

    function selectIndex(idx, playOpts) {
      if (idx < 0 || idx >= queue.length) return;
      stopActiveMedia();
      currentIndex = idx;
      var item = queue[idx];
      lastError = null;
      renderQueue();
      updateQueueButtons();

      var kind = item.kind;
      topTitleEl.textContent = item.title;
      topBadgeEl.classList.remove('cx-hidden');
      topBadgeEl.textContent = item.isStatic ? S.staticBadge : (kind === 'audio' ? S.audioOnlyBadge : S.videoBadge);

      if (kind === 'unknown') {
        showError('Unrecognized media format for "' + item.title + '". Supported playback depends on your browser codecs (MP4, WebM, WAV, FLAC, MP3, Ogg).', 4);
        return;
      }

      activeMedia = kind === 'audio' ? audioEl : videoEl;
      applyAudioProps(activeMedia);
      activeMedia.src = item.src;

      if (item.subtitleSrc && kind === 'video') {
        var track = document.createElement('track');
        track.kind = 'subtitles';
        track.label = item.subtitleLabel || 'Subtitles';
        track.src = item.subtitleSrc;
        track.default = true;
        activeMedia.appendChild(track);
      }

      if (kind === 'audio') {
        audioTitleEl.textContent = item.title;
        audioSubEl.textContent = '';
        if (item.type) audioSubEl.appendChild(h('span', { text: item.type }));
        if (item.sizeText) audioSubEl.appendChild(h('span', { text: item.sizeText }));
        if (item.isStatic) audioSubEl.appendChild(h('span', { text: 'Static resource' }));
      }

      setMode(kind);
      updateTimeline();
      showControls(true);

      // No unexpected autoplay unless explicitly requested (e.g., advancing to next queue item).
      if (playOpts && playOpts.autoPlay) {
        activeMedia.play().catch(function () {});
      }
      emitState();
    }

    function clearQueueUrls() {
      for (var i = 0; i < queue.length; i++) {
        if (queue[i].isObjectUrl) revokeUrl(queue[i].src);
      }
    }

    function loadFiles(fileList, loadOpts) {
      if (!fileList || fileList.length === 0) return;
      var replace = Boolean(loadOpts && loadOpts.replaceQueue);
      if (replace) {
        stopActiveMedia();
        clearQueueUrls();
        queue = [];
        currentIndex = -1;
      }
      var startIdx = queue.length;
      for (var i = 0; i < fileList.length; i++) {
        var f = fileList[i];
        var url = registerUrl(URL.createObjectURL(f));
        queue.push({
          id: 'q_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 5),
          title: dom.sanitizeDisplayName(f.name),
          src: url,
          type: f.type || '',
          kind: detectKind(f),
          sizeText: dom.formatBytes(f.size),
          isObjectUrl: true,
          isStatic: false,
          rawFile: f
        });
      }
      renderQueue();
      updateQueueButtons();
      if (currentIndex === -1 || replace) {
        selectIndex(startIdx, { autoPlay: false });
      }
      if (typeof opts.onNotify === 'function') {
        opts.onNotify({
          level: 'info',
          title: 'Media loaded',
          message: 'Added ' + fileList.length + (fileList.length === 1 ? ' item' : ' items') + ' to playback queue.'
        });
      }
    }

    function loadSources(sourceList, loadOpts) {
      if (!Array.isArray(sourceList) || sourceList.length === 0) return;
      var replace = loadOpts ? Boolean(loadOpts.replaceQueue) : true;
      if (replace) {
        stopActiveMedia();
        clearQueueUrls();
        queue = [];
        currentIndex = -1;
      }
      var startIdx = queue.length;
      for (var i = 0; i < sourceList.length; i++) {
        var s = sourceList[i];
        if (!s || !s.src) continue;
        queue.push({
          id: 's_' + Date.now() + '_' + i,
          title: dom.sanitizeDisplayName(s.title || s.src),
          src: String(s.src),
          type: s.type || '',
          kind: detectKind(s),
          subtitleSrc: s.subtitleSrc || null,
          subtitleLabel: s.subtitleLabel || 'Subtitles',
          sizeText: '',
          isObjectUrl: false,
          isStatic: true
        });
      }
      renderQueue();
      updateQueueButtons();
      if (queue.length > 0 && (currentIndex === -1 || replace)) {
        selectIndex(startIdx, { autoPlay: false });
      }
    }

    function renderQueue() {
      queueListEl.textContent = '';
      queueCountEl.textContent = queue.length > 0 ? (S.queue + ' (' + queue.length + ')') : S.queue;
      if (queue.length === 0) {
        queueListEl.appendChild(h('li', { className: 'cx-empty-note', text: S.noQueueItems }));
        return;
      }
      for (var i = 0; i < queue.length; i++) {
        (function (index, item) {
          var btn = h('button', {
            type: 'button',
            className: 'cxp-queue-item',
            'aria-current': index === currentIndex ? 'true' : null,
            onclick: function () { selectIndex(index, { autoPlay: false }); }
          }, [
            h('span', { className: 'cxp-queue-name', text: item.title }),
            h('span', { className: 'cx-badge', text: item.kind === 'audio' ? 'AUD' : (item.kind === 'video' ? 'VID' : '?') })
          ]);
          queueListEl.appendChild(h('li', null, [btn]));
        })(i, queue[i]);
      }
    }

    function updateQueueButtons() {
      btnPrev.disabled = currentIndex <= 0;
      btnNext.disabled = currentIndex < 0 || currentIndex >= queue.length - 1;
    }

    /* -------- Auto-hide Controls (SCR-04) -------- */
    function isFocusInsideControls() {
      var active = document.activeElement;
      return Boolean(active && (dockEl.contains(active) || topBar.contains(active) || queueDrawer.contains(active)));
    }

    function showControls(reschedule) {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      controlsHidden = false;
      rootEl.dataset.controlsHidden = 'false';
      if (reschedule) scheduleAutoHide();
    }

    function scheduleAutoHide() {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      if (!opts.autoHideEnabled || mode !== 'video' || !activeMedia || activeMedia.paused) return;
      if (isScrubbing || queueOpen || isFocusInsideControls()) return;
      var delayMs = Math.max(1000, Number(opts.autoHideSeconds) * 1000);
      hideTimer = setTimeout(function () {
        if (destroyed || mode !== 'video' || !activeMedia || activeMedia.paused) return;
        if (isScrubbing || queueOpen || isFocusInsideControls()) return;
        controlsHidden = true;
        rootEl.dataset.controlsHidden = 'true';
        emitState();
      }, delayMs);
    }

    /* -------- Public Control Actions -------- */
    function togglePlay() {
      if (!activeMedia) return;
      if (activeMedia.paused) {
        activeMedia.play().catch(function (err) {
          showError('Could not start playback: ' + (err && err.message ? err.message : 'browser prevented playback.'), 0);
        });
      } else {
        activeMedia.pause();
      }
    }

    function skip(deltaSec) {
      if (!activeMedia || !Number.isFinite(activeMedia.duration)) return;
      activeMedia.currentTime = Math.min(activeMedia.duration, Math.max(0, activeMedia.currentTime + deltaSec));
      updateTimeline();
      showControls(true);
    }

    function prevItem() {
      if (currentIndex > 0) selectIndex(currentIndex - 1, { autoPlay: activeMedia && !activeMedia.paused });
    }

    function nextItem() {
      if (currentIndex >= 0 && currentIndex + 1 < queue.length) {
        selectIndex(currentIndex + 1, { autoPlay: activeMedia && !activeMedia.paused });
      }
    }

    function setVolume(val) {
      var clamped = Math.min(1, Math.max(0, Number(val)));
      opts.volume = Number.isFinite(clamped) ? clamped : 1;
      if (opts.volume > 0 && opts.muted) opts.muted = false;
      if (activeMedia) { activeMedia.volume = opts.volume; activeMedia.muted = opts.muted; }
      syncMuteButton();
      if (typeof opts.onPreferenceChange === 'function') {
        opts.onPreferenceChange({ volume: opts.volume, muted: opts.muted });
      }
    }

    function toggleMute() {
      opts.muted = !opts.muted;
      if (activeMedia) activeMedia.muted = opts.muted;
      syncMuteButton();
      if (typeof opts.onPreferenceChange === 'function') {
        opts.onPreferenceChange({ muted: opts.muted });
      }
    }

    function setPlaybackRate(rate) {
      opts.playbackRate = Number.isFinite(rate) ? rate : 1;
      if (activeMedia) activeMedia.playbackRate = opts.playbackRate;
      speedSelect.value = String(opts.playbackRate);
      if (typeof opts.onPreferenceChange === 'function') {
        opts.onPreferenceChange({ playbackRate: opts.playbackRate });
      }
    }

    function toggleLoop() {
      opts.loop = !opts.loop;
      if (activeMedia) activeMedia.loop = opts.loop;
      btnLoop.setAttribute('aria-pressed', String(opts.loop));
      btnLoop.classList.toggle('cx-btn-primary', opts.loop);
    }

    function toggleQueue() {
      queueOpen = !queueOpen;
      queueDrawer.classList.toggle('cx-hidden', !queueOpen);
      btnQueue.setAttribute('aria-expanded', String(queueOpen));
      if (queueOpen) showControls(false); else scheduleAutoHide();
    }

    function toggleFullscreen() {
      if (document.fullscreenElement === rootEl) {
        document.exitFullscreen().catch(function () {});
      } else if (rootEl.requestFullscreen) {
        rootEl.requestFullscreen().catch(function () {});
      }
    }

    function handleFullscreenChange() {
      var isFs = document.fullscreenElement === rootEl;
      rootEl.classList.toggle('cxp-fullscreen', isFs);
      btnFs.textContent = '';
      btnFs.appendChild(icon(isFs ? ICONS.exitFs : ICONS.fullscreen));
      btnFs.setAttribute('aria-label', isFs ? S.exitFullscreen : S.fullscreen);
      btnFs.title = isFs ? S.exitFullscreen : S.fullscreen;
    }

    function handleKeyDown(e) {
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      showControls(true);
      switch (e.key) {
        case ' ':
        case 'k':
        case 'K':
          if (activeMedia) { e.preventDefault(); togglePlay(); }
          break;
        case 'ArrowLeft':
          if (activeMedia) { e.preventDefault(); skip(-5); }
          break;
        case 'ArrowRight':
          if (activeMedia) { e.preventDefault(); skip(5); }
          break;
        case 'ArrowUp':
          e.preventDefault(); setVolume(opts.volume + 0.05);
          break;
        case 'ArrowDown':
          e.preventDefault(); setVolume(opts.volume - 0.05);
          break;
        case 'm':
        case 'M':
          e.preventDefault(); toggleMute();
          break;
        case 'f':
        case 'F':
          e.preventDefault(); toggleFullscreen();
          break;
        case 'Escape':
          if (queueOpen) { e.preventDefault(); toggleQueue(); }
          break;
      }
    }

    function emitState() {
      if (typeof opts.onStateChange !== 'function') return;
      opts.onStateChange(getState());
    }

    function getState() {
      return {
        mode: mode,
        controlsHidden: controlsHidden,
        queueLength: queue.length,
        currentIndex: currentIndex,
        currentTitle: currentIndex >= 0 ? queue[currentIndex].title : null,
        playing: Boolean(activeMedia && !activeMedia.paused),
        currentTime: activeMedia ? activeMedia.currentTime : 0,
        duration: activeMedia && Number.isFinite(activeMedia.duration) ? activeMedia.duration : 0,
        volume: opts.volume,
        muted: opts.muted,
        playbackRate: opts.playbackRate,
        loop: opts.loop,
        lastError: lastError
      };
    }

    /* -------- Bind UI Events -------- */
    seekInput.addEventListener('pointerdown', function () { isScrubbing = true; showControls(false); });
    seekInput.addEventListener('input', function () {
      if (!activeMedia || !Number.isFinite(activeMedia.duration)) return;
      var frac = parseFloat(seekInput.value) / 1000;
      seekFillEl.style.width = (frac * 100) + '%';
      timeCurEl.textContent = dom.formatTime(frac * activeMedia.duration);
    });
    seekInput.addEventListener('change', function () {
      isScrubbing = false;
      if (!activeMedia || !Number.isFinite(activeMedia.duration)) return;
      activeMedia.currentTime = (parseFloat(seekInput.value) / 1000) * activeMedia.duration;
      scheduleAutoHide();
    });
    seekInput.addEventListener('pointerup', function () { isScrubbing = false; scheduleAutoHide(); });

    volSlider.addEventListener('input', function (e) { setVolume(parseFloat(e.target.value)); });

    videoEl.addEventListener('click', function () { togglePlay(); showControls(true); });
    rootEl.addEventListener('pointermove', function () { showControls(true); });
    rootEl.addEventListener('focusin', function () { showControls(true); });
    rootEl.addEventListener('focusout', function () { setTimeout(scheduleAutoHide, 20); });
    rootEl.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    if (opts.allowLocalOpen) {
      stageEl.addEventListener('dragover', function (e) { e.preventDefault(); stageEl.classList.add('cxp-dragover'); });
      stageEl.addEventListener('dragleave', function () { stageEl.classList.remove('cxp-dragover'); });
      stageEl.addEventListener('drop', function (e) {
        e.preventDefault();
        stageEl.classList.remove('cxp-dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          loadFiles(e.dataTransfer.files, { replaceQueue: queue.length === 0 });
        }
      });
    }

    if (opts.session && opts.session.setPauseHook) {
      opts.session.setPauseHook(function () {
        if (activeMedia && !activeMedia.paused) activeMedia.pause();
      });
    }

    syncMuteButton();
    renderQueue();
    updateQueueButtons();

    if (Array.isArray(opts.sources) && opts.sources.length > 0) {
      loadSources(opts.sources, { replaceQueue: true });
    }

    return {
      loadFiles: loadFiles,
      loadSources: loadSources,
      play: function () { return activeMedia ? activeMedia.play() : Promise.resolve(); },
      pause: function () { if (activeMedia) activeMedia.pause(); },
      togglePlay: togglePlay,
      seek: function (sec) {
        if (activeMedia && Number.isFinite(activeMedia.duration)) {
          activeMedia.currentTime = Math.min(activeMedia.duration, Math.max(0, Number(sec)));
          updateTimeline();
        }
      },
      setVolume: setVolume,
      setMuted: function (m) { opts.muted = Boolean(m); if (activeMedia) activeMedia.muted = opts.muted; syncMuteButton(); },
      setPlaybackRate: setPlaybackRate,
      updateOptions: function (partial) {
        Object.assign(opts, partial || {});
        if (!opts.autoHideEnabled) showControls(false); else scheduleAutoHide();
      },
      getState: getState,
      getCurrentFile: function () {
        if (currentIndex >= 0 && queue[currentIndex] && queue[currentIndex].rawFile) {
          return queue[currentIndex].rawFile;
        }
        return null;
      },
      destroy: function () {
        destroyed = true;
        if (hideTimer) clearTimeout(hideTimer);
        stopActiveMedia();
        clearQueueUrls();
        document.removeEventListener('fullscreenchange', handleFullscreenChange);
        container.textContent = '';
      }
    };
  }

  global.Convex.Player = { mount: mount };
})(window);
