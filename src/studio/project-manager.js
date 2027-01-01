/* Convex Studio — Project Manager: atomic commands, bounded persistent undo/redo,
 * debounced autosave + crash recovery (SCR-17), validated relinking (SCR-15), and multi-window conflict detection.
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  var BC_PROJECTS = 'convex_projects_sync';
  var TAB_ID = 'cx_' + Math.random().toString(36).slice(2, 10);

  var projects = [];
  var activeProject = null;
  var undoStack = []; // [{ label, snapshot, bytes }]
  var redoStack = [];
  var recoveryCandidate = null; // { projectId, baseRevision, savedAt, label, snapshot, checksum }
  var conflictState = null; // { peerRevision, peerTabId, at }
  var emitter = global.Convex.createEmitter();
  var autosaveTimer = null;
  var bc = null;

  function initMultiWindow() {
    if (bc || typeof BroadcastChannel === 'undefined') return;
    try {
      bc = new BroadcastChannel(BC_PROJECTS);
      bc.onmessage = function (e) {
        var m = e.data || {};
        if (m.tabId === TAB_ID || !activeProject) return;
        if (m.type === 'project-committed' && m.projectId === activeProject.id && m.revision > activeProject.revision) {
          conflictState = { peerRevision: m.revision, peerTabId: m.tabId, at: m.at };
          emitter.emit('change', getState());
        }
      };
    } catch (_) {}
  }

  function broadcastCommit(project) {
    if (!bc || !project) return;
    try {
      bc.postMessage({
        type: 'project-committed',
        tabId: TAB_ID,
        projectId: project.id,
        revision: project.revision,
        at: project.updatedAt
      });
    } catch (_) {}
  }

  function byteSizeOf(obj) {
    return JSON.stringify(obj).length * 2;
  }

  function totalHistoryBytes() {
    var total = 0;
    for (var i = 0; i < undoStack.length; i++) total += undoStack[i].bytes;
    for (var j = 0; j < redoStack.length; j++) total += redoStack[j].bytes;
    return total;
  }

  function enforceHistoryBounds() {
    var prefs = global.Convex.Storage.getSnapshot();
    var maxOps = prefs.historyMaxOps || 200;
    var maxBytes = (prefs.historyMaxMb || 256) * 1024 * 1024;
    while (undoStack.length > maxOps || (undoStack.length > 1 && totalHistoryBytes() > maxBytes)) {
      undoStack.shift();
    }
  }

  function persistHistory() {
    if (!activeProject) return Promise.resolve();
    var S = global.Convex.Storage;
    return S.putRecord(S.STORES.history, {
      projectId: activeProject.id,
      undoStack: undoStack,
      redoStack: redoStack,
      updatedAt: new Date().toISOString()
    });
  }

  function scheduleJournalSave(label) {
    if (!activeProject) return;
    if (autosaveTimer) clearTimeout(autosaveTimer);
    var snap = JSON.parse(JSON.stringify(activeProject));
    autosaveTimer = setTimeout(function () {
      var S = global.Convex.Storage;
      var PS = global.Convex.ProjectSchema;
      S.putRecord(S.STORES.journal, {
        projectId: snap.id,
        baseRevision: snap.revision,
        inFlight: true,
        label: label || 'Unsaved edit',
        savedAt: new Date().toISOString(),
        snapshot: snap,
        checksum: PS.computeChecksum(snap)
      });
    }, 250);
  }

  function clearJournal(projectId) {
    if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
    var S = global.Convex.Storage;
    return S.deleteRecord(S.STORES.journal, projectId);
  }

  async function init() {
    initMultiWindow();
    var S = global.Convex.Storage;
    var PS = global.Convex.ProjectSchema;
    var list = await S.getAll(S.STORES.projects);
    projects = list.filter(function (rec) {
      return rec && rec.data && PS.cloneSafeProject(rec.data).ok;
    }).map(function (rec) { return rec.data; });

    if (projects.length === 0) {
      var starter = PS.createEmptyProject({ name: 'First Convex Project' });
      projects.push(starter);
      await saveCommittedProject(starter, { silent: true });
    }
    await openProject(projects[0].id);
    return getState();
  }

  async function saveCommittedProject(proj, opts) {
    var S = global.Convex.Storage;
    var PS = global.Convex.ProjectSchema;
    proj.updatedAt = new Date().toISOString();
    var checksum = PS.computeChecksum(proj);
    await S.putRecord(S.STORES.projects, {
      id: proj.id,
      revision: proj.revision,
      checksum: checksum,
      updatedAt: proj.updatedAt,
      data: proj
    });
    await clearJournal(proj.id);
    var idx = projects.findIndex(function (p) { return p.id === proj.id; });
    if (idx === -1) projects.push(proj); else projects[idx] = proj;
    broadcastCommit(proj);
    if (!opts || !opts.silent) {
      if (global.Convex.Notifications) {
        global.Convex.Notifications.push({ level: 'success', title: 'Project saved', message: proj.name + ' (rev ' + proj.revision + ')' });
      }
    }
    emitter.emit('change', getState());
  }

  async function openProject(id) {
    var S = global.Convex.Storage;
    var PS = global.Convex.ProjectSchema;
    var stored = await S.getRecord(S.STORES.projects, id);
    var proj = stored && stored.data ? stored.data : projects.find(function (p) { return p.id === id; });
    if (!proj) return false;

    // Validate committed checksum if present; never replace newer valid save with older/corrupt candidate
    var check = PS.cloneSafeProject(proj);
    if (!check.ok) return false;
    activeProject = check.project;
    conflictState = null;

    var hist = await S.getRecord(S.STORES.history, activeProject.id);
    undoStack = hist && Array.isArray(hist.undoStack) ? hist.undoStack : [];
    redoStack = hist && Array.isArray(hist.redoStack) ? hist.redoStack : [];

    var journal = await S.getRecord(S.STORES.journal, activeProject.id);
    if (journal && journal.inFlight && journal.snapshot && journal.checksum === PS.computeChecksum(journal.snapshot)) {
      if (journal.baseRevision >= activeProject.revision) {
        recoveryCandidate = journal;
      } else {
        // Older stale journal: discard safely without overwriting newer valid save
        await clearJournal(activeProject.id);
        recoveryCandidate = null;
      }
    } else {
      recoveryCandidate = null;
    }

    emitter.emit('change', getState());
    return true;
  }

  async function createProject(name) {
    var PS = global.Convex.ProjectSchema;
    var proj = PS.createEmptyProject({ name: name || 'Untitled Project' });
    await saveCommittedProject(proj);
    await openProject(proj.id);
    return activeProject;
  }

  /**
   * Atomic validated command execution (ARCH-019):
   * Clones current state, applies mutator, validates schema; rolls back cleanly on failure.
   */
  async function executeCommand(label, mutatorFn) {
    if (!activeProject) return { ok: false, error: 'No active project.' };
    var PS = global.Convex.ProjectSchema;
    var prevSnapshot = JSON.parse(JSON.stringify(activeProject));
    var candidate = JSON.parse(JSON.stringify(activeProject));

    try {
      mutatorFn(candidate);
      candidate.revision = prevSnapshot.revision + 1;
      candidate.updatedAt = new Date().toISOString();
      var validated = PS.cloneSafeProject(candidate);
      if (!validated.ok) {
        return { ok: false, error: validated.error };
      }

      undoStack.push({
        label: label || 'Edit',
        snapshot: prevSnapshot,
        bytes: byteSizeOf(prevSnapshot)
      });
      redoStack = [];
      enforceHistoryBounds();
      activeProject = validated.project;

      await persistHistory();
      scheduleJournalSave(label);
      emitter.emit('change', getState());
      return { ok: true, project: activeProject };
    } catch (err) {
      activeProject = prevSnapshot;
      return { ok: false, error: err && err.message ? err.message : 'Edit rolled back.' };
    }
  }

  async function undo() {
    if (!activeProject || undoStack.length === 0) return false;
    var entry = undoStack.pop();
    redoStack.push({
      label: entry.label,
      snapshot: JSON.parse(JSON.stringify(activeProject)),
      bytes: byteSizeOf(activeProject)
    });
    activeProject = entry.snapshot;
    await persistHistory();
    scheduleJournalSave('Undo: ' + entry.label);
    emitter.emit('change', getState());
    return true;
  }

  async function redo() {
    if (!activeProject || redoStack.length === 0) return false;
    var entry = redoStack.pop();
    undoStack.push({
      label: entry.label,
      snapshot: JSON.parse(JSON.stringify(activeProject)),
      bytes: byteSizeOf(activeProject)
    });
    activeProject = entry.snapshot;
    await persistHistory();
    scheduleJournalSave('Redo: ' + entry.label);
    emitter.emit('change', getState());
    return true;
  }

  async function restoreRecoveredWork() {
    if (!recoveryCandidate || !recoveryCandidate.snapshot) return false;
    var PS = global.Convex.ProjectSchema;
    var checked = PS.cloneSafeProject(recoveryCandidate.snapshot);
    if (!checked.ok) return false;
    activeProject = checked.project;
    recoveryCandidate = null;
    await saveCommittedProject(activeProject);
    return true;
  }

  async function discardRecoveredWork() {
    if (!activeProject) return;
    recoveryCandidate = null;
    await clearJournal(activeProject.id);
    emitter.emit('change', getState());
  }

  async function saveNow() {
    if (!activeProject) return false;
    await saveCommittedProject(activeProject);
    return true;
  }

  async function saveAsCopy(newName) {
    if (!activeProject) return null;
    var copy = JSON.parse(JSON.stringify(activeProject));
    copy.id = 'prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    copy.name = newName || (activeProject.name + ' (Copy)');
    copy.revision = 1;
    conflictState = null;
    await saveCommittedProject(copy);
    await openProject(copy.id);
    return copy;
  }

  async function reloadFromStorage() {
    if (!activeProject) return false;
    conflictState = null;
    return openProject(activeProject.id);
  }

  async function addMediaFromLibrary(rec) {
    if (!rec) return { ok: false, error: 'Invalid library record.' };
    return executeCommand('Add "' + rec.name + '"', function (proj) {
      var src = proj.sources.find(function (s) { return s.fingerprint && s.fingerprint === rec.fingerprint; });
      if (!src) {
        src = {
          id: 'src_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          name: rec.name,
          fingerprint: rec.fingerprint,
          container: rec.container,
          kind: rec.kind,
          sizeBytes: rec.sizeBytes,
          durationMs: 4000,
          archiveEntry: null
        };
        proj.sources.push(src);
      }
      var targetKind = rec.kind === 'audio' ? 'audio' : 'video';
      var track = proj.tracks.find(function (t) { return t.kind === targetKind; }) || proj.tracks[0];
      if (track) {
        var endMs = track.clips.reduce(function (m, c) { return Math.max(m, c.startMs + c.durationMs); }, 0);
        track.clips.push({
          id: 'clp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          sourceId: src.id,
          name: rec.name,
          startMs: endMs,
          inMs: 0,
          durationMs: src.durationMs
        });
      }
    });
  }

  async function relinkSource(sourceId, file) {
    if (!activeProject || !file) return { ok: false, error: 'No file selected.' };
    var src = activeProject.sources.find(function (s) { return s.id === sourceId; });
    if (!src) return { ok: false, error: 'Source not found in project.' };

    var sniff = await global.Convex.MediaSniffer.sniffFile(file);
    var fp = [file.size || 0, file.lastModified || 0, sniff.headerHash || '0'].join(':');
    var exactMatch = src.fingerprint && src.fingerprint === fp;
    var kindMismatch = src.kind !== 'unknown' && sniff.kind !== 'unknown' && src.kind !== sniff.kind;
    if (kindMismatch) {
      return { ok: false, error: 'Media type mismatch: project expects ' + src.kind + ', selected file is ' + sniff.kind + '.' };
    }

    // Attach active file handle in LibraryStore or fallback session map
    if (global.Convex.LibraryStore) {
      var libMatch = global.Convex.LibraryStore.getSnapshot().records.find(function (r) { return r.fingerprint === fp; });
      if (libMatch) {
        global.Convex.LibraryStore.attachSessionFile(libMatch.id, file);
      } else {
        await global.Convex.LibraryStore.ingestFiles([file]);
      }
    }

    var res = await executeCommand('Relink "' + src.name + '"', function (proj) {
      var target = proj.sources.find(function (s) { return s.id === sourceId; });
      if (target) {
        target.name = global.Convex.DOM.sanitizeDisplayName(file.name);
        target.fingerprint = fp;
        target.container = sniff.container;
        target.sizeBytes = file.size || 0;
      }
    });
    if (res.ok) res.exactMatch = exactMatch;
    return res;
  }

  function isSourceAvailableInSession(src) {
    if (!src || !src.fingerprint || !global.Convex.LibraryStore) return false;
    var snap = global.Convex.LibraryStore.getSnapshot();
    var match = snap.records.find(function (r) { return r.fingerprint === src.fingerprint; });
    return Boolean(match && snap.activeFileIds.has(match.id));
  }

  function exportPortableJson() {
    if (!activeProject) return null;
    // Portable archives exclude undo history by default (ARCH-027)
    var payload = JSON.stringify(activeProject, null, 2);
    return new Blob([payload], { type: 'application/json' });
  }

  function exportPortableZip(includeMedia) {
    if (!activeProject) return Promise.resolve(null);
    var PS = global.Convex.ProjectSchema;
    var enc = new TextEncoder();
    var clone = JSON.parse(JSON.stringify(activeProject));
    var entries = [];

    if (includeMedia && global.Convex.LibraryStore) {
      var libSnap = global.Convex.LibraryStore.getSnapshot();
      var tasks = clone.sources.map(function (src) {
        var rec = libSnap.records.find(function (r) { return r.fingerprint === src.fingerprint; });
        var file = rec ? global.Convex.LibraryStore.getSessionFile(rec.id) : null;
        if (!file) return Promise.resolve();
        var safeName = 'media/' + src.id + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        src.archiveEntry = safeName;
        return file.arrayBuffer().then(function (buf) {
          entries.push({ name: safeName, data: new Uint8Array(buf) });
        });
      });
      return Promise.all(tasks).then(function () {
        entries.unshift({ name: 'project.json', data: enc.encode(JSON.stringify(clone, null, 2)) });
        return PS.buildZipBlob(entries);
      });
    }

    entries.push({ name: 'project.json', data: enc.encode(JSON.stringify(clone, null, 2)) });
    return Promise.resolve(PS.buildZipBlob(entries));
  }

  async function importPortableFile(file) {
    if (!file) return { ok: false, error: 'No file selected.' };
    var PS = global.Convex.ProjectSchema;
    var nameLower = (file.name || '').toLowerCase();

    if (nameLower.endsWith('.zip')) {
      var buf = await file.arrayBuffer();
      var z = PS.readZipSafe(buf);
      if (!z.ok) return z;
      var projBytes = z.files['project.json'];
      if (!projBytes) return { ok: false, error: 'ZIP archive does not contain project.json.' };
      var parsed = PS.parseProjectJson(new TextDecoder().decode(projBytes));
      if (!parsed.ok) return parsed;
      parsed.project.id = 'prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      // Ingest any bundled media files safely into LibraryStore
      var bundledFiles = [];
      Object.keys(z.files).forEach(function (entryName) {
        if (entryName !== 'project.json' && entryName.indexOf('media/') === 0) {
          bundledFiles.push(new File([z.files[entryName]], entryName.split('/').pop()));
        }
      });
      if (bundledFiles.length > 0 && global.Convex.LibraryStore) {
        await global.Convex.LibraryStore.ingestFiles(bundledFiles);
      }
      await saveCommittedProject(parsed.project);
      await openProject(parsed.project.id);
      return { ok: true, project: parsed.project };
    }

    var text = await file.text();
    var res = PS.parseProjectJson(text);
    if (!res.ok) return res;
    res.project.id = 'prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    await saveCommittedProject(res.project);
    await openProject(res.project.id);
    return { ok: true, project: res.project };
  }

  function getState() {
    return {
      projects: projects.map(function (p) { return { id: p.id, name: p.name, revision: p.revision, updatedAt: p.updatedAt }; }),
      activeProject: activeProject,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      undoCount: undoStack.length,
      redoCount: redoStack.length,
      recoveryCandidate: recoveryCandidate,
      conflictState: conflictState
    };
  }

  global.Convex.ProjectManager = {
    init: init,
    openProject: openProject,
    createProject: createProject,
    executeCommand: executeCommand,
    undo: undo,
    redo: redo,
    saveNow: saveNow,
    saveAsCopy: saveAsCopy,
    reloadFromStorage: reloadFromStorage,
    restoreRecoveredWork: restoreRecoveredWork,
    discardRecoveredWork: discardRecoveredWork,
    addMediaFromLibrary: addMediaFromLibrary,
    relinkSource: relinkSource,
    isSourceAvailableInSession: isSourceAvailableInSession,
    exportPortableJson: exportPortableJson,
    exportPortableZip: exportPortableZip,
    importPortableFile: importPortableFile,
    getState: getState,
    onChange: function (fn) { return emitter.on('change', fn); },
    // Exposed for automated crash/conflict verification
    _flushJournalNow: function (label) {
      if (!activeProject) return Promise.resolve();
      var S = global.Convex.Storage;
      var PS = global.Convex.ProjectSchema;
      return S.putRecord(S.STORES.journal, {
        projectId: activeProject.id,
        baseRevision: activeProject.revision,
        inFlight: true,
        label: label || 'Simulated interruption',
        savedAt: new Date().toISOString(),
        snapshot: JSON.parse(JSON.stringify(activeProject)),
        checksum: PS.computeChecksum(activeProject)
      });
    }
  };
})(window);
