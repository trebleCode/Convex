/* Convex Core — Universal Shortcut Registry (ARCH-036).
 * Profiles: Default, Audio Editing, Video Editing, Custom.
 * Core accessibility keys (Tab, Shift+Tab, Escape, Enter/Space on controls) cannot be overridden.
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var ACTIONS = [
    { id: 'nav.player', label: 'Go to Convex Player', scope: 'global' },
    { id: 'nav.library', label: 'Go to Media Library', scope: 'global' },
    { id: 'nav.studio', label: 'Go to Convex Studio', scope: 'global' },
    { id: 'nav.settings', label: 'Open Settings', scope: 'global' },
    { id: 'nav.notifications', label: 'Toggle Notifications', scope: 'global' },
    { id: 'playback.toggle', label: 'Play / Pause', scope: 'player' },
    { id: 'edit.undo', label: 'Undo', scope: 'studio' },
    { id: 'edit.redo', label: 'Redo', scope: 'studio' }
  ];

  var PROTECTED_COMBOS = new Set(['Tab', 'Shift+Tab', 'Escape', 'Enter', 'Space']);

  var PROFILES = {
    default: {
      label: 'Default',
      bindings: {
        'nav.player': 'Ctrl+1',
        'nav.library': 'Ctrl+2',
        'nav.studio': 'Ctrl+3',
        'nav.settings': 'Ctrl+,',
        'nav.notifications': 'Ctrl+Shift+N',
        'playback.toggle': 'K',
        'edit.undo': 'Ctrl+Z',
        'edit.redo': 'Ctrl+Y'
      }
    },
    audio: {
      label: 'Audio Editing',
      bindings: {
        'nav.player': 'Ctrl+1',
        'nav.library': 'Ctrl+2',
        'nav.studio': 'Ctrl+3',
        'nav.settings': 'Ctrl+,',
        'nav.notifications': 'Ctrl+Shift+N',
        'playback.toggle': 'K',
        'edit.undo': 'Ctrl+Z',
        'edit.redo': 'Ctrl+Y'
      }
    },
    video: {
      label: 'Video Editing',
      bindings: {
        'nav.player': 'Ctrl+1',
        'nav.library': 'Ctrl+2',
        'nav.studio': 'Ctrl+3',
        'nav.settings': 'Ctrl+,',
        'nav.notifications': 'Ctrl+Shift+N',
        'playback.toggle': 'K',
        'edit.undo': 'Ctrl+Z',
        'edit.redo': 'Ctrl+Y'
      }
    },
    custom: {
      label: 'Custom',
      bindings: {
        'nav.player': 'Ctrl+1',
        'nav.library': 'Ctrl+2',
        'nav.studio': 'Ctrl+3',
        'nav.settings': 'Ctrl+,',
        'nav.notifications': 'Ctrl+Shift+N',
        'playback.toggle': 'K',
        'edit.undo': 'Ctrl+Z',
        'edit.redo': 'Ctrl+Y'
      }
    }
  };

  var activeProfile = 'default';
  var customOverrides = {};
  var handlers = Object.create(null);

  function normalizeEventCombo(e) {
    var parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    var key = e.key;
    if (key === 'Control' || key === 'Meta' || key === 'Alt' || key === 'Shift') return null;
    if (key === ' ') key = 'Space';
    else if (key.length === 1) key = key.toUpperCase();
    parts.push(key);
    return parts.join('+');
  }

  function normalizeComboString(combo) {
    var s = String(combo || '').trim();
    if (!s) return '';
    return s.split('+').map(function (p) {
      var t = p.trim();
      if (/^(ctrl|control|cmd|meta)$/i.test(t)) return 'Ctrl';
      if (/^alt$/i.test(t)) return 'Alt';
      if (/^shift$/i.test(t)) return 'Shift';
      if (/^space$/i.test(t)) return 'Space';
      return t.length === 1 ? t.toUpperCase() : t;
    }).join('+');
  }

  function getEffectiveBindings() {
    var base = Object.assign({}, (PROFILES[activeProfile] || PROFILES.default).bindings);
    if (activeProfile === 'custom') {
      Object.keys(customOverrides).forEach(function (id) {
        if (customOverrides[id]) base[id] = customOverrides[id];
      });
    }
    return base;
  }

  function setCustomBinding(actionId, rawCombo) {
    var combo = normalizeComboString(rawCombo);
    if (!combo) return { ok: false, error: 'Enter a valid key combination (e.g., Ctrl+1 or K).' };
    if (PROTECTED_COMBOS.has(combo)) {
      return { ok: false, error: '"' + combo + '" is reserved for core keyboard accessibility and cannot be reassigned.' };
    }
    var bindings = getEffectiveBindings();
    var conflictAction = null;
    Object.keys(bindings).forEach(function (id) {
      if (id !== actionId && bindings[id] === combo) {
        conflictAction = id;
      }
    });
    if (conflictAction) {
      var found = ACTIONS.find(function (a) { return a.id === conflictAction; });
      return { ok: false, error: '"' + combo + '" is already assigned to "' + (found ? found.label : conflictAction) + '".' };
    }
    activeProfile = 'custom';
    customOverrides[actionId] = combo;
    return { ok: true, combo: combo, profile: activeProfile, customOverrides: Object.assign({}, customOverrides) };
  }

  function setProfile(profileId) {
    if (PROFILES[profileId]) activeProfile = profileId;
    return activeProfile;
  }

  function loadState(profileId, overrides) {
    if (profileId && PROFILES[profileId]) activeProfile = profileId;
    if (overrides && typeof overrides === 'object') {
      customOverrides = Object.assign({}, overrides);
    }
  }

  function registerHandler(actionId, fn) {
    handlers[actionId] = fn;
  }

  function handleGlobalKeyDown(e) {
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    var isEditingText = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
    if (isEditingText && !e.ctrlKey && !e.metaKey) return;

    var combo = normalizeEventCombo(e);
    if (!combo) return;
    var bindings = getEffectiveBindings();
    var actionIds = Object.keys(bindings);
    for (var i = 0; i < actionIds.length; i++) {
      var id = actionIds[i];
      if (bindings[id] === combo) {
        if (isEditingText && id === 'playback.toggle') return;
        var fn = handlers[id];
        if (typeof fn === 'function') {
          e.preventDefault();
          fn(e);
        }
        return;
      }
    }
  }

  global.Convex.Shortcuts = {
    ACTIONS: ACTIONS,
    PROFILES: PROFILES,
    getEffectiveBindings: getEffectiveBindings,
    getProfile: function () { return activeProfile; },
    getCustomOverrides: function () { return Object.assign({}, customOverrides); },
    setProfile: setProfile,
    setCustomBinding: setCustomBinding,
    loadState: loadState,
    registerHandler: registerHandler,
    attach: function () { document.addEventListener('keydown', handleGlobalKeyDown); }
  };
})(window);
