/* Convex Export Setup & Preflight Workspace (SCR-11) + Custom Presets (SCR-14). */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  function openExportModal(hostEl, hooks) {
    var C = global.Convex;
    var dom = C.DOM;
    var h = dom.h;
    var EM = C.ExportManager;
    var PM = C.ProjectManager;
    var proj = PM.getState().activeProject;

    var customPresets = [];
    var selectedPresetId = EM.BUILTIN_PRESETS[0].id;
    var activeJob = null;
    var lastResult = null;
    var progressPct = 0;
    var progressMsg = 'Ready';
    var paused = false;

    function loadPresets() {
      return C.Storage.getAll(C.Storage.STORES.presets).then(function (list) {
        customPresets = Array.isArray(list) ? list : [];
        render();
      });
    }

    function allPresets() {
      return EM.BUILTIN_PRESETS.concat(customPresets);
    }

    function getSelectedPreset() {
      return allPresets().find(function (p) { return p.id === selectedPresetId; }) || EM.BUILTIN_PRESETS[0];
    }

    function close() {
      if (activeJob) activeJob.cancel();
      hostEl.textContent = '';
    }

    function render() {
      hostEl.textContent = '';
      var preset = getSelectedPreset();
      var preflight = EM.runPreflight(proj, preset);

      var presetSel = h('select', {
        className: 'cx-select',
        'aria-label': 'Export preset',
        disabled: Boolean(activeJob),
        onchange: function (e) { selectedPresetId = e.target.value; lastResult = null; render(); }
      }, allPresets().map(function (p) {
        var o = h('option', { value: p.id, text: (p.builtin ? '' : '[Custom] ') + p.name });
        if (p.id === preset.id) o.selected = true;
        return o;
      }));

      var preflightList = h('div', { style: 'display:flex; flex-direction:column; gap:6px;' }, preflight.checks.map(function (chk) {
        var cls = chk.status === 'ok' ? 'cx-badge cx-badge-success' : (chk.status === 'warn' ? 'cx-badge cx-badge-caution' : 'cx-badge cx-badge-danger');
        return h('div', { className: 'cxl-reason-box', dataset: { status: chk.status === 'blocked' ? 'unsupported' : (chk.status === 'warn' ? 'limited' : 'playable') } }, [
          h('div', { style: 'display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;' }, [
            h('strong', { text: chk.label }),
            h('span', { className: cls, text: chk.status.toUpperCase() })
          ]),
          h('span', { text: chk.detail })
        ]);
      }));

      var progressBox = (activeJob || lastResult || progressPct > 0) ? h('div', { className: 'cx-card', style: 'padding:12px;' }, [
        h('div', { style: 'display:flex; justify-content:space-between; font-size:12px;' }, [
          h('span', { text: progressMsg }),
          h('span', { style: 'font-family:var(--cx-font-mono);', text: progressPct + '%' })
        ]),
        h('div', { className: 'cxs-quota-bar' }, [
          h('div', { className: 'cxs-quota-fill', style: 'width:' + progressPct + '%' })
        ])
      ]) : null;

      var resultBar = lastResult ? h('div', { className: 'cxd-bar-group' }, [
        h('button', {
          type: 'button', className: 'cx-btn cx-btn-primary',
          text: 'Download .' + lastResult.ext + ' (' + dom.formatBytes(lastResult.sizeBytes) + ')',
          onclick: function () {
            var url = URL.createObjectURL(lastResult.blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = (proj ? proj.name.replace(/[^a-zA-Z0-9._-]/g, '_') : 'convex_export') + '.' + lastResult.ext;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          }
        }),
        hooks && hooks.onOpenInPlayer ? h('button', {
          type: 'button', className: 'cx-btn', text: 'Play in Convex Player',
          onclick: function () {
            var file = new File([lastResult.blob], 'export.' + lastResult.ext, { type: lastResult.blob.type });
            close();
            hooks.onOpenInPlayer(file);
          }
        }) : null
      ]) : null;

      var footButtons = [];
      if (activeJob) {
        footButtons.push(h('button', {
          type: 'button', className: 'cx-btn', text: paused ? 'Resume' : 'Pause',
          onclick: function () {
            paused = !paused;
            if (paused) activeJob.pause(); else activeJob.resume();
            render();
          }
        }));
        footButtons.push(h('button', {
          type: 'button', className: 'cx-btn', text: 'Cancel Export',
          onclick: function () { activeJob.cancel(); }
        }));
      } else {
        footButtons.push(h('button', { type: 'button', className: 'cx-btn', text: 'Close', onclick: close }));
        footButtons.push(h('button', {
          type: 'button',
          className: 'cx-btn cx-btn-primary',
          disabled: !preflight.ok,
          text: 'Start Export',
          onclick: function () {
            lastResult = null;
            progressPct = 0;
            paused = false;
            activeJob = EM.startExport(proj, preset, {
              onProgress: function (pct, msg) {
                progressPct = pct;
                progressMsg = msg;
                render();
              }
            });
            render();
            activeJob.promise.then(function (res) {
              activeJob = null;
              lastResult = res;
              C.Notifications.push({ level: 'success', title: 'Export complete', message: 'Validated ' + preset.container.toUpperCase() + ' (' + dom.formatBytes(res.sizeBytes) + ').' });
              render();
            }).catch(function (err) {
              activeJob = null;
              progressMsg = err && err.message ? err.message : 'Export stopped.';
              C.Notifications.push({ level: 'warning', title: 'Export stopped', message: progressMsg, category: 'export' });
              render();
            });
          }
        }));
      }

      var modal = h('div', { className: 'cxd-modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Export Setup and Preflight' }, [
        h('div', { className: 'cxd-modal' }, [
          h('div', { className: 'cxd-modal-head' }, [
            h('h2', { text: 'Export & Preflight' }),
            h('button', { type: 'button', className: 'cx-btn cx-btn-ghost', text: 'Close', onclick: close })
          ]),
          h('div', { className: 'cxd-modal-body' }, [
            h('label', { className: 'cxd-field' }, [h('span', { text: 'Export Preset' }), presetSel]),
            h('div', { className: 'cxl-kv' }, [
              h('span', { text: 'Target' }),
              h('span', { text: preset.container.toUpperCase() + ' · ' + preset.codec + (preset.width ? ' · ' + preset.width + '×' + preset.height + ' @ ' + preset.fps + 'fps' : ' · ' + preset.sampleRate + ' Hz') })
            ]),
            h('div', { className: 'cxl-insp-section' }, [
              h('h3', { text: 'Preflight Validation' }),
              preflightList
            ]),
            progressBox,
            resultBar
          ]),
          h('div', { className: 'cxd-modal-foot' }, footButtons)
        ])
      ]);
      hostEl.appendChild(modal);
    }

    loadPresets();
  }

  global.Convex.ExportView = { openExportModal: openExportModal };
})(window);
