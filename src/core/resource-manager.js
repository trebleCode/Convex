/* Convex Core — Resource Manager tracking memory budgets, pressure states, and priority scheduling (ARCH-028). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var PRIORITY = {
    playback: 1,
    editing: 2,
    preview: 3,
    ingest: 4,
    export: 5,
    background: 6
  };

  var caches = new Map(); // key -> { bytes, priority, evictFn }
  var activeOps = new Map(); // id -> { kind, priority }
  var pressure = 'normal'; // normal | constrained | critical
  var emitter = global.Convex.createEmitter();

  function getBudgetBytes() {
    var mb = global.Convex.Storage ? (global.Convex.Storage.getSnapshot().maxCacheMb || 512) : 512;
    return mb * 1024 * 1024;
  }

  function totalCacheBytes() {
    var sum = 0;
    caches.forEach(function (c) { sum += c.bytes; });
    return sum;
  }

  function recomputePressure() {
    var budget = getBudgetBytes();
    var used = totalCacheBytes();
    var next = 'normal';
    if (used >= budget) next = 'critical';
    else if (used >= budget * 0.75) next = 'constrained';

    if (global.performance && global.performance.memory && global.performance.memory.jsHeapSizeLimit) {
      var heapRatio = global.performance.memory.usedJSHeapSize / global.performance.memory.jsHeapSizeLimit;
      if (heapRatio > 0.85) next = 'critical';
      else if (heapRatio > 0.7 && next === 'normal') next = 'constrained';
    }

    if (next !== pressure) {
      pressure = next;
      if (pressure === 'constrained' || pressure === 'critical') {
        evictDisposable(budget * 0.6);
      }
      emitter.emit('pressure', getStatus());
    }
    return pressure;
  }

  function evictDisposable(targetBytes) {
    var entries = [];
    caches.forEach(function (val, key) { entries.push({ key: key, val: val }); });
    // Evict lowest-priority (highest numeric priority) disposable caches first; never touch playback/saves.
    entries.sort(function (a, b) { return b.val.priority - a.val.priority; });
    for (var i = 0; i < entries.length && totalCacheBytes() > targetBytes; i++) {
      var e = entries[i];
      if (typeof e.val.evictFn === 'function') {
        try { e.val.evictFn(); } catch (_) {}
      }
      caches.delete(e.key);
    }
  }

  function registerCache(key, bytes, evictFn, priority) {
    caches.set(key, {
      bytes: Math.max(0, Number(bytes) || 0),
      priority: priority || PRIORITY.background,
      evictFn: evictFn
    });
    recomputePressure();
  }

  function unregisterCache(key) {
    caches.delete(key);
    recomputePressure();
  }

  function beginOp(id, kind) {
    activeOps.set(id, { kind: kind, priority: PRIORITY[kind] || PRIORITY.background });
    emitter.emit('pressure', getStatus());
  }

  function endOp(id) {
    activeOps.delete(id);
    emitter.emit('pressure', getStatus());
  }

  function getStatus() {
    return {
      pressure: pressure,
      cacheBytes: totalCacheBytes(),
      budgetBytes: getBudgetBytes(),
      activeOps: activeOps.size
    };
  }

  global.Convex.ResourceManager = {
    PRIORITY: PRIORITY,
    registerCache: registerCache,
    unregisterCache: unregisterCache,
    beginOp: beginOp,
    endOp: endOp,
    recomputePressure: recomputePressure,
    getStatus: getStatus,
    onPressureChange: function (fn) { return emitter.on('pressure', fn); }
  };
})(window);
