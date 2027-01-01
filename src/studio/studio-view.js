/* Convex Studio View — Timeline (SCR-08), Independent Preview, Audio Mixer (SCR-09),
 * Categorized Effects (SCR-10), Properties/Relink (SCR-15), and Recovery (SCR-17).
 */
'use strict';

(function (global) {
  global.Convex = global.Convex || {};

  function mount(container) {
    var C = global.Convex;
    var dom = C.DOM;
    var h = dom.h;
    var PM = C.ProjectManager;
    var PG = C.ProcessingGraph;
    var AM = C.AudioMixer;

    var previewSession = C.Sessions.create('studio-preview', 'preview');
    var mixer = AM.createMixer();

    var ui = {
      playheadMs: 0,
      playing: false,
      pxPerSec: 60,
      snapEnabled: true,
      rippleDelete: false,
      selectedTrackId: null,
      selectedClipId: null,
      inspectorTab: 'effects', // details | effects | mixer
      modalOpen: false,
      rafId: null,
      lastTickTime: 0
    };

    var mediaPool = new Map(); // sourceId -> { el, url }
    var waveformCache = new Map(); // fingerprint -> { status, peaks, durationMs }
    var filmstripCache = new Map(); // fingerprint -> { status, frames, durationMs }
    var bannerArea = h('div');
    var topBar = h('div', { className: 'cxd-topbar' });
    var binBody = h('div', { className: 'cxd-pane-body' });
    var previewCanvas = h('canvas', { className: 'cxd-preview-canvas', width: '640', height: '360' });
    var previewBar = h('div', { className: 'cxd-preview-bar' });
    var tlTools = h('div', { className: 'cxd-tl-tools' });
    var rulerWrap = h('div', { className: 'cxd-ruler-wrap' });
    var timelineBody = h('div', { className: 'cxd-tracks' });
    var inspectorTabs = h('div', { className: 'cxd-tabs', role: 'tablist' });
    var inspectorBody = h('div', { className: 'cxd-pane-body' });
    var modalHost = h('div');

    previewSession.setPauseHook(function () {
      stopPreview();
    });

    function clearMediaPool() {
      mediaPool.forEach(function (entry) {
        try { entry.el.pause(); entry.el.removeAttribute('src'); } catch (_) {}
        previewSession.revokeUrl(entry.url);
      });
      mediaPool.clear();
    }

    function ensureMediaForSource(src) {
      if (!src || !C.LibraryStore) return null;
      if (mediaPool.has(src.id)) return mediaPool.get(src.id);
      var rec = C.LibraryStore.getSnapshot().records.find(function (r) { return r.fingerprint === src.fingerprint; });
      var file = rec ? C.LibraryStore.getSessionFile(rec.id) : null;
      if (!file) return null;

      var url = previewSession.registerUrl(URL.createObjectURL(file));
      var el = document.createElement(src.kind === 'audio' ? 'audio' : 'video');
      el.preload = 'auto';
      el.muted = src.kind !== 'audio'; // audio elements route through Web Audio Mixer
      el.src = url;
      var entry = { el: el, url: url };
      mediaPool.set(src.id, entry);
      return entry;
    }

    function getSourceFile(srcObj) {
      if (!srcObj || !C.LibraryStore) return null;
      var rec = C.LibraryStore.getSnapshot().records.find(function (r) { return r.fingerprint === srcObj.fingerprint; });
      return rec ? C.LibraryStore.getSessionFile(rec.id) : null;
    }

    function requestWaveform(srcObj) {
      if (!srcObj || !srcObj.fingerprint) return { status: 'none', peaks: null, durationMs: 0 };
      var fp = srcObj.fingerprint;
      if (waveformCache.has(fp)) return waveformCache.get(fp);
      var file = getSourceFile(srcObj);
      if (!file) return { status: 'none', peaks: null, durationMs: 0 };

      var entry = { status: 'loading', peaks: null, durationMs: 0 };
      waveformCache.set(fp, entry);

      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx || !file.arrayBuffer) {
        entry.status = 'none';
        return entry;
      }

      file.arrayBuffer().then(function (buf) {
        var ctx = new AudioCtx();
        return ctx.decodeAudioData(buf).then(function (audioBuf) {
          try { ctx.close(); } catch (_) {}
          var buckets = 1024;
          var peaks = new Float32Array(buckets);
          var len = audioBuf.length;
          var chCount = audioBuf.numberOfChannels || 1;
          var step = Math.max(1, Math.floor(len / buckets));
          var channels = [];
          for (var ch = 0; ch < chCount; ch++) channels.push(audioBuf.getChannelData(ch));

          for (var b = 0; b < buckets; b++) {
            var start = b * step;
            var end = Math.min(len, start + step);
            var maxVal = 0;
            var stride = Math.max(1, Math.floor((end - start) / 32));
            for (var i = start; i < end; i += stride) {
              var sum = 0;
              for (var c = 0; c < chCount; c++) sum += Math.abs(channels[c][i] || 0);
              var avg = sum / chCount;
              if (avg > maxVal) maxVal = avg;
            }
            peaks[b] = Math.min(1, maxVal);
          }

          entry.status = 'ready';
          entry.peaks = peaks;
          entry.durationMs = Math.round((audioBuf.duration || 0) * 1000);
          renderTimeline(PM.getState());
        }, function () {
          try { ctx.close(); } catch (_) {}
          entry.status = 'none';
          renderTimeline(PM.getState());
        });
      }).catch(function () {
        entry.status = 'none';
      });

      return entry;
    }

    function requestFilmstrip(srcObj) {
      if (!srcObj || srcObj.kind !== 'video' || !srcObj.fingerprint) return { status: 'none', frames: [], durationMs: 0 };
      var fp = srcObj.fingerprint;
      if (filmstripCache.has(fp)) return filmstripCache.get(fp);
      var file = getSourceFile(srcObj);
      if (!file) return { status: 'none', frames: [], durationMs: 0 };

      var entry = { status: 'loading', frames: [], durationMs: 0 };
      filmstripCache.set(fp, entry);

      var url = URL.createObjectURL(file);
      var v = document.createElement('video');
      v.muted = true;
      v.preload = 'auto';
      v.playsInline = true;
      v.src = url;

      var cleanup = function () {
        try { v.removeAttribute('src'); v.load(); } catch (_) {}
        try { URL.revokeObjectURL(url); } catch (_) {}
      };

      v.addEventListener('error', function () {
        entry.status = 'none';
        cleanup();
        renderTimeline(PM.getState());
      }, { once: true });

      v.addEventListener('loadedmetadata', function () {
        var dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 4;
        entry.durationMs = Math.round(dur * 1000);
        var samplePoints = [0.08, 0.28, 0.5, 0.72, 0.9];
        var idx = 0;

        function captureNext() {
          if (idx >= samplePoints.length) {
            entry.status = entry.frames.length > 0 ? 'ready' : 'none';
            cleanup();
            renderTimeline(PM.getState());
            return;
          }
          v.currentTime = Math.min(Math.max(0.05, dur * samplePoints[idx]), Math.max(0.05, dur - 0.05));
        }

        v.addEventListener('seeked', function () {
          try {
            var thumb = document.createElement('canvas');
            thumb.width = 96;
            thumb.height = 54;
            var tctx = thumb.getContext('2d');
            tctx.drawImage(v, 0, 0, thumb.width, thumb.height);
            entry.frames.push(thumb);
          } catch (_) {}
          idx += 1;
          captureNext();
        });

        captureNext();
      }, { once: true });

      return entry;
    }

    function drawWaveformCanvas(canvas, wfEntry, clip, widthPx, heightPx, muted) {
      var w = Math.max(1, Math.round(widthPx));
      var hPx = Math.max(1, Math.round(heightPx));
      canvas.width = w;
      canvas.height = hPx;
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, hPx);

      var mid = hPx / 2;
      ctx.strokeStyle = muted ? 'rgba(139, 153, 171, 0.22)' : 'rgba(34, 184, 245, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();

      if (!wfEntry || wfEntry.status !== 'ready' || !wfEntry.peaks || !wfEntry.peaks.length) return;

      var peaks = wfEntry.peaks;
      var totalMs = wfEntry.durationMs || clip.durationMs || 4000;
      var startRatio = Math.max(0, Math.min(1, (clip.inMs || 0) / totalMs));
      var endRatio = Math.max(startRatio + 0.001, Math.min(1, ((clip.inMs || 0) + clip.durationMs) / totalMs));

      var barStep = 3;
      ctx.fillStyle = muted ? 'rgba(139, 153, 171, 0.45)' : 'rgba(34, 184, 245, 0.8)';
      for (var x = 0; x < w; x += barStep) {
        var t = startRatio + (x / w) * (endRatio - startRatio);
        var pIdx = Math.min(peaks.length - 1, Math.max(0, Math.floor(t * peaks.length)));
        var amp = peaks[pIdx];
        var barH = Math.max(2, amp * (hPx - 4));
        ctx.fillRect(x, mid - barH / 2, 2, barH);
      }
    }

    function drawFilmstripCanvas(canvas, fsEntry, widthPx, heightPx) {
      var w = Math.max(1, Math.round(widthPx));
      var hPx = Math.max(1, Math.round(heightPx));
      canvas.width = w;
      canvas.height = hPx;
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, hPx);

      if (!fsEntry || fsEntry.status !== 'ready' || !fsEntry.frames.length) return;
      var tileW = Math.max(48, Math.round(hPx * (16 / 9)));
      var count = Math.max(1, Math.ceil(w / tileW));
      for (var i = 0; i < count; i++) {
        var frame = fsEntry.frames[Math.min(fsEntry.frames.length - 1, Math.floor((i / count) * fsEntry.frames.length))];
        ctx.drawImage(frame, i * tileW, 0, tileW, hPx);
      }
      var grad = ctx.createLinearGradient(0, 0, 0, hPx);
      grad.addColorStop(0, 'rgba(7, 10, 15, 0.72)');
      grad.addColorStop(0.55, 'rgba(7, 10, 15, 0.18)');
      grad.addColorStop(1, 'rgba(7, 10, 15, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, hPx);
    }

    function getPreviewDimensions() {
      var q = C.Storage ? C.Storage.getSnapshot().previewQuality : 'balanced';
      if (q === 'fast') return { w: 426, h: 240 };
      if (q === 'full') return { w: 1280, h: 720 };
      return { w: 640, h: 360 };
    }

    function renderPreviewFrame() {
      var state = PM.getState();
      var proj = state.activeProject;
      if (!proj) return;
      var graph = PG.compileProjectGraph(proj);
      var dims = getPreviewDimensions();
      if (previewCanvas.width !== dims.w || previewCanvas.height !== dims.h) {
        previewCanvas.width = dims.w;
        previewCanvas.height = dims.h;
      }

      var ctx = previewCanvas.getContext('2d');
      ctx.fillStyle = '#070a0f';
      ctx.fillRect(0, 0, dims.w, dims.h);

      var drawnAny = false;
      graph.tracks.forEach(function (trk) {
        if (trk.kind !== 'video' || !trk.visible || trk.muted) return;
        for (var i = 0; i < trk.clips.length; i++) {
          var c = trk.clips[i];
          if (ui.playheadMs >= c.startMs && ui.playheadMs <= c.startMs + c.durationMs) {
            var localMs = ui.playheadMs - c.startMs;
            var tx = PG.buildCanvasFilterString(c, localMs);
            var srcObj = proj.sources.find(function (s) { return s.id === c.sourceId; });
            var media = ensureMediaForSource(srcObj);

            ctx.save();
            ctx.globalAlpha = tx.opacity;
            ctx.filter = tx.filter;
            ctx.translate(dims.w / 2 + (tx.offsetX * dims.w / 1920), dims.h / 2 + (tx.offsetY * dims.h / 1080));
            ctx.rotate(tx.rotationRad);
            ctx.scale(tx.scale, tx.scale);

            if (media && media.el.readyState >= 2 && media.el.videoWidth > 0) {
              var targetSec = (c.inMs + localMs) / 1000;
              if (!ui.playing && Math.abs(media.el.currentTime - targetSec) > 0.08) {
                media.el.currentTime = targetSec;
              }
              ctx.drawImage(media.el, -dims.w / 2, -dims.h / 2, dims.w, dims.h);
            } else {
              // Clean offline/placeholder frame card using exact clip transform
              ctx.fillStyle = '#131b26';
              ctx.fillRect(-dims.w * 0.42, -dims.h * 0.36, dims.w * 0.84, dims.h * 0.72);
              ctx.strokeStyle = '#22b8f5';
              ctx.lineWidth = 2;
              ctx.strokeRect(-dims.w * 0.42, -dims.h * 0.36, dims.w * 0.84, dims.h * 0.72);
              ctx.fillStyle = '#e6ecf2';
              ctx.font = '600 16px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(c.name, 0, -6);
              ctx.fillStyle = '#8b99ab';
              ctx.font = '12px monospace';
              ctx.fillText(media ? 'Loading frame...' : 'Source offline — frame preview', 0, 18);
            }
            ctx.restore();
            drawnAny = true;
          }
        }
      });

      if (!drawnAny) {
        ctx.fillStyle = '#8b99ab';
        ctx.font = '13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No video clip at ' + PG.formatTimecode(ui.playheadMs, proj.settings.fpsNum, proj.settings.fpsDen), dims.w / 2, dims.h / 2);
      }

      if (graph.missingNodes.length > 0) {
        ctx.fillStyle = '#e07b42';
        ctx.font = '11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Missing effect nodes: ' + graph.missingNodes.length, 10, 20);
      }

      updatePreviewBar(proj);
    }

    function stepLoop(ts) {
      if (!ui.playing) return;
      var state = PM.getState();
      var proj = state.activeProject;
      if (!proj) { stopPreview(); return; }
      var graph = PG.compileProjectGraph(proj);
      var dt = ui.lastTickTime ? (ts - ui.lastTickTime) : 16;
      ui.lastTickTime = ts;
      ui.playheadMs += dt;
      if (ui.playheadMs >= graph.durationMs) {
        ui.playheadMs = graph.durationMs;
        stopPreview();
      } else {
        syncAudioPlayback(proj);
        renderPreviewFrame();
        updatePlayheadElements();
        updateMixerMeters(proj);
        ui.rafId = requestAnimationFrame(stepLoop);
      }
    }

    function syncAudioPlayback(proj) {
      if (!proj || !ui.playing) return;
      proj.tracks.forEach(function (trk) {
        if (trk.kind !== 'audio') return;
        for (var i = 0; i < trk.clips.length; i++) {
          var c = trk.clips[i];
          var srcObj = proj.sources.find(function (s) { return s.id === c.sourceId; });
          var media = ensureMediaForSource(srcObj);
          if (!media) continue;
          if (ui.playheadMs >= c.startMs && ui.playheadMs < c.startMs + c.durationMs) {
            mixer.connectMediaElement(media.el, trk.id);
            var targetSec = ((c.inMs || 0) + (ui.playheadMs - c.startMs)) / 1000;
            if (Math.abs(media.el.currentTime - targetSec) > 0.25) {
              try { media.el.currentTime = targetSec; } catch (_) {}
            }
            if (media.el.paused) {
              media.el.play().catch(function () {});
            }
          } else if (!media.el.paused) {
            try { media.el.pause(); } catch (_) {}
          }
        }
      });
    }

    function startPreview() {
      if (ui.playing) return;
      ui.playing = true;
      ui.lastTickTime = 0;
      mixer.resume();
      var proj = PM.getState().activeProject;
      if (proj) {
        mixer.applyGraph(PG.compileProjectGraph(proj));
        syncAudioPlayback(proj);
      }
      ui.rafId = requestAnimationFrame(stepLoop);
      updatePreviewBar(proj);
    }

    function stopPreview() {
      ui.playing = false;
      if (ui.rafId) { cancelAnimationFrame(ui.rafId); ui.rafId = null; }
      mediaPool.forEach(function (entry) { try { entry.el.pause(); } catch (_) {} });
      renderPreviewFrame();
    }

    function seekTo(ms) {
      ui.playheadMs = Math.max(0, Math.round(ms));
      renderPreviewFrame();
      updatePlayheadElements();
    }

    function stepFrames(deltaFrames) {
      var proj = PM.getState().activeProject;
      if (!proj) return;
      var frameMs = PG.framesToMs(1, proj.settings.fpsNum, proj.settings.fpsDen);
      seekTo(ui.playheadMs + deltaFrames * frameMs);
    }

    function updatePlayheadElements() {
      var x = (ui.playheadMs / 1000) * ui.pxPerSec;
      var lines = timelineBody.querySelectorAll('.cxd-playhead-line');
      for (var i = 0; i < lines.length; i++) lines[i].style.left = x + 'px';
      var rLine = rulerWrap.querySelector('.cxd-playhead-line');
      if (rLine) rLine.style.left = x + 'px';
    }

    function updatePreviewBar(proj) {
      if (!proj) return;
      previewBar.textContent = '';
      var s = proj.settings;
      previewBar.appendChild(h('div', { className: 'cxd-bar-group' }, [
        h('button', { type: 'button', className: 'cx-btn', text: '◀ 1f', onclick: function () { stepFrames(-1); } }),
        h('button', { type: 'button', className: 'cx-btn cx-btn-primary', text: ui.playing ? 'Pause' : 'Play', onclick: function () { if (ui.playing) stopPreview(); else startPreview(); } }),
        h('button', { type: 'button', className: 'cx-btn', text: '1f ▶', onclick: function () { stepFrames(1); } }),
        h('span', { className: 'cxd-tc', text: PG.formatTimecode(ui.playheadMs, s.fpsNum, s.fpsDen) })
      ]));
      var qLabel = C.Storage ? C.Storage.getSnapshot().previewQuality : 'balanced';
      previewBar.appendChild(h('div', { className: 'cxd-bar-group' }, [
        h('span', { className: 'cx-badge', text: 'Preview: ' + qLabel }),
        h('span', { className: 'cx-badge', text: 'SDR 8-bit' })
      ]));
    }

    function updateMixerMeters(proj) {
      if (ui.inspectorTab !== 'mixer' || !proj) return;
      var audioIds = proj.tracks.filter(function (t) { return t.kind === 'audio'; }).map(function (t) { return t.id; });
      var meters = mixer.sampleMeters(audioIds);
      var fills = inspectorBody.querySelectorAll('[data-meter-id]');
      for (var i = 0; i < fills.length; i++) {
        var id = fills[i].dataset.meterId;
        var m = id === 'master' ? meters.master : (id === 'busA' ? meters.busA : meters.tracks[id]);
        if (m) {
          fills[i].style.width = AM.dbToPercent(m.peakDb) + '%';
          fills[i].dataset.clip = String(m.clipping);
          var txtEl = inspectorBody.querySelector('[data-meter-readout="' + id + '"]');
          if (txtEl) {
            txtEl.textContent = 'Pk ' + (m.peakDb <= -90 ? '-∞' : m.peakDb.toFixed(1)) + ' · RMS ' + (m.rmsDb <= -90 ? '-∞' : m.rmsDb.toFixed(1)) + ' · LUFS ' + (m.lufs <= -90 ? '-∞' : m.lufs.toFixed(1));
          }
        }
      }
    }

    function getSelectedClip(proj) {
      if (!proj || !ui.selectedClipId) return null;
      for (var i = 0; i < proj.tracks.length; i++) {
        var c = proj.tracks[i].clips.find(function (x) { return x.id === ui.selectedClipId; });
        if (c) return { track: proj.tracks[i], clip: c };
      }
      return null;
    }

    function downloadBlob(blob, filename) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function renderBanners(state) {
      bannerArea.textContent = '';
      if (state.recoveryCandidate) {
        var rc = state.recoveryCandidate;
        bannerArea.appendChild(h('div', { className: 'cxd-banner', role: 'alert', dataset: { kind: 'recovery' } }, [
          h('div', { className: 'cxd-banner-text' }, [
            h('strong', { text: 'Recovered unsaved work detected' }),
            h('span', { text: '"' + rc.label + '" from ' + new Date(rc.savedAt).toLocaleTimeString() + ' (base rev ' + rc.baseRevision + '). Your committed save remains intact.' })
          ]),
          h('div', { className: 'cxd-bar-group' }, [
            h('button', { type: 'button', className: 'cx-btn cx-btn-primary', text: 'Restore Recovered Work', onclick: function () { PM.restoreRecoveredWork(); } }),
            h('button', { type: 'button', className: 'cx-btn', text: 'Discard Recovery', onclick: function () { PM.discardRecoveredWork(); } })
          ])
        ]));
      }
      if (state.conflictState) {
        var cs = state.conflictState;
        bannerArea.appendChild(h('div', { className: 'cxd-banner', role: 'alert', dataset: { kind: 'conflict' } }, [
          h('div', { className: 'cxd-banner-text' }, [
            h('strong', { text: 'Project updated in another Convex window (rev ' + cs.peerRevision + ')' }),
            h('span', { text: 'Choose how to reconcile without silently overwriting either copy.' })
          ]),
          h('div', { className: 'cxd-bar-group' }, [
            h('button', { type: 'button', className: 'cx-btn cx-btn-primary', text: 'Reload Latest', onclick: function () { PM.reloadFromStorage(); } }),
            h('button', { type: 'button', className: 'cx-btn', text: 'Save as Copy', onclick: function () { PM.saveAsCopy(); } }),
            h('button', { type: 'button', className: 'cx-btn cx-btn-ghost', text: 'Keep Working', onclick: function () { state.conflictState = null; render(); } })
          ])
        ]));
      }
    }

    function renderTopBar(state) {
      topBar.textContent = '';
      var proj = state.activeProject;
      var projSel = h('select', {
        className: 'cx-select',
        'aria-label': 'Active project',
        onchange: function (e) {
          var nextId = e.target.value;
          clearMediaPool();
          PM.saveNow().then(function () { PM.openProject(nextId); });
        }
      }, state.projects.map(function (p) {
        var o = h('option', { value: p.id, text: p.name + ' (rev ' + p.revision + ')' });
        if (proj && p.id === proj.id) o.selected = true;
        return o;
      }));

      var importInput = h('input', {
        type: 'file',
        accept: '.json,.zip,.convex.json,.convex.zip',
        onchange: function (e) {
          var f = e.target.files && e.target.files[0];
          e.target.value = '';
          if (!f) return;
          PM.importPortableFile(f).then(function (res) {
            if (!res.ok) C.Notifications.push({ level: 'error', title: 'Project import failed', message: res.error, category: 'validation' });
            else C.Notifications.push({ level: 'success', title: 'Project imported', message: res.project.name });
          });
        }
      });

      var curIdx = state.projects.findIndex(function (p) { return proj && p.id === proj.id; });
      topBar.appendChild(h('div', { className: 'cxd-bar-group' }, [
        h('button', {
          type: 'button',
          className: 'cx-btn cx-btn-icon',
          'aria-label': 'Previous project',
          title: 'Previous project',
          disabled: curIdx <= 0,
          text: '<',
          onclick: function () {
            if (curIdx > 0) {
              clearMediaPool();
              PM.saveNow().then(function () { PM.openProject(state.projects[curIdx - 1].id); });
            }
          }
        }),
        projSel,
        h('button', {
          type: 'button',
          className: 'cx-btn cx-btn-icon',
          'aria-label': 'Next project',
          title: 'Next project',
          disabled: curIdx < 0 || curIdx >= state.projects.length - 1,
          text: '>',
          onclick: function () {
            if (curIdx >= 0 && curIdx < state.projects.length - 1) {
              clearMediaPool();
              PM.saveNow().then(function () { PM.openProject(state.projects[curIdx + 1].id); });
            }
          }
        }),
        h('button', { type: 'button', className: 'cx-btn', text: 'New Project', onclick: function () { clearMediaPool(); PM.saveNow().then(function () { PM.createProject('Project ' + (state.projects.length + 1)); }); } }),
        h('button', { type: 'button', className: 'cx-btn', text: 'Properties & Relink', onclick: function () { ui.modalOpen = true; renderModal(); } })
      ]));

      topBar.appendChild(h('div', { className: 'cxd-bar-group' }, [
        h('button', { type: 'button', className: 'cx-btn', disabled: !state.canUndo, text: 'Undo' + (state.undoCount ? ' (' + state.undoCount + ')' : ''), onclick: function () { PM.undo(); } }),
        h('button', { type: 'button', className: 'cx-btn', disabled: !state.canRedo, text: 'Redo' + (state.redoCount ? ' (' + state.redoCount + ')' : ''), onclick: function () { PM.redo(); } }),
        h('button', { type: 'button', className: 'cx-btn cx-btn-primary', text: 'Save', onclick: function () { PM.saveNow(); } }),
        h('button', {
          type: 'button', className: 'cx-btn cx-btn-primary', text: 'Export',
          onclick: function () {
            if (C.ExportView) {
              C.ExportView.openExportModal(modalHost, {
                onOpenInPlayer: function (file) {
                  if (C.App && C.App.player) {
                    C.App.player.loadFiles([file], { replaceQueue: true });
                    C.App.switchView('player');
                  }
                }
              });
            }
          }
        }),
        h('button', {
          type: 'button', className: 'cx-btn', text: 'Export ZIP',
          onclick: function () {
            PM.exportPortableZip(false).then(function (b) {
              if (b && proj) downloadBlob(b, proj.name.replace(/[^a-zA-Z0-9._-]/g, '_') + '.convex.zip');
            });
          }
        }),
        h('label', { className: 'cx-btn cx-file-label' }, [h('span', { text: 'Import' }), importInput])
      ]));
    }

    function renderBin(state) {
      binBody.textContent = '';
      var proj = state.activeProject;
      if (!proj) return;
      if (proj.sources.length === 0) {
        binBody.appendChild(h('p', { className: 'cx-empty-note', text: 'No media in this project yet. Add items from your Media Library below.' }));
      } else {
        proj.sources.forEach(function (src) {
          var available = PM.isSourceAvailableInSession(src);
          var relinkInput = h('input', {
            type: 'file',
            onchange: function (e) {
              var f = e.target.files && e.target.files[0];
              e.target.value = '';
              if (f) PM.relinkSource(src.id, f);
            }
          });
          binBody.appendChild(h('div', { className: 'cxd-source-card', dataset: { missing: String(!available) } }, [
            h('div', { className: 'cxd-source-top' }, [
              h('span', { className: 'cxd-source-name', text: src.name }),
              h('span', { className: available ? 'cx-badge cx-badge-success' : 'cx-badge cx-badge-caution', text: available ? 'Online' : 'Missing' })
            ]),
            !available ? h('label', { className: 'cx-btn cx-file-label', style: 'min-height:24px; font-size:11px;' }, [h('span', { text: 'Relink File' }), relinkInput]) : null
          ]));
        });
      }

      if (C.LibraryStore) {
        var libItems = C.LibraryStore.getSnapshot().records.filter(function (r) { return r.overall !== 'unsupported'; });
        if (libItems.length > 0) {
          binBody.appendChild(h('div', { className: 'cxl-side-heading', text: 'Add from Media Library', style: 'margin-top:8px;' }));
          libItems.slice(0, 12).forEach(function (rec) {
            binBody.appendChild(h('button', {
              type: 'button', className: 'cx-btn', style: 'justify-content:flex-start; text-align:left; font-size:12px;',
              text: '+ ' + rec.name,
              onclick: function () { PM.addMediaFromLibrary(rec); }
            }));
          });
        }
      }
    }

    function renderTimeline(state) {
      var proj = state.activeProject;
      if (!proj) return;
      var graph = PG.compileProjectGraph(proj);
      var sel = getSelectedClip(proj);

      // Timeline toolbar (SCR-08)
      tlTools.textContent = '';
      tlTools.appendChild(h('div', { className: 'cxd-bar-group' }, [
        h('button', {
          type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11.5px;', text: '+ Video Track',
          onclick: function () {
            PM.executeCommand('Add video track', function (p) {
              var n = p.tracks.filter(function (t) { return t.kind === 'video'; }).length + 1;
              p.tracks.unshift({ id: 'trk_v' + Date.now().toString(36), name: 'V' + n, kind: 'video', muted: false, solo: false, locked: false, visible: true, clips: [] });
            });
          }
        }),
        h('button', {
          type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11.5px;', text: '+ Audio Track',
          onclick: function () {
            PM.executeCommand('Add audio track', function (p) {
              var n = p.tracks.filter(function (t) { return t.kind === 'audio'; }).length + 1;
              p.tracks.push({ id: 'trk_a' + Date.now().toString(36), name: 'A' + n, kind: 'audio', muted: false, solo: false, locked: false, visible: true, gain: 1, pan: 0, sendBusA: 0, clips: [] });
            });
          }
        }),
        h('button', {
          type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11.5px;',
          disabled: !sel || sel.track.locked,
          text: 'Split at Playhead',
          onclick: function () {
            if (!sel) return;
            PM.executeCommand('Split clip', function (p) {
              var trk = p.tracks.find(function (t) { return t.id === sel.track.id; });
              var idx = trk.clips.findIndex(function (c) { return c.id === sel.clip.id; });
              if (idx === -1) return;
              var c = trk.clips[idx];
              if (ui.playheadMs <= c.startMs + 100 || ui.playheadMs >= c.startMs + c.durationMs - 100) {
                throw new Error('Move playhead inside the selected clip to split.');
              }
              var leftDur = ui.playheadMs - c.startMs;
              var rightClip = JSON.parse(JSON.stringify(c));
              rightClip.id = 'clp_' + Date.now().toString(36) + '_r';
              rightClip.startMs = ui.playheadMs;
              rightClip.inMs = (c.inMs || 0) + leftDur;
              rightClip.durationMs = c.durationMs - leftDur;
              c.durationMs = leftDur;
              trk.clips.splice(idx + 1, 0, rightClip);
            });
          }
        }),
        h('button', {
          type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11.5px;',
          disabled: !sel || sel.track.locked,
          text: ui.rippleDelete ? 'Ripple Delete' : 'Delete Clip',
          onclick: function () {
            if (!sel) return;
            PM.executeCommand(ui.rippleDelete ? 'Ripple delete clip' : 'Delete clip', function (p) {
              var trk = p.tracks.find(function (t) { return t.id === sel.track.id; });
              var idx = trk.clips.findIndex(function (c) { return c.id === sel.clip.id; });
              if (idx === -1) return;
              var removed = trk.clips.splice(idx, 1)[0];
              if (ui.rippleDelete) {
                trk.clips.forEach(function (other) {
                  if (other.startMs > removed.startMs) other.startMs = Math.max(0, other.startMs - removed.durationMs);
                });
              }
            }).then(function () { ui.selectedClipId = null; });
          }
        }),
        h('button', {
          type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11.5px;',
          text: '+ Marker',
          onclick: function () {
            PM.executeCommand('Add marker', function (p) {
              p.markers = p.markers || [];
              p.markers.push({ id: 'mk_' + Date.now().toString(36), timeMs: ui.playheadMs, label: 'M' + (p.markers.length + 1) });
            });
          }
        })
      ]));

      tlTools.appendChild(h('div', { className: 'cxd-bar-group' }, [
        h('label', { className: 'cx-switch', style: 'font-size:11.5px;' }, [
          h('input', { type: 'checkbox', checked: ui.snapEnabled, onchange: function (e) { ui.snapEnabled = e.target.checked; } }),
          h('span', { text: 'Snap' })
        ]),
        h('label', { className: 'cx-switch', style: 'font-size:11.5px;' }, [
          h('input', { type: 'checkbox', checked: ui.rippleDelete, onchange: function (e) { ui.rippleDelete = e.target.checked; renderTimeline(PM.getState()); } }),
          h('span', { text: 'Ripple' })
        ]),
        h('input', {
          type: 'range', className: 'cx-range', min: '25', max: '140', step: '5', value: String(ui.pxPerSec),
          style: 'width:80px;', 'aria-label': 'Timeline zoom',
          oninput: function (e) { ui.pxPerSec = parseInt(e.target.value, 10); renderTimeline(PM.getState()); }
        })
      ]));

      // Unified ruler with ms + frame timecode + markers
      rulerWrap.textContent = '';
      var ruler = h('div', { className: 'cxd-ruler' });
      var totalSec = Math.ceil(graph.durationMs / 1000) + 2;
      for (var s = 0; s <= totalSec; s++) {
        ruler.appendChild(h('div', { className: 'cxd-tick', style: 'left:' + (s * ui.pxPerSec) + 'px;', text: s + 's' }));
      }
      (proj.markers || []).forEach(function (mk) {
        ruler.appendChild(h('button', {
          type: 'button', className: 'cxd-marker',
          style: 'left:' + ((mk.timeMs / 1000) * ui.pxPerSec) + 'px;',
          title: mk.label + ' (' + (mk.timeMs / 1000).toFixed(2) + 's)',
          onclick: function (e) { e.stopPropagation(); seekTo(mk.timeMs); }
        }));
      });
      ruler.appendChild(h('div', { className: 'cxd-playhead-line', style: 'left:' + ((ui.playheadMs / 1000) * ui.pxPerSec) + 'px;' }));
      ruler.addEventListener('click', function (e) {
        var rect = ruler.getBoundingClientRect();
        var ms = ((e.clientX - rect.left) / ui.pxPerSec) * 1000;
        if (ui.snapEnabled) ms = PG.snapMs(ms, 250, []);
        seekTo(ms);
      });
      rulerWrap.appendChild(h('div', { className: 'cxd-ruler-label', text: 'Ruler · ' + proj.settings.fpsNum + '/' + proj.settings.fpsDen + 'fps' }));
      rulerWrap.appendChild(ruler);

      // Tracks & Clips
      timelineBody.textContent = '';
      proj.tracks.forEach(function (trk) {
        var flags = h('div', { className: 'cxd-track-flags' }, [
          h('button', {
            type: 'button', className: 'cxd-flag-btn', dataset: { flag: 'mute' },
            'aria-pressed': String(Boolean(trk.muted)), text: 'M', title: 'Mute track',
            onclick: function () { PM.executeCommand('Toggle mute ' + trk.name, function (p) { var t = p.tracks.find(function (x) { return x.id === trk.id; }); t.muted = !t.muted; }); }
          }),
          h('button', {
            type: 'button', className: 'cxd-flag-btn', dataset: { flag: 'solo' },
            'aria-pressed': String(Boolean(trk.solo)), text: 'S', title: 'Solo track',
            onclick: function () { PM.executeCommand('Toggle solo ' + trk.name, function (p) { var t = p.tracks.find(function (x) { return x.id === trk.id; }); t.solo = !t.solo; }); }
          }),
          h('button', {
            type: 'button', className: 'cxd-flag-btn', dataset: { flag: 'lock' },
            'aria-pressed': String(Boolean(trk.locked)), text: 'L', title: 'Lock track',
            onclick: function () { PM.executeCommand('Toggle lock ' + trk.name, function (p) { var t = p.tracks.find(function (x) { return x.id === trk.id; }); t.locked = !t.locked; }); }
          }),
          trk.kind === 'video' ? h('button', {
            type: 'button', className: 'cxd-flag-btn', dataset: { flag: 'vis' },
            'aria-pressed': String(trk.visible !== false), text: 'V', title: 'Toggle visibility',
            onclick: function () { PM.executeCommand('Toggle visibility ' + trk.name, function (p) { var t = p.tracks.find(function (x) { return x.id === trk.id; }); t.visible = t.visible === false; }); }
          }) : null
        ]);

        var lane = h('div', { className: 'cxd-track-lane' }, [
          h('div', { className: 'cxd-playhead-line', style: 'left:' + ((ui.playheadMs / 1000) * ui.pxPerSec) + 'px;' })
        ]);
        var trackHasAudio = trk.kind === 'audio';

        trk.clips.forEach(function (c) {
          var leftPx = (c.startMs / 1000) * ui.pxPerSec;
          var widthPx = Math.max(44, (c.durationMs / 1000) * ui.pxPerSec);
          var srcObj = proj.sources.find(function (s) { return s.id === c.sourceId; });
          var wf = requestWaveform(srcObj);

          if (trk.kind === 'video') {
            var fs = requestFilmstrip(srcObj);
            var hasClipAudio = wf.status === 'ready' || wf.status === 'loading';
            if (hasClipAudio) trackHasAudio = true;

            var filmCanvas = h('canvas', { className: 'cxd-clip-filmstrip', 'aria-hidden': 'true' });
            drawFilmstripCanvas(filmCanvas, fs, widthPx, 38);

            var vWaveCanvas = h('canvas', { className: 'cxd-clip-waveform', 'aria-hidden': 'true' });
            drawWaveformCanvas(vWaveCanvas, wf, c, widthPx, 24, Boolean(trk.muted));

            lane.appendChild(h('button', {
              type: 'button',
              className: 'cxd-clip cxd-clip-video',
              'aria-selected': String(ui.selectedClipId === c.id),
              style: 'left:' + leftPx + 'px; width:' + widthPx + 'px;',
              onclick: function () {
                ui.selectedTrackId = trk.id;
                ui.selectedClipId = c.id;
                renderTimeline(PM.getState());
                renderInspector(PM.getState());
              }
            }, [
              h('div', { className: 'cxd-clip-video-band' }, [
                filmCanvas,
                h('div', { className: 'cxd-clip-header' }, [
                  h('span', { className: 'cxd-clip-title', text: c.name }),
                  h('span', { className: 'cxd-clip-meta', text: (hasClipAudio ? 'V+A · ' : 'VID · ') + (c.durationMs / 1000).toFixed(1) + 's' })
                ])
              ]),
              h('div', { className: 'cxd-clip-audio-band' }, [
                vWaveCanvas,
                wf.status === 'none' ? h('span', { className: 'cxd-clip-no-audio', text: 'No audio' }) : null
              ])
            ]));
          } else {
            var aWaveCanvas = h('canvas', { className: 'cxd-clip-waveform', 'aria-hidden': 'true' });
            drawWaveformCanvas(aWaveCanvas, wf, c, widthPx, 48, Boolean(trk.muted));

            lane.appendChild(h('button', {
              type: 'button',
              className: 'cxd-clip cxd-clip-audio',
              'aria-selected': String(ui.selectedClipId === c.id),
              style: 'left:' + leftPx + 'px; width:' + widthPx + 'px;',
              onclick: function () {
                ui.selectedTrackId = trk.id;
                ui.selectedClipId = c.id;
                renderTimeline(PM.getState());
                renderInspector(PM.getState());
              }
            }, [
              aWaveCanvas,
              h('div', { className: 'cxd-clip-header' }, [
                h('span', { className: 'cxd-clip-title', text: c.name }),
                h('span', { className: 'cxd-clip-meta', text: 'AUD · ' + (c.durationMs / 1000).toFixed(1) + 's' })
              ])
            ]));
          }
        });

        timelineBody.appendChild(h('div', { className: 'cxd-track', dataset: { kind: trk.kind } }, [
          h('div', { className: 'cxd-track-head' }, [
            h('div', { className: 'cxd-track-top' }, [
              h('span', { text: trk.name }),
              h('span', {
                className: 'cx-badge',
                title: trk.kind === 'audio' ? 'Audio track' : (trackHasAudio ? 'Video + Audio track' : 'Video track'),
                text: trk.kind === 'audio' ? 'AUD' : (trackHasAudio ? 'V+A' : 'VID')
              })
            ]),
            flags
          ]),
          lane
        ]));
      });
    }

    function renderInspector(state) {
      var proj = state.activeProject;
      if (!proj) return;

      inspectorTabs.textContent = '';
      [
        ['effects', 'Effects'],
        ['mixer', 'Audio Mixer'],
        ['details', 'Project']
      ].forEach(function (t) {
        inspectorTabs.appendChild(h('button', {
          type: 'button', className: 'cxd-tab', role: 'tab',
          'aria-selected': String(ui.inspectorTab === t[0]),
          text: t[1],
          onclick: function () { ui.inspectorTab = t[0]; renderInspector(PM.getState()); }
        }));
      });

      inspectorBody.textContent = '';

      if (ui.inspectorTab === 'details') {
        var s = proj.settings;
        [
          ['Project', proj.name],
          ['Revision', String(proj.revision)],
          ['Resolution', s.width + ' × ' + s.height],
          ['Timebase', s.fpsNum + '/' + s.fpsDen + ' fps'],
          ['Undo / Redo', state.undoCount + ' / ' + state.redoCount]
        ].forEach(function (kv) {
          inspectorBody.appendChild(h('div', { className: 'cxl-kv' }, [h('span', { text: kv[0] }), h('span', { text: kv[1] })]));
        });
        return;
      }

      if (ui.inspectorTab === 'mixer') {
        // SCR-09 Audio Mixer
        var grid = h('div', { className: 'cxd-mixer-grid' });
        var audioTracks = proj.tracks.filter(function (t) { return t.kind === 'audio'; });
        audioTracks.forEach(function (trk) {
          var gainPct = Math.round((trk.gain !== undefined ? trk.gain : 1) * 100);
          grid.appendChild(h('div', { className: 'cxd-strip' }, [
            h('div', { className: 'cxd-strip-head' }, [
              h('span', { text: trk.name }),
              h('div', { className: 'cxd-track-flags' }, [
                h('button', {
                  type: 'button', className: 'cxd-flag-btn', dataset: { flag: 'mute' },
                  'aria-pressed': String(Boolean(trk.muted)), text: 'M',
                  onclick: function () { PM.executeCommand('Mute ' + trk.name, function (p) { var t = p.tracks.find(function (x) { return x.id === trk.id; }); t.muted = !t.muted; }); }
                }),
                h('button', {
                  type: 'button', className: 'cxd-flag-btn', dataset: { flag: 'solo' },
                  'aria-pressed': String(Boolean(trk.solo)), text: 'S',
                  onclick: function () { PM.executeCommand('Solo ' + trk.name, function (p) { var t = p.tracks.find(function (x) { return x.id === trk.id; }); t.solo = !t.solo; }); }
                })
              ])
            ]),
            h('div', { className: 'cxd-meter-bar' }, [h('div', { className: 'cxd-meter-fill', dataset: { meterId: trk.id, clip: 'false' } })]),
            h('div', { className: 'cxd-meter-readout', dataset: { meterReadout: trk.id }, text: 'Pk -∞ · RMS -∞ · LUFS -∞' }),
            h('label', { className: 'cxd-param-row' }, [
              h('div', { className: 'cxd-param-top' }, [h('span', { text: 'Fader' }), h('span', { text: gainPct + '%' })]),
              h('input', {
                type: 'range', className: 'cx-range', min: '0', max: '1.5', step: '0.05',
                value: String(trk.gain !== undefined ? trk.gain : 1),
                onchange: function (e) {
                  var v = parseFloat(e.target.value);
                  PM.executeCommand('Track gain ' + trk.name, function (p) { p.tracks.find(function (x) { return x.id === trk.id; }).gain = v; });
                }
              })
            ]),
            h('label', { className: 'cxd-param-row' }, [
              h('div', { className: 'cxd-param-top' }, [h('span', { text: 'Pan' }), h('span', { text: (trk.pan || 0).toFixed(2) })]),
              h('input', {
                type: 'range', className: 'cx-range', min: '-1', max: '1', step: '0.05',
                value: String(trk.pan || 0),
                onchange: function (e) {
                  var v = parseFloat(e.target.value);
                  PM.executeCommand('Track pan ' + trk.name, function (p) { p.tracks.find(function (x) { return x.id === trk.id; }).pan = v; });
                }
              })
            ])
          ]));
        });

        // Master & Bus A strips
        [
          { id: 'busA', label: 'Bus A (Send)', val: proj.busAGain !== undefined ? proj.busAGain : 1, key: 'busAGain' },
          { id: 'master', label: 'Master Output', val: proj.masterGain !== undefined ? proj.masterGain : 1, key: 'masterGain' }
        ].forEach(function (bus) {
          grid.appendChild(h('div', { className: 'cxd-strip' }, [
            h('div', { className: 'cxd-strip-head' }, [h('span', { text: bus.label }), h('span', { className: 'cx-badge', text: Math.round(bus.val * 100) + '%' })]),
            h('div', { className: 'cxd-meter-bar' }, [h('div', { className: 'cxd-meter-fill', dataset: { meterId: bus.id, clip: 'false' } })]),
            h('div', { className: 'cxd-meter-readout', dataset: { meterReadout: bus.id }, text: 'Pk -∞ · RMS -∞ · LUFS -∞' }),
            h('input', {
              type: 'range', className: 'cx-range', min: '0', max: '1.5', step: '0.05', value: String(bus.val),
              onchange: function (e) {
                var v = parseFloat(e.target.value);
                PM.executeCommand('Adjust ' + bus.label, function (p) { p[bus.key] = v; });
              }
            })
          ]));
        });
        inspectorBody.appendChild(grid);
        return;
      }

      // SCR-10 Effects & Parameters
      var sel = getSelectedClip(proj);
      if (!sel) {
        inspectorBody.appendChild(h('p', { className: 'cx-empty-note', text: 'Select a clip on the timeline to trim, adjust keyframes, or add categorized effects.' }));
        return;
      }

      var clip = sel.clip;
      // Clip timing controls
      inspectorBody.appendChild(h('div', { className: 'cxd-fx-card' }, [
        h('strong', { text: clip.name }),
        h('div', { className: 'cxd-bar-group' }, [
          h('button', {
            type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11px;', text: '-0.5s Start',
            disabled: sel.track.locked || clip.startMs < 500,
            onclick: function () {
              PM.executeCommand('Move clip', function (p) {
                p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; }).startMs = Math.max(0, clip.startMs - 500);
              });
            }
          }),
          h('button', {
            type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11px;', text: '+0.5s Start',
            disabled: sel.track.locked,
            onclick: function () {
              PM.executeCommand('Move clip', function (p) {
                p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; }).startMs = clip.startMs + 500;
              });
            }
          }),
          h('button', {
            type: 'button', className: 'cx-btn', style: 'min-height:26px; font-size:11px;', text: '-0.5s Dur',
            disabled: sel.track.locked || clip.durationMs <= 600,
            onclick: function () {
              PM.executeCommand('Trim clip', function (p) {
                p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; }).durationMs = Math.max(500, clip.durationMs - 500);
              });
            }
          })
        ])
      ]));

      // Add effect dropdown organized by category
      var addFxSel = h('select', {
        className: 'cx-select',
        'aria-label': 'Add categorized effect',
        onchange: function (e) {
          var fxId = e.target.value;
          e.target.value = '';
          if (!fxId) return;
          PM.executeCommand('Add effect', function (p) {
            var target = p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; });
            target.effects = target.effects || [];
            target.effects.push({ id: fxId, enabled: true, params: {}, keyframes: {} });
          });
        }
      }, [h('option', { value: '', text: '+ Add Effect by Category...' })].concat(PG.EFFECT_CATALOG.map(function (ef) {
        return h('option', { value: ef.id, text: ef.category + ' · ' + ef.name });
      })));
      inspectorBody.appendChild(addFxSel);

      (clip.effects || []).forEach(function (fx, fxIdx) {
        var def = PG.EFFECT_CATALOG.find(function (d) { return d.id === fx.id; });
        var avail = PG.isEffectAvailable(def);
        var card = h('div', { className: 'cxd-fx-card', dataset: { disabled: String(!avail.ok) } }, [
          h('div', { className: 'cxd-strip-head' }, [
            h('span', { text: def ? def.name : fx.id }),
            h('button', {
              type: 'button', className: 'cx-btn cx-btn-ghost', style: 'min-height:24px; font-size:11px;', text: 'Remove',
              onclick: function () {
                PM.executeCommand('Remove effect', function (p) {
                  var target = p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; });
                  target.effects.splice(fxIdx, 1);
                });
              }
            })
          ])
        ]);

        if (!avail.ok) {
          card.appendChild(h('div', { className: 'cx-badge cx-badge-caution', text: 'Unavailable' }));
          card.appendChild(h('span', { style: 'font-size:11.5px; color:var(--cx-text-secondary);', text: avail.reason }));
        } else if (def) {
          var renderParam = function (pm) {
            var curVal = fx.params && fx.params[pm.key] !== undefined ? fx.params[pm.key] : pm.def;
            var kfCount = (fx.keyframes && Array.isArray(fx.keyframes[pm.key])) ? fx.keyframes[pm.key].length : 0;
            return h('div', { className: 'cxd-param-row' }, [
              h('div', { className: 'cxd-param-top' }, [
                h('span', { text: pm.label + ': ' + curVal + (kfCount ? ' (' + kfCount + ' kf)' : '') }),
                h('button', {
                  type: 'button', className: 'cx-btn cx-btn-ghost', style: 'min-height:20px; padding:1px 6px; font-size:10.5px;',
                  text: '+ Keyframe',
                  onclick: function () {
                    var localMs = Math.max(0, ui.playheadMs - clip.startMs);
                    PM.executeCommand('Add keyframe', function (p) {
                      var targetFx = p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; }).effects[fxIdx];
                      targetFx.keyframes = targetFx.keyframes || {};
                      targetFx.keyframes[pm.key] = targetFx.keyframes[pm.key] || [];
                      targetFx.keyframes[pm.key].push({ timeMs: localMs, value: Number(curVal) });
                    });
                  }
                })
              ]),
              h('input', {
                type: 'range', className: 'cx-range', min: String(pm.min), max: String(pm.max), step: String(pm.step), value: String(curVal),
                onchange: function (e) {
                  var v = parseFloat(e.target.value);
                  PM.executeCommand('Adjust ' + pm.label, function (p) {
                    var targetFx = p.tracks.find(function (t) { return t.id === sel.track.id; }).clips.find(function (c) { return c.id === clip.id; }).effects[fxIdx];
                    targetFx.params = targetFx.params || {};
                    targetFx.params[pm.key] = v;
                  });
                }
              })
            ]);
          };

          def.commonParams.forEach(function (pm) { card.appendChild(renderParam(pm)); });
          if (def.advancedParams.length > 0) {
            var advDetails = h('details', null, [
              h('summary', { style: 'font-size:11.5px; color:var(--cx-text-muted); cursor:pointer;', text: 'Advanced Parameters' })
            ].concat(def.advancedParams.map(renderParam)));
            card.appendChild(advDetails);
          }
        }
        inspectorBody.appendChild(card);
      });
    }

    function renderModal() {
      modalHost.textContent = '';
      if (!ui.modalOpen) return;
      var state = PM.getState();
      var proj = state.activeProject;
      if (!proj) return;

      var nameInp = h('input', { type: 'text', className: 'cx-input', value: proj.name });
      var descInp = h('input', { type: 'text', className: 'cx-input', value: proj.description || '' });
      var fpsSel = h('select', { className: 'cx-select' }, [
        ['24/1', '24 fps (24/1)'],
        ['24000/1001', '23.976 fps (24000/1001)'],
        ['30000/1001', '29.97 fps (30000/1001)'],
        ['30/1', '30 fps (30/1)'],
        ['60/1', '60 fps (60/1)']
      ].map(function (p) {
        var o = h('option', { value: p[0], text: p[1] });
        if ((proj.settings.fpsNum + '/' + proj.settings.fpsDen) === p[0]) o.selected = true;
        return o;
      }));

      var missingList = proj.sources.filter(function (s) { return !PM.isSourceAvailableInSession(s); });
      var modal = h('div', { className: 'cxd-modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Project Properties' }, [
        h('div', { className: 'cxd-modal' }, [
          h('div', { className: 'cxd-modal-head' }, [
            h('h2', { text: 'Project Properties & Missing Media' }),
            h('button', { type: 'button', className: 'cx-btn cx-btn-ghost', text: 'Close', onclick: function () { ui.modalOpen = false; renderModal(); } })
          ]),
          h('div', { className: 'cxd-modal-body' }, [
            h('div', { className: 'cxd-form-grid' }, [
              h('label', { className: 'cxd-field' }, [h('span', { text: 'Project Name' }), nameInp]),
              h('label', { className: 'cxd-field' }, [h('span', { text: 'Frame Rate (Rational Timebase)' }), fpsSel])
            ]),
            h('label', { className: 'cxd-field' }, [h('span', { text: 'Description' }), descInp]),
            h('div', { className: 'cxl-insp-section' }, [
              h('h3', { text: 'Missing / Unlinked Sources (' + missingList.length + ')' })
            ].concat(missingList.length === 0
              ? [h('span', { text: 'All project sources are linked in this session.', style: 'font-size:12.5px; color:var(--cx-text-muted);' })]
              : missingList.map(function (src) {
                  var inp = h('input', {
                    type: 'file',
                    onchange: function (e) {
                      var f = e.target.files && e.target.files[0];
                      e.target.value = '';
                      if (f) PM.relinkSource(src.id, f).then(function () { renderModal(); });
                    }
                  });
                  return h('div', { className: 'cxl-kv', style: 'align-items:center;' }, [
                    h('span', { text: src.name }),
                    h('label', { className: 'cx-btn cx-file-label', style: 'min-height:28px; font-size:12px;' }, [h('span', { text: 'Relink' }), inp])
                  ]);
                })
            ))
          ]),
          h('div', { className: 'cxd-modal-foot' }, [
            h('button', { type: 'button', className: 'cx-btn', text: 'Cancel', onclick: function () { ui.modalOpen = false; renderModal(); } }),
            h('button', {
              type: 'button', className: 'cx-btn cx-btn-primary', text: 'Apply Properties',
              onclick: function () {
                var parts = fpsSel.value.split('/');
                PM.executeCommand('Update properties', function (p) {
                  p.name = nameInp.value.trim() || p.name;
                  p.description = descInp.value.trim();
                  p.settings.fpsNum = parseInt(parts[0], 10) || 30;
                  p.settings.fpsDen = parseInt(parts[1], 10) || 1;
                }).then(function () { ui.modalOpen = false; renderModal(); });
              }
            })
          ])
        ])
      ]);
      modalHost.appendChild(modal);
    }

    function render() {
      var state = PM.getState();
      renderBanners(state);
      renderTopBar(state);
      renderBin(state);
      renderTimeline(state);
      renderInspector(state);
      renderPreviewFrame();
      if (ui.modalOpen) renderModal();
    }

    var previewStage = h('div', { className: 'cxd-preview-stage' }, [previewCanvas]);
    var workspace = h('div', { className: 'cxd-workspace' }, [
      h('aside', { className: 'cxd-bin', 'aria-label': 'Project Bin' }, [
        h('div', { className: 'cxd-pane-head', text: 'Project Bin' }),
        binBody
      ]),
      h('section', { className: 'cxd-preview', 'aria-label': 'Studio Preview' }, [previewStage, previewBar]),
      h('aside', { className: 'cxd-inspector', 'aria-label': 'Studio Inspector' }, [
        inspectorTabs,
        inspectorBody
      ]),
      h('section', { className: 'cxd-timeline', 'aria-label': 'Timeline' }, [
        tlTools,
        rulerWrap,
        timelineBody
      ])
    ]);

    var rootEl = h('div', { className: 'cxd-root' }, [topBar, bannerArea, workspace, modalHost]);
    container.textContent = '';
    container.appendChild(rootEl);

    PM.onChange(render);
    if (C.LibraryStore) C.LibraryStore.onChange(render);
    render();

    return {
      refresh: render,
      selectClip: function (clipId) { ui.selectedClipId = clipId; render(); },
      setInspectorTab: function (tab) { ui.inspectorTab = tab; renderInspector(PM.getState()); },
      openPropertiesModal: function () { ui.modalOpen = true; renderModal(); },
      openExportModal: function () {
        if (C.ExportView) C.ExportView.openExportModal(modalHost, {});
      },
      seekTo: seekTo,
      startPreview: startPreview,
      stopPreview: stopPreview
    };
  }

  global.Convex.StudioView = { mount: mount };
})(window);
