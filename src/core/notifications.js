/* Convex Core — Notifications, Progress & Error Center (SCR-16). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var items = [];
  var emitter = global.Convex.createEmitter ? global.Convex.createEmitter() : null;
  var toastRoot = null;
  var liveRegion = null;

  function ensureRoots() {
    if (!toastRoot) {
      toastRoot = document.createElement('div');
      toastRoot.className = 'cx-toasts';
      toastRoot.setAttribute('aria-live', 'polite');
      toastRoot.setAttribute('aria-relevant', 'additions');
      document.body.appendChild(toastRoot);
    }
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.className = 'cx-sr-only';
      liveRegion.setAttribute('aria-live', 'assertive');
      document.body.appendChild(liveRegion);
    }
  }

  function push(opts) {
    var entry = {
      id: 'n_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      level: opts.level || 'info', // info | success | warning | error
      title: String(opts.title || 'Notice'),
      message: String(opts.message || ''),
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
    items.unshift(entry);
    if (items.length > 100) items.pop();

    if (global.Convex.logDiagnostic) {
      global.Convex.logDiagnostic({
        level: entry.level,
        category: opts.category || 'internal',
        code: opts.code || 'NOTIFY',
        message: entry.title + (entry.message ? ': ' + entry.message : '')
      });
    }

    if (emitter) emitter.emit('change', items.slice());
    if (opts.toast !== false) showToast(entry);
    return entry;
  }

  function showToast(entry) {
    if (!document.body) return;
    ensureRoots();
    var toast = document.createElement('div');
    toast.className = 'cx-toast';
    toast.dataset.level = entry.level;
    toast.setAttribute('role', entry.level === 'error' ? 'alert' : 'status');

    var strong = document.createElement('strong');
    strong.textContent = entry.title;
    toast.appendChild(strong);
    if (entry.message) {
      var span = document.createElement('span');
      span.textContent = entry.message;
      toast.appendChild(span);
    }
    toastRoot.appendChild(toast);

    if (entry.level === 'error') {
      liveRegion.textContent = entry.title + '. ' + entry.message;
    }

    var ttl = entry.level === 'error' ? 7000 : 4000;
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, ttl);
  }

  function clear() {
    items = [];
    if (emitter) emitter.emit('change', []);
  }

  global.Convex.Notifications = {
    push: push,
    clear: clear,
    list: function () { return items.slice(); },
    onChange: function (fn) { return emitter ? emitter.on('change', fn) : function () {}; }
  };
})(window);
