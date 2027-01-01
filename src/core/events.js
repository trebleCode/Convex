/* Convex Core — Lightweight event bus, safe DOM helpers, and locale-independent time formatting. */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  function createEmitter() {
    var listeners = Object.create(null);
    return {
      on: function (event, fn) {
        if (typeof fn !== 'function') return function () {};
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(fn);
        return function () {
          var arr = listeners[event];
          if (!arr) return;
          var idx = arr.indexOf(fn);
          if (idx !== -1) arr.splice(idx, 1);
        };
      },
      emit: function (event, payload) {
        var arr = listeners[event];
        if (!arr) return;
        for (var i = 0; i < arr.length; i++) {
          try {
            arr[i](payload);
          } catch (err) {
            if (global.Convex && global.Convex.logDiagnostic) {
              global.Convex.logDiagnostic({
                level: 'error',
                category: 'internal',
                code: 'EVENT_LISTENER_ERROR',
                message: 'Listener failed for event: ' + event,
                safeDetail: err && err.message ? err.message : null
              });
            }
          }
        }
      }
    };
  }

  /**
   * Safe DOM element builder — never uses innerHTML.
   */
  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'className') {
          node.className = String(v);
        } else if (k === 'text') {
          node.textContent = String(v);
        } else if (k === 'dataset' && typeof v === 'object') {
          var dk = Object.keys(v);
          for (var j = 0; j < dk.length; j++) {
            node.dataset[dk[j]] = String(v[dk[j]]);
          }
        } else if (k.indexOf('on') === 0 && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (v === true) {
          node.setAttribute(k, '');
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (children) {
      appendChildren(node, children);
    }
    return node;
  }

  function appendChildren(parent, children) {
    var list = Array.isArray(children) ? children : [children];
    for (var i = 0; i < list.length; i++) {
      var child = list[i];
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === 'string' || typeof child === 'number') {
        parent.appendChild(document.createTextNode(String(child)));
      } else {
        parent.appendChild(child);
      }
    }
  }

  /**
   * Safe SVG icon factory using fixed local path strings (no untrusted input).
   */
  function svgIcon(pathDefs, viewBox) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', viewBox || '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < pathDefs.length; i++) {
      var def = pathDefs[i];
      var el = document.createElementNS(ns, def.tag || 'path');
      var keys = Object.keys(def);
      for (var j = 0; j < keys.length; j++) {
        if (keys[j] === 'tag') continue;
        el.setAttribute(keys[j], String(def[keys[j]]));
      }
      svg.appendChild(el);
    }
    return svg;
  }

  /**
   * Locale-independent time formatting (seconds -> M:SS or H:MM:SS).
   */
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    var total = Math.floor(seconds);
    var hrs = Math.floor(total / 3600);
    var mins = Math.floor((total % 3600) / 60);
    var secs = total % 60;
    var sStr = secs < 10 ? '0' + secs : String(secs);
    if (hrs > 0) {
      var mStr = mins < 10 ? '0' + mins : String(mins);
      return hrs + ':' + mStr + ':' + sStr;
    }
    return mins + ':' + sStr;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function sanitizeDisplayName(name) {
    var clean = String(name || 'Untitled media').replace(/[\u0000-\u001f\u007f]/g, '');
    return clean.length > 180 ? clean.slice(0, 177) + '...' : clean;
  }

  global.Convex.Events = createEmitter();
  global.Convex.createEmitter = createEmitter;
  global.Convex.DOM = {
    h: h,
    svgIcon: svgIcon,
    formatTime: formatTime,
    formatBytes: formatBytes,
    sanitizeDisplayName: sanitizeDisplayName
  };
})(window);
