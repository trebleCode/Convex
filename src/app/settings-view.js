/* Convex Settings View — All 9 UX §6 categories including SCR-12 & SCR-13. */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var GROUPS = [
    { id: 'general', label: 'General' },
    { id: 'interface', label: 'Interface & Workspace' },
    { id: 'playback', label: 'Playback' },
    { id: 'performance', label: 'Performance & Processing' },
    { id: 'export', label: 'Export' },
    { id: 'shortcuts', label: 'Shortcuts' },
    { id: 'accessibility', label: 'Accessibility' },
    { id: 'storage', label: 'Storage / Recovery' },
    { id: 'about', label: 'About / Diagnostics' }
  ];

  function statusBadgeClass(status) {
    if (status === 'available' || status === true) return 'cx-badge cx-badge-success';
    if (status === 'available with limitations' || status === 'optional engine required') return 'cx-badge cx-badge-caution';
    return 'cx-badge cx-badge-danger';
  }

  function mount(container, hooks) {
    var C = global.Convex;
    var dom = C.DOM;
    var h = dom.h;
    var activeGroup = 'interface';

    var nav = h('aside', { className: 'cxs-nav', 'aria-label': 'Settings categories' });
    var content = h('div', { className: 'cxs-content' });
    var shell = h('div', { className: 'cxs-shell' }, [nav, content]);
    container.textContent = '';
    container.appendChild(shell);

    function renderNav() {
      nav.textContent = '';
      nav.appendChild(h('h2', { text: 'Settings' }));
      GROUPS.forEach(function (g) {
        nav.appendChild(h('button', {
          type: 'button',
          className: 'cxl-side-btn',
          'aria-current': activeGroup === g.id ? 'true' : 'false',
          onclick: function () { activeGroup = g.id; renderNav(); renderPanel(); }
        }, [h('span', { text: g.label })]));
      });
    }

    function settingRow(title, desc, control) {
      return h('div', { className: 'cx-setting-row' }, [
        h('div', { className: 'cx-setting-label' }, [
          h('strong', { text: title }),
          h('span', { text: desc })
        ]),
        control
      ]);
    }

    function saveAndNotify(partial) {
      return C.Storage.savePreferences(partial).then(function (updated) {
        if (hooks && typeof hooks.onPrefsChanged === 'function') {
          hooks.onPrefsChanged(updated, partial);
        }
        return updated;
      });
    }

    function renderPanel() {
      content.textContent = '';
      var prefs = C.Storage.getSnapshot();
      var panel = h('div', { className: 'cxs-panel' });

      if (activeGroup === 'general') {
        panel.appendChild(h('h1', { text: 'General' }));
        panel.appendChild(h('div', { className: 'cx-card' }, [
          settingRow('Language / Locale', 'Initial release uses English (US) with full Unicode metadata support.', h('span', { className: 'cx-badge', text: 'English (US)' })),
          settingRow('Network & Privacy', 'Convex runs 100% locally. No accounts, telemetry, analytics, CDNs, or auto-updates.', h('span', { className: 'cx-badge cx-badge-success', text: 'Offline Only' })),
          settingRow('Extensions / Plugins', 'Third-party extension APIs, marketplaces, and arbitrary scripts are disabled by design.', h('span', { className: 'cx-badge', text: 'Not Supported' }))
        ]));
      } else if (activeGroup === 'interface') {
        // SCR-12: Interface & Workspace
        panel.appendChild(h('h1', { text: 'Interface & Workspace' }));
        var chkCompact = h('input', { type: 'checkbox', checked: prefs.compactMode, onchange: function (e) { saveAndNotify({ compactMode: e.target.checked }); } });
        var chkRestore = h('input', { type: 'checkbox', checked: prefs.restoreLastWorkspace, onchange: function (e) { saveAndNotify({ restoreLastWorkspace: e.target.checked }); } });
        var chkEditing = h('input', { type: 'checkbox', checked: prefs.editingEnabled, onchange: function (e) { saveAndNotify({ editingEnabled: e.target.checked }); } });
        var chkAutoHide = h('input', { type: 'checkbox', checked: prefs.autoHideEnabled, onchange: function (e) { saveAndNotify({ autoHideEnabled: e.target.checked }); } });
        var numAutoHide = h('input', {
          type: 'number', className: 'cx-input', min: '2', max: '60', style: 'width:78px;', value: String(prefs.autoHideSeconds),
          onchange: function (e) {
            var v = Math.min(60, Math.max(2, parseInt(e.target.value, 10) || 10));
            e.target.value = String(v);
            saveAndNotify({ autoHideSeconds: v });
          }
        });
        panel.appendChild(h('div', { className: 'cx-card' }, [
          settingRow('Default startup workspace', 'First launch always opens Convex Player calmly without autoplay. Enable this to return to your last workspace.', h('label', { className: 'cx-switch' }, [chkRestore, h('span', { text: 'Restore last workspace' })])),
          settingRow('Enable Convex Studio workspace', 'Turn off for a clean Player-only experience without Studio controls.', h('label', { className: 'cx-switch' }, [chkEditing, h('span', { text: 'Show Studio' })])),
          settingRow('Compact mode', 'Reduces header and list density for smaller laptop displays.', h('label', { className: 'cx-switch' }, [chkCompact, h('span', { text: 'Compact' })])),
          settingRow('Auto-hide video controls', 'Fades playback buttons during video playback while keeping the timeline visible.', h('label', { className: 'cx-switch' }, [chkAutoHide, h('span', { text: 'Enabled' })])),
          settingRow('Auto-hide delay (seconds)', 'Default is 10 seconds. Never hides while paused or focused.', numAutoHide)
        ]));
      } else if (activeGroup === 'playback') {
        // SCR-13 (Playback half)
        panel.appendChild(h('h1', { text: 'Playback' }));
        var speedSel = h('select', {
          className: 'cx-select',
          onchange: function (e) { saveAndNotify({ playbackRate: parseFloat(e.target.value) }); }
        }, [0.5, 0.75, 1, 1.25, 1.5, 2].map(function (r) {
          var o = h('option', { value: String(r), text: r + '×' });
          if (r === prefs.playbackRate) o.selected = true;
          return o;
        }));
        panel.appendChild(h('div', { className: 'cx-card' }, [
          settingRow('Default playback speed', 'Applies to Convex Player baseline transport.', speedSel),
          settingRow('Autoplay policy', 'Convex never starts playback unexpectedly on launch or file selection.', h('span', { className: 'cx-badge cx-badge-success', text: 'Manual Only' }))
        ]));
      } else if (activeGroup === 'performance') {
        // SCR-13 (Performance & Processing half)
        panel.appendChild(h('h1', { text: 'Performance & Processing' }));
        var qSel = h('select', {
          className: 'cx-select',
          onchange: function (e) { saveAndNotify({ previewQuality: e.target.value }); }
        }, [
          ['auto', 'Auto'], ['full', 'Full Quality'], ['balanced', 'Balanced'], ['fast', 'Fast (Draft)']
        ].map(function (p) {
          var o = h('option', { value: p[0], text: p[1] });
          if (p[0] === prefs.previewQuality) o.selected = true;
          return o;
        }));
        var cacheSel = h('select', {
          className: 'cx-select',
          onchange: function (e) { saveAndNotify({ maxCacheMb: parseInt(e.target.value, 10) }); }
        }, [256, 512, 1024, 2048].map(function (mb) {
          var o = h('option', { value: String(mb), text: mb + ' MB' });
          if (mb === prefs.maxCacheMb) o.selected = true;
          return o;
        }));
        var chkWasm = h('input', {
          type: 'checkbox',
          checked: prefs.wasmEnabled,
          onchange: function (e) {
            var enabled = e.target.checked;
            saveAndNotify({ wasmEnabled: enabled });
            if (!enabled && C.WasmEngine) {
              C.WasmEngine.unload();
            }
            C.Notifications.push({
              level: 'info',
              title: enabled ? 'Optional WASM opted in' : 'Optional WASM disabled',
              message: enabled
                ? 'Original first-party local WASM module may be loaded when requested.'
                : 'Active WASM jobs drained/cancelled and memory released. Core Player and Studio continue unaffected.'
            });
          }
        });
        panel.appendChild(h('div', { className: 'cx-card' }, [
          settingRow('Studio preview quality', 'Affects Studio responsiveness only; never alters export quality or originals.', qSel),
          settingRow('Cache budget', 'Upper limit for disposable thumbnail, waveform, and preview caches.', cacheSel),
          settingRow('Optional local WASM processing', 'Off by default. Original first-party modules only; never required for startup or playback.', h('label', { className: 'cx-switch' }, [chkWasm, h('span', { text: prefs.wasmEnabled ? 'Enabled (Opt-in)' : 'Off (Default)' })]))
        ]));
      } else if (activeGroup === 'export') {
        // SCR-14: Export Presets
        panel.appendChild(h('h1', { text: 'Export Presets' }));
        var nameInp = h('input', { type: 'text', className: 'cx-input', placeholder: 'Preset name...' });
        var fmtSel = h('select', { className: 'cx-select' }, [
          ['wav', 'WAV PCM 16-bit (48 kHz)'],
          ['webm', 'WebM VP9 + Opus (1280×720)']
        ].map(function (p) { return h('option', { value: p[0], text: p[1] }); }));
        var customListBox = h('div', { style: 'display:flex; flex-direction:column; gap:6px;' });
        var renderCustomPresets = function () {
          C.Storage.getAll(C.Storage.STORES.presets).then(function (list) {
            customListBox.textContent = '';
            if (!list || list.length === 0) {
              customListBox.appendChild(h('span', { text: 'No custom presets saved yet.', style: 'font-size:12.5px; color:var(--cx-text-muted);' }));
              return;
            }
            list.forEach(function (pr) {
              customListBox.appendChild(h('div', { className: 'cxl-kv', style: 'align-items:center;' }, [
                h('span', { text: pr.name + ' (' + pr.container.toUpperCase() + ')' }),
                h('button', {
                  type: 'button', className: 'cx-btn cx-btn-ghost', style: 'min-height:26px; font-size:11.5px;', text: 'Delete',
                  onclick: function () { C.Storage.deleteRecord(C.Storage.STORES.presets, pr.id).then(renderCustomPresets); }
                })
              ]));
            });
          });
        };
        renderCustomPresets();

        panel.appendChild(h('div', { className: 'cx-card' }, [
          h('h2', { text: 'Create Custom Local Preset' }),
          h('p', { className: 'cx-panel-lead', text: 'ProRes is excluded. Custom presets are saved locally in IndexedDB.' }),
          h('div', { className: 'cxd-bar-group' }, [
            nameInp,
            fmtSel,
            h('button', {
              type: 'button', className: 'cx-btn cx-btn-primary', text: 'Save Preset',
              onclick: function () {
                var nm = nameInp.value.trim();
                if (!nm) return;
                var isWav = fmtSel.value === 'wav';
                var rec = {
                  id: 'cst_' + Date.now().toString(36),
                  name: nm,
                  container: isWav ? 'wav' : 'webm',
                  codec: isWav ? 'pcm_s16le' : 'vp9',
                  mime: isWav ? 'audio/wav' : 'video/webm;codecs=vp9,opus',
                  width: isWav ? 0 : 1280,
                  height: isWav ? 0 : 720,
                  fps: isWav ? 0 : 30,
                  sampleRate: 48000,
                  videoBitrate: isWav ? 0 : 4000000,
                  builtin: false
                };
                C.Storage.putRecord(C.Storage.STORES.presets, rec).then(function () {
                  nameInp.value = '';
                  renderCustomPresets();
                });
              }
            })
          ]),
          customListBox
        ]));

        var matrix = C.Capabilities.probeMediaRecorderMatrix();
        panel.appendChild(h('div', { className: 'cx-card' }, [
          h('h2', { text: 'Browser MediaRecorder Support' }),
          h('div', { className: 'cx-cap-grid' }, matrix.map(function (row) {
            return h('div', { className: 'cx-cap-item' }, [
              h('span', { text: row.mime, style: 'font-size:11.5px; word-break:break-all;' }),
              h('span', { className: row.supported ? 'cx-badge cx-badge-success' : 'cx-badge cx-badge-danger', text: row.supported ? 'Browser OK' : 'No' })
            ]);
          }))
        ]));
      } else if (activeGroup === 'shortcuts') {
        panel.appendChild(h('h1', { text: 'Shortcuts' }));
        var errBox = h('div', { className: 'cx-reason-box cx-hidden', dataset: { status: 'unsupported' }, role: 'alert' });
        var profSel = h('select', {
          className: 'cx-select',
          onchange: function (e) {
            var p = C.Shortcuts.setProfile(e.target.value);
            saveAndNotify({ shortcutProfile: p, customShortcuts: C.Shortcuts.getCustomOverrides() }).then(renderPanel);
          }
        }, Object.keys(C.Shortcuts.PROFILES).map(function (id) {
          var o = h('option', { value: id, text: C.Shortcuts.PROFILES[id].label });
          if (id === C.Shortcuts.getProfile()) o.selected = true;
          return o;
        }));
        var bindings = C.Shortcuts.getEffectiveBindings();
        var rows = C.Shortcuts.ACTIONS.map(function (act) {
          var inp = h('input', { type: 'text', className: 'cx-input', value: bindings[act.id] || '', 'aria-label': 'Shortcut for ' + act.label });
          var btnSave = h('button', {
            type: 'button',
            className: 'cx-btn',
            text: 'Set',
            onclick: function () {
              var res = C.Shortcuts.setCustomBinding(act.id, inp.value);
              if (!res.ok) {
                errBox.textContent = res.error;
                errBox.classList.remove('cx-hidden');
                return;
              }
              errBox.classList.add('cx-hidden');
              saveAndNotify({ shortcutProfile: res.profile, customShortcuts: res.customOverrides }).then(renderPanel);
            }
          });
          return h('div', { className: 'cxs-shortcut-row' }, [
            h('div', null, [
              h('strong', { text: act.label, style: 'display:block; font-size:13px;' }),
              h('span', { text: 'Scope: ' + act.scope, style: 'font-size:11.5px; color:var(--cx-text-muted);' })
            ]),
            inp,
            btnSave
          ]);
        });
        panel.appendChild(h('div', { className: 'cx-card' }, [
          settingRow('Shortcut profile', 'Core accessibility keys (Tab, Escape, Enter, Space) cannot be overridden.', profSel),
          errBox
        ].concat(rows)));
      } else if (activeGroup === 'accessibility') {
        panel.appendChild(h('h1', { text: 'Accessibility' }));
        var prefersReduced = Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
        panel.appendChild(h('div', { className: 'cx-card' }, [
          settingRow('Target standard', 'Keyboard navigation, screen-reader names, visible focus rings, non-color status cues.', h('span', { className: 'cx-badge cx-badge-success', text: 'WCAG 2.2 AA' })),
          settingRow('Reduced motion preference', 'Detected automatically from your OS settings.', h('span', { className: 'cx-badge', text: prefersReduced ? 'Reduced' : 'Normal' })),
          settingRow('Color discipline', 'No purple, no yellow in editing UI; icons + text accompany status colors.', h('span', { className: 'cx-badge cx-badge-accent', text: 'Enforced' }))
        ]));
      } else if (activeGroup === 'storage') {
        panel.appendChild(h('h1', { text: 'Storage / Recovery' }));
        var quotaLabel = h('span', { text: 'Measuring...', style: 'font-family:var(--cx-font-mono); font-size:12px;' });
        var quotaFill = h('div', { className: 'cxs-quota-fill' });
        var count = C.LibraryStore ? C.LibraryStore.getSnapshot().records.length : 0;
        panel.appendChild(h('div', { className: 'cx-card' }, [
          h('div', { className: 'cx-kv' }, [h('span', { text: 'IndexedDB Quota Usage' }), quotaLabel]),
          h('div', { className: 'cxs-quota-bar' }, [quotaFill]),
          settingRow('Catalogued Media Library items', 'Metadata only; original local media files are never copied or altered.', h('span', { className: 'cx-badge', text: String(count) })),
          settingRow('Clear Media Library catalog', 'Removes catalog entries and playlists from IndexedDB. Original files stay untouched.', h('button', {
            type: 'button',
            className: 'cx-btn',
            text: 'Clear Catalog',
            onclick: function () {
              C.LibraryStore.clearCatalog().then(function () {
                C.Notifications.push({ level: 'info', title: 'Catalog cleared', message: 'Removed saved library entries. Original files were untouched.' });
                renderPanel();
              });
            }
          }))
        ]));
        C.Storage.estimateQuota().then(function (est) {
          if (!est || !Number.isFinite(est.quota)) {
            quotaLabel.textContent = 'Estimate unavailable';
            return;
          }
          var used = est.usage || 0;
          quotaLabel.textContent = dom.formatBytes(used) + ' / ' + dom.formatBytes(est.quota);
          quotaFill.style.width = Math.min(100, Math.max(1, (used / est.quota) * 100)).toFixed(1) + '%';
        });
      } else if (activeGroup === 'about') {
        panel.appendChild(h('h1', { text: 'About / Diagnostics' }));
        var runtimeCaps = C.Capabilities.probeRuntime();
        panel.appendChild(h('div', { className: 'cx-card' }, [
          h('h2', { text: 'Convex ' + C.VERSION }),
          h('p', { className: 'cx-panel-lead', text: 'One Environment. Every Capability. Original code licensed under MIT. Zero runtime dependencies, zero telemetry.' }),
          h('div', { className: 'cx-cap-grid' }, Object.keys(runtimeCaps).map(function (k) {
            var val = runtimeCaps[k];
            var text = typeof val === 'boolean' ? (val ? 'Yes' : 'No') : val;
            if (text === 'optional engine required') text = 'Opt-in WASM';
            if (text === 'temporarily unavailable') text = 'Unavailable';
            if (text === 'available with limitations') text = 'Limited';
            return h('div', { className: 'cx-cap-item' }, [
              h('span', { text: k }),
              h('span', { className: statusBadgeClass(val === true ? 'available' : (val === false ? 'unsupported' : val)), text: text, title: String(val) })
            ]);
          })),
          h('div', null, [
            h('button', { type: 'button', className: 'cx-btn cx-btn-primary', text: 'Export Diagnostics JSON', onclick: function () { if (hooks && hooks.onExportDiagnostics) hooks.onExportDiagnostics(); } })
          ])
        ]));
      }

      content.appendChild(panel);
    }

    renderNav();
    renderPanel();

    return {
      selectGroup: function (id) { activeGroup = id; renderNav(); renderPanel(); },
      refresh: renderPanel
    };
  }

  global.Convex.SettingsView = { mount: mount, GROUPS: GROUPS };
})(window);
