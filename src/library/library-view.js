/* Convex Media Library View — Grid/List, search, filters, collections, and SCR-06 Inspector. */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var ICONS = {
    music: [
      { d: 'M9 18V5l12-2v13' },
      { tag: 'circle', cx: '6', cy: '18', r: '3' },
      { tag: 'circle', cx: '18', cy: '16', r: '3' }
    ],
    film: [
      { tag: 'rect', x: '2', y: '2', width: '20', height: '20', rx: '2' },
      { tag: 'line', x1: '7', y1: '2', x2: '7', y2: '22' },
      { tag: 'line', x1: '17', y1: '2', x2: '17', y2: '22' },
      { tag: 'line', x1: '2', y1: '12', x2: '22', y2: '12' }
    ],
    alert: [
      { tag: 'circle', cx: '12', cy: '12', r: '10' },
      { tag: 'line', x1: '12', y1: '8', x2: '12', y2: '12' },
      { tag: 'line', x1: '12', y1: '16', x2: '12.01', y2: '16' }
    ],
    file: [
      { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' },
      { tag: 'polyline', points: '14 2 14 8 20 8' }
    ],
    folder: [
      { d: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z' }
    ],
    grid: [
      { tag: 'rect', x: '3', y: '3', width: '7', height: '7' },
      { tag: 'rect', x: '14', y: '3', width: '7', height: '7' },
      { tag: 'rect', x: '14', y: '14', width: '7', height: '7' },
      { tag: 'rect', x: '3', y: '14', width: '7', height: '7' }
    ],
    list: [
      { tag: 'line', x1: '8', y1: '6', x2: '21', y2: '6' },
      { tag: 'line', x1: '8', y1: '12', x2: '21', y2: '12' },
      { tag: 'line', x1: '8', y1: '18', x2: '21', y2: '18' },
      { tag: 'line', x1: '3', y1: '6', x2: '3.01', y2: '6' },
      { tag: 'line', x1: '3', y1: '12', x2: '3.01', y2: '12' },
      { tag: 'line', x1: '3', y1: '18', x2: '3.01', y2: '18' }
    ],
    play: [{ tag: 'polygon', points: '6 4 20 12 6 20 6 4', fill: 'currentColor', stroke: 'none' }],
    trash: [
      { tag: 'polyline', points: '3 6 5 6 21 6' },
      { d: 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' },
      { d: 'M10 11v6' },
      { d: 'M14 11v6' }
    ]
  };

  function statusBadge(overall) {
    if (overall === 'playable') return { cls: 'cx-badge cx-badge-success', text: 'Playable' };
    if (overall === 'limited') return { cls: 'cx-badge cx-badge-caution', text: 'Limited' };
    return { cls: 'cx-badge cx-badge-danger', text: 'Unsupported' };
  }

  function stageBadgeClass(status) {
    if (status === 'available') return 'cx-badge cx-badge-success';
    if (status === 'available with limitations' || status === 'optional engine required') return 'cx-badge cx-badge-caution';
    return 'cx-badge cx-badge-danger';
  }

  function shortStageLabel(status) {
    if (status === 'available') return 'OK';
    if (status === 'available with limitations') return 'Limited';
    if (status === 'optional engine required') return 'Opt-in';
    if (status === 'permission required') return 'Perm';
    if (status === 'temporarily unavailable') return 'Unavail';
    return 'No';
  }

  function mount(container, callbacks) {
    var dom = global.Convex.DOM;
    var h = dom.h;
    var icon = dom.svgIcon;
    var store = global.Convex.LibraryStore;
    var cb = callbacks || {};

    var state = {
      scope: 'all', // all | favorites | recent | <collectionId>
      search: '',
      filter: 'all', // all | audio | video | playable | limited | unsupported
      sort: 'addedDesc',
      viewMode: 'grid', // grid | list
      selectedId: null
    };

    var sidebar = h('aside', { className: 'cxl-sidebar', 'aria-label': 'Media collections' });
    var progressBar = h('div', { className: 'cxl-progress-bar cx-hidden', role: 'status' });
    var dropWrap = h('div', { className: 'cxl-drop-wrap' });
    var inspector = h('aside', { className: 'cxl-inspector cx-hidden', 'aria-label': 'Media item details' });

    var searchInput = h('input', {
      type: 'search',
      className: 'cx-input cxl-search',
      placeholder: 'Search media...',
      'aria-label': 'Search Media Library',
      oninput: function (e) { state.search = e.target.value.toLowerCase(); renderContent(); }
    });

    var filterSelect = h('select', {
      className: 'cx-select',
      'aria-label': 'Filter media',
      onchange: function (e) { state.filter = e.target.value; renderContent(); }
    }, [
      ['all', 'All Items'],
      ['audio', 'Audio Only'],
      ['video', 'Video / A/V'],
      ['playable', 'Playable'],
      ['limited', 'Limited'],
      ['unsupported', 'Unsupported']
    ].map(function (pair) { return h('option', { value: pair[0], text: pair[1] }); }));

    var sortSelect = h('select', {
      className: 'cx-select',
      'aria-label': 'Sort media',
      onchange: function (e) { state.sort = e.target.value; renderContent(); }
    }, [
      ['addedDesc', 'Newest First'],
      ['nameAsc', 'Name (A–Z)'],
      ['sizeDesc', 'Largest First'],
      ['status', 'Support Status']
    ].map(function (pair) { return h('option', { value: pair[0], text: pair[1] }); }));

    var btnGrid = h('button', {
      type: 'button',
      className: 'cx-btn cx-btn-icon',
      'aria-label': 'Grid view',
      'aria-pressed': 'true',
      onclick: function () { state.viewMode = 'grid'; updateViewToggle(); renderContent(); }
    }, [icon(ICONS.grid)]);
    var btnList = h('button', {
      type: 'button',
      className: 'cx-btn cx-btn-icon',
      'aria-label': 'List view',
      'aria-pressed': 'false',
      onclick: function () { state.viewMode = 'list'; updateViewToggle(); renderContent(); }
    }, [icon(ICONS.list)]);

    function updateViewToggle() {
      btnGrid.setAttribute('aria-pressed', String(state.viewMode === 'grid'));
      btnList.setAttribute('aria-pressed', String(state.viewMode === 'list'));
      btnGrid.classList.toggle('cx-btn-primary', state.viewMode === 'grid');
      btnList.classList.toggle('cx-btn-primary', state.viewMode === 'list');
    }
    updateViewToggle();

    var fileInput = h('input', {
      type: 'file',
      multiple: true,
      onchange: function (e) { store.ingestFiles(e.target.files); e.target.value = ''; }
    });
    var folderInput = h('input', {
      type: 'file',
      webkitdirectory: true,
      multiple: true,
      onchange: function (e) { store.ingestFiles(e.target.files); e.target.value = ''; }
    });

    var toolbar = h('div', { className: 'cxl-toolbar' }, [
      h('div', { className: 'cxl-toolbar-group' }, [
        h('label', { className: 'cx-btn cx-btn-primary cx-file-label' }, [
          icon(ICONS.file), h('span', { text: 'Import Files' }), fileInput
        ]),
        h('label', { className: 'cx-btn cx-file-label' }, [
          icon(ICONS.folder), h('span', { text: 'Import Folder' }), folderInput
        ])
      ]),
      h('div', { className: 'cxl-toolbar-group' }, [searchInput, filterSelect, sortSelect, btnGrid, btnList])
    ]);

    var mainPane = h('div', { className: 'cxl-main' }, [toolbar, progressBar, dropWrap]);
    var shell = h('div', { className: 'cxl-shell cxl-no-inspector' }, [sidebar, mainPane, inspector]);

    container.textContent = '';
    container.appendChild(shell);

    // Drag & drop import
    dropWrap.addEventListener('dragover', function (e) { e.preventDefault(); dropWrap.classList.add('cxl-dragover'); });
    dropWrap.addEventListener('dragleave', function () { dropWrap.classList.remove('cxl-dragover'); });
    dropWrap.addEventListener('drop', function (e) {
      e.preventDefault();
      dropWrap.classList.remove('cxl-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        store.ingestFiles(e.dataTransfer.files);
      }
    });

    function getFilteredRecords() {
      var snap = store.getSnapshot();
      var list = snap.records;

      if (state.scope === 'favorites') {
        list = list.filter(function (r) { return r.favorite; });
      } else if (state.scope === 'recent') {
        list = list.filter(function (r) { return Boolean(r.lastPlayedAt); })
          .sort(function (a, b) { return b.lastPlayedAt.localeCompare(a.lastPlayedAt); });
      } else if (state.scope !== 'all') {
        var col = snap.collections.find(function (c) { return c.id === state.scope; });
        var set = col ? new Set(col.itemIds) : new Set();
        list = list.filter(function (r) { return set.has(r.id); });
      }

      if (state.search) {
        list = list.filter(function (r) {
          return r.name.toLowerCase().indexOf(state.search) !== -1 ||
            (r.container || '').toLowerCase().indexOf(state.search) !== -1 ||
            (r.streamSummary || '').toLowerCase().indexOf(state.search) !== -1;
        });
      }

      if (state.filter === 'audio') list = list.filter(function (r) { return r.kind === 'audio'; });
      else if (state.filter === 'video') list = list.filter(function (r) { return r.kind === 'video'; });
      else if (state.filter === 'playable') list = list.filter(function (r) { return r.overall === 'playable'; });
      else if (state.filter === 'limited') list = list.filter(function (r) { return r.overall === 'limited'; });
      else if (state.filter === 'unsupported') list = list.filter(function (r) { return r.overall === 'unsupported'; });

      var rank = { playable: 0, limited: 1, unsupported: 2 };
      list = list.slice().sort(function (a, b) {
        if (state.sort === 'nameAsc') return a.name.localeCompare(b.name);
        if (state.sort === 'sizeDesc') return b.sizeBytes - a.sizeBytes;
        if (state.sort === 'status') return (rank[a.overall] - rank[b.overall]) || a.name.localeCompare(b.name);
        return b.addedAt.localeCompare(a.addedAt);
      });

      return list;
    }

    function renderSidebar() {
      var snap = store.getSnapshot();
      sidebar.textContent = '';

      sidebar.appendChild(h('div', { className: 'cxl-side-heading', text: 'Library' }));
      var coreItems = [
        { id: 'all', label: 'All Media', count: snap.records.length },
        { id: 'favorites', label: 'Favorites', count: snap.records.filter(function (r) { return r.favorite; }).length },
        { id: 'recent', label: 'Recent', count: snap.records.filter(function (r) { return Boolean(r.lastPlayedAt); }).length }
      ];
      coreItems.forEach(function (it) {
        sidebar.appendChild(h('button', {
          type: 'button',
          className: 'cxl-side-btn',
          'aria-current': state.scope === it.id ? 'true' : 'false',
          onclick: function () { state.scope = it.id; renderAll(); }
        }, [h('span', { text: it.label }), h('span', { className: 'cxl-side-count', text: String(it.count) })]));
      });

      sidebar.appendChild(h('div', { className: 'cxl-side-heading', text: 'Playlists' }));
      snap.collections.forEach(function (col) {
        sidebar.appendChild(h('div', { className: 'cxl-playlist-row' }, [
          h('button', {
            type: 'button',
            className: 'cxl-side-btn',
            'aria-current': state.scope === col.id ? 'true' : 'false',
            onclick: function () { state.scope = col.id; renderAll(); }
          }, [h('span', { text: col.name }), h('span', { className: 'cxl-side-count', text: String(col.itemIds.length) })]),
          h('button', {
            type: 'button',
            className: 'cx-btn cx-btn-ghost cxl-playlist-del',
            'aria-label': 'Delete playlist ' + col.name,
            title: 'Delete playlist',
            onclick: function () {
              if (state.scope === col.id) state.scope = 'all';
              store.deleteCollection(col.id);
            }
          }, [icon(ICONS.trash)])
        ]));
      });

      var newPlInput = h('input', {
        type: 'text',
        className: 'cx-input',
        placeholder: 'New playlist...',
        'aria-label': 'New playlist name'
      });
      var addPl = function () {
        var name = newPlInput.value.trim();
        if (!name) return;
        store.createCollection(name);
        newPlInput.value = '';
      };
      newPlInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') addPl(); });
      sidebar.appendChild(h('div', { className: 'cxl-new-pl' }, [
        newPlInput,
        h('button', { type: 'button', className: 'cx-btn', text: 'Add', onclick: addPl })
      ]));
    }

    function renderContent() {
      var list = getFilteredRecords();
      dropWrap.textContent = '';

      if (list.length === 0) {
        var total = store.getSnapshot().records.length;
        dropWrap.appendChild(h('div', { className: 'cxl-empty' }, [
          h('h2', { text: total === 0 ? 'Your Media Library is empty' : 'No matching items' }),
          h('p', {
            text: total === 0
              ? 'Import local audio or video files (or drop them here). Convex inspects headers asynchronously without modifying or uploading originals.'
              : 'Try clearing your search or changing the filter.'
          })
        ]));
        return;
      }

      if (state.viewMode === 'grid') {
        var grid = h('div', { className: 'cxl-grid', role: 'listbox', 'aria-label': 'Media Library grid' });
        list.forEach(function (rec) {
          var badge = statusBadge(rec.overall);
          var thumbIcon = rec.overall === 'unsupported' ? icon(ICONS.alert) : (rec.kind === 'audio' ? icon(ICONS.music) : icon(ICONS.film));
          grid.appendChild(h('button', {
            type: 'button',
            className: 'cxl-card',
            role: 'option',
            'aria-selected': state.selectedId === rec.id ? 'true' : 'false',
            onclick: function () { state.selectedId = rec.id; renderContent(); renderInspector(); }
          }, [
            h('div', { className: 'cxl-thumb', dataset: { status: rec.overall } }, [
              thumbIcon,
              rec.favorite ? h('span', { className: 'cxl-fav-mark', text: '★', 'aria-label': 'Favorite' }) : null
            ]),
            h('div', { className: 'cxl-card-title', text: rec.name }),
            h('div', { className: 'cxl-card-meta' }, [
              h('span', { text: rec.container.toUpperCase() + ' · ' + dom.formatBytes(rec.sizeBytes) }),
              h('span', { className: badge.cls, text: badge.text })
            ])
          ]));
        });
        dropWrap.appendChild(grid);
      } else {
        var wrap = h('div', { className: 'cxl-list', role: 'listbox', 'aria-label': 'Media Library list' });
        wrap.appendChild(h('div', { className: 'cxl-list-head' }, [
          h('span', { text: 'Name' }),
          h('span', { className: 'cxl-col-hide-sm', text: 'Format' }),
          h('span', { text: 'Type' }),
          h('span', { className: 'cxl-col-hide-sm', text: 'Size' }),
          h('span', { text: 'Status' })
        ]));
        list.forEach(function (rec) {
          var badge = statusBadge(rec.overall);
          wrap.appendChild(h('button', {
            type: 'button',
            className: 'cxl-row',
            role: 'option',
            'aria-selected': state.selectedId === rec.id ? 'true' : 'false',
            onclick: function () { state.selectedId = rec.id; renderContent(); renderInspector(); }
          }, [
            h('span', { className: 'cxl-row-name', text: (rec.favorite ? '★ ' : '') + rec.name }),
            h('span', { className: 'cxl-col-hide-sm', text: rec.container.toUpperCase() }),
            h('span', { text: rec.kind === 'audio' ? 'Audio' : (rec.kind === 'video' ? 'Video' : 'Unknown') }),
            h('span', { className: 'cxl-col-hide-sm', text: dom.formatBytes(rec.sizeBytes) }),
            h('span', { className: badge.cls, text: badge.text })
          ]));
        });
        dropWrap.appendChild(wrap);
      }
    }

    function renderInspector() {
      var snap = store.getSnapshot();
      var rec = snap.records.find(function (r) { return r.id === state.selectedId; });
      if (!rec) {
        inspector.classList.add('cx-hidden');
        shell.classList.add('cxl-no-inspector');
        return;
      }
      inspector.classList.remove('cx-hidden');
      shell.classList.remove('cxl-no-inspector');
      inspector.textContent = '';

      var badge = statusBadge(rec.overall);
      var hasActiveFile = snap.activeFileIds.has(rec.id);

      var relinkInput = h('input', {
        type: 'file',
        onchange: function (e) {
          if (e.target.files && e.target.files[0]) {
            store.attachSessionFile(rec.id, e.target.files[0]);
          }
          e.target.value = '';
        }
      });

      var playlistSelect = h('select', { className: 'cx-select', 'aria-label': 'Add to playlist' }, [
        h('option', { value: '', text: 'Add to playlist...' })
      ].concat(snap.collections.map(function (c) { return h('option', { value: c.id, text: c.name }); })));
      playlistSelect.addEventListener('change', function (e) {
        if (e.target.value) {
          store.addItemToCollection(e.target.value, rec.id);
          e.target.value = '';
        }
      });

      inspector.appendChild(h('div', null, [
        h('span', { className: badge.cls, text: badge.text }),
        h('h2', { text: rec.name, style: 'margin-top: 8px;' })
      ]));

      inspector.appendChild(h('div', { className: 'cxl-insp-actions' }, [
        hasActiveFile
          ? h('button', {
              type: 'button',
              className: 'cx-btn cx-btn-primary',
              disabled: rec.overall === 'unsupported',
              onclick: function () {
                var file = store.getSessionFile(rec.id);
                if (file && typeof cb.onPlayFile === 'function') {
                  store.markPlayed(rec.id);
                  cb.onPlayFile(file);
                }
              }
            }, [icon(ICONS.play), h('span', { text: 'Play in Player' })])
          : h('label', { className: 'cx-btn cx-btn-primary cx-file-label' }, [
              h('span', { text: 'Re-select File' }),
              relinkInput
            ]),
        h('button', {
          type: 'button',
          className: 'cx-btn',
          text: rec.favorite ? '★ Favorited' : '☆ Favorite',
          onclick: function () { store.toggleFavorite(rec.id); }
        }),
        h('button', {
          type: 'button',
          className: 'cx-btn cx-btn-ghost',
          text: 'Remove',
          title: 'Remove from Media Library (does not delete original file)',
          onclick: function () { state.selectedId = null; store.removeRecord(rec.id); }
        })
      ]));

      if (snap.collections.length > 0) {
        inspector.appendChild(playlistSelect);
      }

      // SCR-06: Plain-language support explanation
      inspector.appendChild(h('div', { className: 'cxl-insp-section' }, [
        h('h3', { text: 'Support Summary' }),
        h('div', { className: 'cxl-reason-box', dataset: { status: rec.overall } }, [
          h('strong', { text: rec.streamSummary, style: 'display:block; margin-bottom:4px; color: var(--cx-text);' }),
          h('span', { text: rec.reason }),
          !hasActiveFile ? h('div', {
            style: 'margin-top:6px; color: var(--cx-text-muted); font-size:11.5px;',
            text: 'Catalogued from an earlier session. Re-select the local file to play (browsers restrict persistent file:// handles).'
          }) : null
        ])
      ]));

      // Technical details
      var techRows = [
        ['Container', rec.container.toUpperCase()],
        ['Size', dom.formatBytes(rec.sizeBytes)],
        ['MIME', rec.mime || '(none)']
      ];
      if (rec.brand) techRows.push(['Profile / Brand', rec.brand]);
      if (rec.sampleRate) techRows.push(['Sample Rate', rec.sampleRate + ' Hz']);
      if (rec.channels) techRows.push(['Channels', String(rec.channels)]);
      if (rec.bitDepth) techRows.push(['Bit Depth', rec.bitDepth + '-bit']);

      inspector.appendChild(h('div', { className: 'cxl-insp-section' }, [
        h('h3', { text: 'Technical Properties' })
      ].concat(techRows.map(function (kv) {
        return h('div', { className: 'cxl-kv' }, [h('span', { text: kv[0] }), h('span', { text: kv[1] })]);
      }))));

      // 10-stage Capability Registry breakdown
      var stageList = h('div', { className: 'cxl-stage-list' });
      global.Convex.Capabilities.STAGES.forEach(function (st) {
        var val = (rec.stages && rec.stages[st]) || 'unsupported';
        stageList.appendChild(h('div', { className: 'cxl-stage-row' }, [
          h('span', { className: 'cxl-stage-name', text: st }),
          h('span', { className: stageBadgeClass(val), text: shortStageLabel(val), title: val })
        ]));
      });
      inspector.appendChild(h('div', { className: 'cxl-insp-section' }, [
        h('h3', { text: 'Capability Registry (10 Stages)' }),
        stageList
      ]));
    }

    function renderIngest(info) {
      if (!info || !info.active) {
        progressBar.classList.add('cx-hidden');
        return;
      }
      progressBar.classList.remove('cx-hidden');
      progressBar.textContent = '';
      var pct = info.total > 0 ? Math.round((info.done / info.total) * 100) : 0;
      progressBar.appendChild(h('span', { text: 'Importing ' + info.done + '/' + info.total + (info.currentName ? ' — ' + info.currentName : '') }));
      progressBar.appendChild(h('div', { className: 'cxl-progress-track' }, [
        h('div', { className: 'cxl-progress-fill', style: 'width:' + pct + '%' })
      ]));
      progressBar.appendChild(h('button', {
        type: 'button',
        className: 'cx-btn',
        text: 'Cancel',
        onclick: function () { store.cancelIngest(); }
      }));
    }

    function renderAll() {
      renderSidebar();
      renderContent();
      renderInspector();
    }

    store.onChange(renderAll);
    store.onIngest(renderIngest);
    renderAll();

    return {
      refresh: renderAll,
      selectItem: function (id) { state.selectedId = id; renderAll(); }
    };
  }

  global.Convex.LibraryView = { mount: mount };
})(window);
