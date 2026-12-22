/**
 * PostNexa Tools — Video Compressor & MP4 to MP3 Converter
 * Uses lazy-loaded FFmpeg.wasm (single-thread core @0.12.6 — works without COOP/COEP headers).
 */
(function () {
  'use strict';

  var ffmpegInstance = null;

  async function getFFmpeg(onProgress) {
    if (ffmpegInstance) {
      ffmpegInstance._onProg = onProgress;
      return ffmpegInstance;
    }
    var [{ FFmpeg }, { toBlobURL }] = await Promise.all([
      import('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js'),
      import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js')
    ]);

    var ffmpeg = new FFmpeg();
    ffmpeg._onProg = onProgress;
    ffmpeg.on('progress', function (e) {
      if (ffmpeg._onProg && typeof e.progress === 'number') {
        ffmpeg._onProg(Math.max(0, Math.min(100, Math.round(e.progress * 100))));
      }
    });

    var coreBase = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
    await ffmpeg.load({
      coreURL: await toBlobURL(coreBase + '/ffmpeg-core.js', 'text/javascript'),
      wasmURL: await toBlobURL(coreBase + '/ffmpeg-core.wasm', 'application/wasm')
    });
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  }

  // ==========================================
  // 1. VIDEO COMPRESSOR
  // ==========================================
  function initVideoCompressor() {
    var dropzone = document.getElementById('vidCompDropzone');
    var fileInput = document.getElementById('vidCompFileInput');
    var controls = document.getElementById('vidCompControls');
    var infoEl = document.getElementById('vidCompInfo');
    var resSelect = document.getElementById('vidCompResSelect');
    var crfSelect = document.getElementById('vidCompQualitySelect');
    var runBtn = document.getElementById('vidCompActionBtn');
    var dlBtn = document.getElementById('vidCompDownloadBtn');
    var resetBtn = document.getElementById('vidCompResetBtn');
    var resultBox = document.getElementById('vidCompResultBox');
    var progressWrap = document.getElementById('vidCompProgressWrap');
    var progressBar = document.getElementById('vidCompProgressBar');
    var progressLabel = document.getElementById('vidCompProgressLabel');
    var errorEl = document.getElementById('vidCompError');

    if (!dropzone || !fileInput) return;

    var currentFile = null;
    var outBlob = null;

    async function handleFiles(files) {
      var file = files[0];
      if (!file) return;
      var sigOk = await PostNexaTools.validateFileSignature(file, ['mp4', 'webm']);
      if (!sigOk && !file.type.startsWith('video/')) {
        PostNexaTools.showError(errorEl, 'Please upload a valid MP4 or WebM video file.');
        return;
      }
      if (file.size > 150 * 1024 * 1024) {
        PostNexaTools.showError(errorEl, 'Video exceeds the 150MB browser memory limit.');
        return;
      }
      PostNexaTools.showError(errorEl, '');
      currentFile = file;
      outBlob = null;
      dlBtn.style.display = 'none';
      resultBox.style.display = 'none';
      infoEl.textContent = file.name + ' — Original size: ' + PostNexaTools.formatBytes(file.size);
      dropzone.style.display = 'none';
      controls.style.display = 'block';
    }

    PostNexaTools.bindDropzone({ dropzone: dropzone, input: fileInput, onFiles: handleFiles });

    runBtn.addEventListener('click', async function () {
      if (!currentFile) return;
      PostNexaTools.showError(errorEl, '');
      runBtn.disabled = true;
      PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 5, 'Loading FFmpeg WebAssembly (~31MB first run)...');

      try {
        var ffmpeg = await getFFmpeg(function (pct) {
          PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, Math.max(15, pct), 'Compressing video: ' + pct + '%');
        });
        var { fetchFile } = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js');

        var ext = currentFile.name.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4';
        var inName = 'input.' + ext;
        var outName = 'output.mp4';
        await ffmpeg.writeFile(inName, await fetchFile(currentFile));

        var args = ['-i', inName, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crfSelect.value || '28', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];
        var targetH = resSelect.value;
        if (targetH && targetH !== 'orig') {
          args.push('-vf', 'scale=-2:' + targetH);
        }
        args.push(outName);

        await ffmpeg.exec(args);
        var data = await ffmpeg.readFile(outName);
        outBlob = new Blob([data.buffer], { type: 'video/mp4' });
        await ffmpeg.deleteFile(inName);
        await ffmpeg.deleteFile(outName);

        var saved = currentFile.size - outBlob.size;
        var pctSaved = Math.round((saved / currentFile.size) * 100);
        resultBox.textContent = 'Compressed size: ' + PostNexaTools.formatBytes(outBlob.size) + (pctSaved > 0 ? ' (Saved ' + pctSaved + '%)' : '');
        resultBox.style.display = 'block';
        dlBtn.style.display = 'inline-flex';
        PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'Video compression complete!');
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'Compression failed: ' + (err.message || 'Browser memory or codec error.'));
      } finally {
        runBtn.disabled = false;
      }
    });

    dlBtn.addEventListener('click', function () {
      if (!outBlob) return;
      var base = (currentFile?.name || 'video').replace(/\.[^.]+$/, '');
      PostNexaTools.downloadBlob(outBlob, base + '_compressed.mp4');
    });

    resetBtn.addEventListener('click', function () {
      currentFile = null;
      outBlob = null;
      fileInput.value = '';
      dlBtn.style.display = 'none';
      resultBox.style.display = 'none';
      PostNexaTools.hideProgress(progressWrap);
      PostNexaTools.showError(errorEl, '');
      controls.style.display = 'none';
      dropzone.style.display = 'block';
    });
  }

  // ==========================================
  // 2. MP4 TO MP3 CONVERTER
  // ==========================================
  function initMp4ToMp3() {
    var dropzone = document.getElementById('mp3Dropzone');
    var fileInput = document.getElementById('mp3FileInput');
    var controls = document.getElementById('mp3Controls');
    var infoEl = document.getElementById('mp3Info');
    var bitrateSelect = document.getElementById('mp3BitrateSelect');
    var runBtn = document.getElementById('mp3ActionBtn');
    var dlBtn = document.getElementById('mp3DownloadBtn');
    var resetBtn = document.getElementById('mp3ResetBtn');
    var audioPlayer = document.getElementById('mp3AudioPlayer');
    var progressWrap = document.getElementById('mp3ProgressWrap');
    var progressBar = document.getElementById('mp3ProgressBar');
    var progressLabel = document.getElementById('mp3ProgressLabel');
    var errorEl = document.getElementById('mp3Error');

    if (!dropzone || !fileInput) return;

    var currentFile = null;
    var outBlob = null;
    var outUrl = null;
    var durationSec = 0;

    async function handleFiles(files) {
      var file = files[0];
      if (!file) return;
      var sigOk = await PostNexaTools.validateFileSignature(file, ['mp4', 'webm']);
      if (!sigOk && !file.type.startsWith('video/')) {
        PostNexaTools.showError(errorEl, 'Please upload an authorized MP4 or WebM video file.');
        return;
      }
      if (file.size > 150 * 1024 * 1024) {
        PostNexaTools.showError(errorEl, 'Video exceeds the 150MB browser memory limit.');
        return;
      }
      PostNexaTools.showError(errorEl, '');
      currentFile = file;
      outBlob = null;
      if (outUrl) URL.revokeObjectURL(outUrl);
      outUrl = null;
      dlBtn.style.display = 'none';
      audioPlayer.style.display = 'none';

      // Probe duration cleanly with temporary video element
      var tmpVid = document.createElement('video');
      var tmpUrl = URL.createObjectURL(file);
      tmpVid.preload = 'metadata';
      tmpVid.onloadedmetadata = function () {
        durationSec = Math.round(tmpVid.duration || 0);
        URL.revokeObjectURL(tmpUrl);
        var mins = Math.floor(durationSec / 60);
        var secs = durationSec % 60;
        infoEl.textContent = file.name + ' (' + PostNexaTools.formatBytes(file.size) + (durationSec ? ' • ' + mins + 'm ' + secs + 's' : '') + ')';
      };
      tmpVid.src = tmpUrl;
      infoEl.textContent = file.name + ' (' + PostNexaTools.formatBytes(file.size) + ')';

      dropzone.style.display = 'none';
      controls.style.display = 'block';
    }

    PostNexaTools.bindDropzone({ dropzone: dropzone, input: fileInput, onFiles: handleFiles });

    runBtn.addEventListener('click', async function () {
      if (!currentFile) return;
      PostNexaTools.showError(errorEl, '');
      runBtn.disabled = true;
      PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 5, 'Loading FFmpeg audio extractor (~31MB first run)...');

      try {
        var ffmpeg = await getFFmpeg(function (pct) {
          PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, Math.max(15, pct), 'Extracting MP3 audio: ' + pct + '%');
        });
        var { fetchFile } = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js');

        await ffmpeg.writeFile('input.mp4', await fetchFile(currentFile));
        var bitrate = (bitrateSelect.value || '192') + 'k';
        await ffmpeg.exec(['-i', 'input.mp4', '-vn', '-c:a', 'libmp3lame', '-b:a', bitrate, 'output.mp3']);

        var data = await ffmpeg.readFile('output.mp3');
        outBlob = new Blob([data.buffer], { type: 'audio/mpeg' });
        await ffmpeg.deleteFile('input.mp4');
        await ffmpeg.deleteFile('output.mp3');

        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(outBlob);
        audioPlayer.src = outUrl;
        audioPlayer.style.display = 'block';
        dlBtn.style.display = 'inline-flex';
        PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'MP3 ready (' + PostNexaTools.formatBytes(outBlob.size) + ' at ' + bitrate + ').');
      } catch (err) {
        PostNexaTools.hideProgress(progressWrap);
        PostNexaTools.showError(errorEl, 'Audio extraction failed: ' + (err.message || 'Video may not contain an audio stream.'));
      } finally {
        runBtn.disabled = false;
      }
    });

    dlBtn.addEventListener('click', function () {
      if (!outBlob) return;
      var base = (currentFile?.name || 'audio').replace(/\.[^.]+$/, '');
      PostNexaTools.downloadBlob(outBlob, base + '.mp3');
    });

    resetBtn.addEventListener('click', function () {
      currentFile = null;
      outBlob = null;
      if (outUrl) URL.revokeObjectURL(outUrl);
      outUrl = null;
      fileInput.value = '';
      dlBtn.style.display = 'none';
      audioPlayer.style.display = 'none';
      PostNexaTools.hideProgress(progressWrap);
      PostNexaTools.showError(errorEl, '');
      controls.style.display = 'none';
      dropzone.style.display = 'block';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initVideoCompressor();
    initMp4ToMp3();
  });
})();
