/* Convex Shell — Application shell integrating Player, Media Library (P2), Settings (P2), and Shortcuts. */
'use strict';

(function (global) {
  var C = global.Convex;
  var dom = C.DOM;
  var h = dom.h;
  var S = C.Strings;

  var NAV_ICONS = {
    bell: [
      { d: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9' },
      { d: 'M13.73 21a2 2 0 0 1-3.46 0' }
    ],
    close: [
      { tag: 'line', x1: '18', y1: '6', x2: '6', y2: '18' },
      { tag: 'line', x1: '6', y1: '6', x2: '18', y2: '18' }
    ]
  };

  async function boot() {
    var root = document.getElementById('convex-app');
    if (!root) return;

    var prefs = await C.Storage.loadPreferences();
    C.Shortcuts.loadState(prefs.shortcutProfile, prefs.customShortcuts);
    await C.LibraryStore.load();

    var playerSession = C.Sessions.create('player', 'playback');
    var activeView = 'player';
    var drawerOpen = false;
    var playerApi = null;
    var libraryApi = null;
    var studioApi = null;
    var settingsApi = null;

    document.body.classList.toggle('cx-compact', Boolean(prefs.compactMode));

    /* ---- Header & Navigation ---- */
    var navPlayer = h('button', { type: 'button', className: 'cx-nav-btn', 'aria-current': 'page', text: S.nav.player, onclick: function () { switchView('player'); } });
    var navLibrary = h('button', { type: 'button', className: 'cx-nav-btn', text: S.nav.library, onclick: function () { switchView('library'); } });
    var navStudio = h('button', { type: 'button', className: 'cx-nav-btn', text: S.nav.studio, onclick: function () { switchView('studio'); } });
    var navSettings = h('button', { type: 'button', className: 'cx-nav-btn', text: S.nav.settings, onclick: function () { switchView('settings'); } });

    var notifBadge = h('span', { className: 'cx-notif-count cx-hidden', text: '0' });
    var btnNotif = h('button', {
      type: 'button',
      className: 'cx-btn cx-btn-ghost',
      'aria-label': S.nav.notifications,
      'aria-expanded': 'false',
      onclick: toggleDrawer
    }, [dom.svgIcon(NAV_ICONS.bell), notifBadge]);

    var header = h('header', { className: 'cx-header' }, [
      h('a', { className: 'cx-brand', href: '#player', onclick: function (e) { e.preventDefault(); switchView('player'); } }, [
        h('img', { src: 'assets/icons/convex-mark.svg', alt: 'Convex logo' }),
        h('div', { className: 'cx-brand-text' }, [
          h('span', { className: 'cx-brand-name', text: S.appName }),
          h('span', { className: 'cx-brand-tag', text: S.tagline })
        ])
      ]),
      h('nav', { className: 'cx-nav', 'aria-label': 'Workspace navigation' }, [navPlayer, navLibrary, navStudio, navSettings]),
      h('div', { className: 'cx-header-actions' }, [btnNotif])
    ]);

    /* ---- Views ---- */
    var viewPlayer = h('section', { className: 'cx-view cx-view-player', 'aria-label': 'Convex Player' });
    var viewLibrary = h('section', { className: 'cx-view cx-hidden', style: 'overflow:hidden;', 'aria-label': 'Media Library' });
    var viewStudio = h('section', { className: 'cx-view cx-hidden', style: 'overflow:hidden;', 'aria-label': 'Convex Studio' });
    var viewSettings = h('section', { className: 'cx-view cx-hidden', style: 'overflow:hidden;', 'aria-label': 'Settings' });

    function renderStudioPlaceholder() {
      viewStudio.textContent = '';
      viewStudio.appendChild(h('div', { className: 'cx-panel-page' }, [
        h('div', null, [
          h('h1', { text: S.shell.studioPhaseTitle }),
          h('p', { className: 'cx-panel-lead', text: S.shell.studioPhaseDesc })
        ]),
        h('div', { className: 'cx-card' }, [
          h('h2', { text: 'Session Isolation Active' }),
          h('p', { text: 'Switching to Studio automatically pauses Convex Player so audio never bleeds across workspaces.' }),
          h('p', { className: 'cx-panel-lead', text: S.shell.studioDisabledNote })
        ])
      ]));
    }

    function exportDiagnosticsFile() {
      var payload = C.exportDiagnostics({
        capabilities: C.Capabilities.probeRuntime(),
        mediaRecorderMatrix: C.Capabilities.probeMediaRecorderMatrix(),
        sessions: C.Sessions.listStats(),
        libraryCount: C.LibraryStore.getSnapshot().records.length,
        preferences: C.Storage.getSnapshot()
      });
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'convex-diagnostics.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      C.Notifications.push({ level: 'success', title: 'Diagnostics exported', message: 'Saved convex-diagnostics.json locally.' });
    }

    /* ---- Notifications Drawer (SCR-16) ---- */
    var drawerBody = h('div', { className: 'cx-drawer-body' });
    var drawer = h('aside', { className: 'cx-drawer cx-hidden', 'aria-label': S.shell.notifTitle }, [
      h('div', { className: 'cx-drawer-head' }, [
        h('h2', { text: S.shell.notifTitle }),
        h('div', { className: 'cx-drawer-actions' }, [
          h('button', { type: 'button', className: 'cx-btn cx-btn-ghost', text: S.shell.notifClear, onclick: function () { C.Notifications.clear(); } }),
          h('button', { type: 'button', className: 'cx-btn cx-btn-ghost cx-btn-icon', 'aria-label': 'Close notifications', onclick: toggleDrawer }, [dom.svgIcon(NAV_ICONS.close)])
        ])
      ]),
      drawerBody,
      h('div', { style: 'padding: 12px; border-top: 1px solid var(--cx-border);' }, [
        h('button', { type: 'button', className: 'cx-btn', style: 'width: 100%;', text: S.shell.notifExport, onclick: exportDiagnosticsFile })
      ])
    ]);

    function renderNotifications(list) {
      drawerBody.textContent = '';
      if (list.length > 0) {
        notifBadge.textContent = String(list.length);
        notifBadge.classList.remove('cx-hidden');
      } else {
        notifBadge.classList.add('cx-hidden');
        drawerBody.appendChild(h('p', { className: 'cx-empty-note', text: S.shell.notifEmpty }));
        return;
      }
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        drawerBody.appendChild(h('div', { className: 'cx-notif-item', dataset: { level: n.level } }, [
          h('div', { className: 'cx-notif-top' }, [
            h('span', { className: 'cx-notif-title', text: n.title }),
            h('span', { className: 'cx-notif-time', text: n.at })
          ]),
          n.message ? h('div', { className: 'cx-notif-msg', text: n.message }) : null
        ]));
      }
    }

    function toggleDrawer() {
      drawerOpen = !drawerOpen;
      drawer.classList.toggle('cx-hidden', !drawerOpen);
      btnNotif.setAttribute('aria-expanded', String(drawerOpen));
    }

    function applyPrefs(updated) {
      document.body.classList.toggle('cx-compact', Boolean(updated.compactMode));
      navStudio.classList.toggle('cx-hidden', !updated.editingEnabled);
      if (!updated.editingEnabled && activeView === 'studio') {
        switchView('player');
      }
      if (playerApi) {
        playerApi.updateOptions({
          autoHideEnabled: updated.autoHideEnabled,
          autoHideSeconds: updated.autoHideSeconds
        });
        playerApi.setPlaybackRate(updated.playbackRate);
      }
    }

    function switchView(next) {
      if (next === 'studio' && !C.Storage.getSnapshot().editingEnabled) return;
      if (next === activeView) return;
      if (activeView === 'player' && next !== 'player') {
        C.Sessions.pauseOthers('studio-preview');
      } else if (activeView === 'studio' && next !== 'studio') {
        C.Sessions.pauseOthers('player');
      }
      activeView = next;
      viewPlayer.classList.toggle('cx-hidden', next !== 'player');
      viewLibrary.classList.toggle('cx-hidden', next !== 'library');
      viewStudio.classList.toggle('cx-hidden', next !== 'studio');
      viewSettings.classList.toggle('cx-hidden', next !== 'settings');

      navPlayer.setAttribute('aria-current', next === 'player' ? 'page' : 'false');
      navLibrary.setAttribute('aria-current', next === 'library' ? 'page' : 'false');
      navStudio.setAttribute('aria-current', next === 'studio' ? 'page' : 'false');
      navSettings.setAttribute('aria-current', next === 'settings' ? 'page' : 'false');

      C.Storage.savePreferences({ lastWorkspace: next });
      if (next === 'library' && libraryApi) libraryApi.refresh();
      if (next === 'studio') {
        handoffPlayerFileToEmptyStudio().then(function () {
          if (studioApi) studioApi.refresh();
        });
      }
      if (next === 'settings' && settingsApi) settingsApi.refresh();
    }

    async function handoffPlayerFileToEmptyStudio() {
      if (!playerApi || !C.ProjectManager || !C.LibraryStore) return;
      var file = playerApi.getCurrentFile ? playerApi.getCurrentFile() : null;
      if (!file) return;
      var proj = C.ProjectManager.getState().activeProject;
      if (!proj) return;
      var hasSources = Array.isArray(proj.sources) && proj.sources.length > 0;
      var hasClips = Array.isArray(proj.tracks) && proj.tracks.some(function (t) { return t.clips && t.clips.length > 0; });
      if (hasSources || hasClips) return;

      await C.LibraryStore.ingestFiles([file]);
      var snap = C.LibraryStore.getSnapshot();
      var match = snap.records.find(function (r) {
        return r.name === C.DOM.sanitizeDisplayName(file.name) && snap.activeFileIds.has(r.id);
      });
      if (match) {
        await C.ProjectManager.addMediaFromLibrary(match);
      }
    }

    /* ---- Assemble Shell ---- */
    var workspace = h('main', { className: 'cx-workspace' }, [viewPlayer, viewLibrary, viewStudio, viewSettings]);
    var shell = h('div', { className: 'cx-shell' }, [header, workspace, drawer]);
    root.textContent = '';
    root.appendChild(shell);

    C.Notifications.onChange(renderNotifications);
    renderNotifications(C.Notifications.list());

    /* ---- Mount Convex Player ---- */
    playerApi = C.Player.mount(viewPlayer, {
      autoHideEnabled: prefs.autoHideEnabled,
      autoHideSeconds: prefs.autoHideSeconds,
      volume: prefs.volume,
      muted: prefs.muted,
      playbackRate: prefs.playbackRate,
      allowLocalOpen: true,
      session: playerSession,
      onNotify: function (n) { C.Notifications.push(n); },
      onPreferenceChange: function (partial) { C.Storage.savePreferences(partial); }
    });

    /* ---- Mount Media Library (P2) ---- */
    libraryApi = C.LibraryView.mount(viewLibrary, {
      onPlayFile: function (file) {
        playerApi.loadFiles([file], { replaceQueue: true });
        switchView('player');
      }
    });

    /* ---- Initialize & Mount Studio Foundation (P3) ---- */
    await C.ProjectManager.init();
    studioApi = C.StudioView.mount(viewStudio);

    /* ---- Mount 9-Group Settings (P2) ---- */
    settingsApi = C.SettingsView.mount(viewSettings, {
      onPrefsChanged: applyPrefs,
      onExportDiagnostics: exportDiagnosticsFile
    });

    /* ---- Wire Universal Shortcuts ---- */
    C.Shortcuts.registerHandler('nav.player', function () { switchView('player'); });
    C.Shortcuts.registerHandler('nav.library', function () { switchView('library'); });
    C.Shortcuts.registerHandler('nav.studio', function () { switchView('studio'); });
    C.Shortcuts.registerHandler('nav.settings', function () { switchView('settings'); });
    C.Shortcuts.registerHandler('nav.notifications', function () { toggleDrawer(); });
    C.Shortcuts.registerHandler('playback.toggle', function () { if (activeView === 'player') playerApi.togglePlay(); });
    C.Shortcuts.registerHandler('edit.undo', function () { if (activeView === 'studio') C.ProjectManager.undo(); });
    C.Shortcuts.registerHandler('edit.redo', function () { if (activeView === 'studio') C.ProjectManager.redo(); });
    C.Shortcuts.attach();

    applyPrefs(prefs);
    if (prefs.restoreLastWorkspace && prefs.lastWorkspace && prefs.lastWorkspace !== 'player') {
      switchView(prefs.lastWorkspace);
    }

    C.logDiagnostic({
      level: 'info',
      category: 'internal',
      code: 'BOOT_OK',
      message: 'Convex P2 shell, Player, Media Library, Shortcuts, and Settings initialized.'
    });

    global.Convex.App = {
      switchView: switchView,
      player: playerApi,
      library: libraryApi,
      studio: studioApi,
      settings: settingsApi,
      toggleNotifications: toggleDrawer,
      getActiveView: function () { return activeView; }
    };
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
