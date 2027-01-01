/* Convex Optional Local First-Party WASM Engine (ARCH-011, ARCH-032, DEC-018, DEC-023).
 * - OFF by default; strictly opt-in via Settings -> Performance & Processing.
 * - Zero network fetch: uses embedded original Convex Uint8Array WASM bytecode.
 * - Cleanly drains/cancels and unloads when disabled.
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  // Original hand-assembled 47-byte Convex WASM module exporting `scale_f32(f32, f32) -> f32`
  // Type: (f32, f32) -> f32 [0x60, 0x02, 0x7d, 0x7d, 0x01, 0x7d]
  // Export: "scale_f32" (9 bytes)
  // Code: local.get 0 (0x20 0x00), local.get 1 (0x20 0x01), f32.mul (0x94), end (0x0b)
  var CONVEX_DSP_WASM_BYTES = new Uint8Array([
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    0x01, 0x07, 0x01, 0x60, 0x02, 0x7d, 0x7d, 0x01, 0x7d,
    0x03, 0x02, 0x01, 0x00,
    0x07, 0x0d, 0x01, 0x09, 0x73, 0x63, 0x61, 0x6c, 0x65, 0x5f, 0x66, 0x33, 0x32, 0x00, 0x00,
    0x0a, 0x09, 0x01, 0x07, 0x00, 0x20, 0x00, 0x20, 0x01, 0x94, 0x0b
  ]);

  var instance = null;
  var activeCancelFn = null;

  function isEnabled() {
    return Boolean(global.Convex.Storage && global.Convex.Storage.getSnapshot().wasmEnabled);
  }

  async function ensureLoaded() {
    if (!isEnabled()) {
      throw new Error('Optional local WASM is disabled in Settings.');
    }
    if (instance) return instance;
    if (typeof WebAssembly === 'undefined') {
      throw new Error('WebAssembly is unavailable in this browser.');
    }
    var res = await WebAssembly.instantiate(CONVEX_DSP_WASM_BYTES);
    instance = res.instance;
    return instance;
  }

  async function applyLoudnessGain(float32Samples, gainLinear, onCancelRegister) {
    var inst = await ensureLoaded();
    var fn = inst.exports.scale_f32;
    var out = new Float32Array(float32Samples.length);
    var cancelled = false;
    activeCancelFn = function () { cancelled = true; };
    if (typeof onCancelRegister === 'function') onCancelRegister(activeCancelFn);

    var chunkSize = 16384;
    for (var i = 0; i < float32Samples.length; i += chunkSize) {
      if (cancelled || !isEnabled()) {
        throw new Error('WASM processing cancelled.');
      }
      var end = Math.min(float32Samples.length, i + chunkSize);
      for (var j = i; j < end; j++) {
        out[j] = fn(float32Samples[j], gainLinear);
      }
      await new Promise(function (r) { setTimeout(r, 0); });
    }
    activeCancelFn = null;
    return out;
  }

  function unload() {
    if (activeCancelFn) {
      try { activeCancelFn(); } catch (_) {}
      activeCancelFn = null;
    }
    instance = null;
  }

  global.Convex.WasmEngine = {
    isEnabled: isEnabled,
    isLoaded: function () { return Boolean(instance); },
    ensureLoaded: ensureLoaded,
    applyLoudnessGain: applyLoudnessGain,
    unload: unload
  };
})(window);
