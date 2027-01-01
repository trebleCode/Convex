/* Convex Core — Root namespace, error model (8 categories), and local diagnostics ring buffer. */
'use strict';

(function (global) {
  var existing = global.Convex || {};

  var ERROR_CATEGORIES = {
    validation: 'validation',
    permission: 'permission',
    storage: 'storage',
    decoding: 'decoding',
    processing: 'processing',
    export: 'export',
    resource: 'resource',
    internal: 'internal'
  };

  var MAX_LOG_ENTRIES = 200;
  var diagnosticLog = [];

  function recordDiagnostic(entry) {
    diagnosticLog.push({
      id: 'd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      at: new Date().toISOString(),
      level: entry.level || 'info',
      category: entry.category || ERROR_CATEGORIES.internal,
      code: entry.code || 'GENERAL',
      message: String(entry.message || ''),
      safeDetail: entry.safeDetail ? String(entry.safeDetail) : null
    });
    if (diagnosticLog.length > MAX_LOG_ENTRIES) {
      diagnosticLog.shift();
    }
  }

  /**
   * Builds a user-safe structured error object. Never exposes stack traces to UI.
   */
  function createError(opts) {
    var category = ERROR_CATEGORIES[opts.category] || ERROR_CATEGORIES.internal;
    var err = {
      category: category,
      code: opts.code || 'UNKNOWN',
      title: String(opts.title || 'Action could not be completed'),
      message: String(opts.message || 'Please check the file or setting and try again.'),
      safeNote: String(opts.safeNote || 'Your original media files remain untouched.'),
      nextAction: opts.nextAction ? String(opts.nextAction) : null,
      at: new Date().toISOString()
    };
    recordDiagnostic({
      level: 'error',
      category: err.category,
      code: err.code,
      message: err.title + ' — ' + err.message,
      safeDetail: opts.internalCode || null
    });
    return err;
  }

  function exportDiagnosticsPayload(extra) {
    return {
      product: 'Convex',
      version: existing.VERSION || '0.1.0-p1',
      exportedAt: new Date().toISOString(),
      note: 'Local diagnostic export generated only on user request. No data was transmitted over a network.',
      environment: {
        protocol: global.location ? global.location.protocol : 'unknown',
        isSecureContext: Boolean(global.isSecureContext),
        crossOriginIsolated: Boolean(global.crossOriginIsolated),
        userAgent: global.navigator ? global.navigator.userAgent : 'unknown'
      },
      extra: extra || null,
      entries: diagnosticLog.slice()
    };
  }

  existing.VERSION = '0.1.0';
  existing.ERROR_CATEGORIES = ERROR_CATEGORIES;
  existing.createError = createError;
  existing.logDiagnostic = recordDiagnostic;
  existing.getDiagnostics = function () { return diagnosticLog.slice(); };
  existing.exportDiagnostics = exportDiagnosticsPayload;

  global.Convex = existing;
})(window);
