/* Convex Core — Session Manager enforcing strict resource ownership & isolation (ARCH-008, ARCH-017). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var sessions = Object.create(null);

  function createSession(id, kind) {
    if (sessions[id]) {
      return sessions[id];
    }
    var ownedUrls = new Set();
    var cleanupFns = [];
    var pauseHook = null;

    var session = {
      id: id,
      kind: kind || 'generic',
      registerUrl: function (url) {
        if (url && typeof url === 'string' && url.indexOf('blob:') === 0) {
          ownedUrls.add(url);
        }
        return url;
      },
      revokeUrl: function (url) {
        if (ownedUrls.has(url)) {
          try { URL.revokeObjectURL(url); } catch (_) {}
          ownedUrls.delete(url);
        }
      },
      revokeAllUrls: function () {
        ownedUrls.forEach(function (url) {
          try { URL.revokeObjectURL(url); } catch (_) {}
        });
        ownedUrls.clear();
      },
      onCleanup: function (fn) {
        if (typeof fn === 'function') cleanupFns.push(fn);
      },
      setPauseHook: function (fn) {
        pauseHook = typeof fn === 'function' ? fn : null;
      },
      pause: function () {
        if (pauseHook) pauseHook();
      },
      teardown: function () {
        if (pauseHook) pauseHook();
        for (var i = 0; i < cleanupFns.length; i++) {
          try { cleanupFns[i](); } catch (_) {}
        }
        cleanupFns = [];
        session.revokeAllUrls();
        delete sessions[id];
      },
      getStats: function () {
        return { id: id, kind: session.kind, ownedUrlCount: ownedUrls.size };
      }
    };

    sessions[id] = session;
    return session;
  }

  function pauseOtherSessions(activeId) {
    var keys = Object.keys(sessions);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] !== activeId) {
        sessions[keys[i]].pause();
      }
    }
  }

  global.Convex.Sessions = {
    create: createSession,
    get: function (id) { return sessions[id] || null; },
    pauseOthers: pauseOtherSessions,
    listStats: function () {
      return Object.keys(sessions).map(function (k) { return sessions[k].getStats(); });
    }
  };
})(window);
