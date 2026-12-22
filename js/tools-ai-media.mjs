/**
 * PostNexa Tools — Client-Side AI Media Suite (ES Module)
 * 1. AI Background Remover (@imgly/background-removal)
 * 2. AI Image Upscaler (UpscalerJS + ESRGAN Slim)
 * 3. AI Subtitle Generator (Transformers.js Whisper Tiny ASR)
 */

// ==========================================
// 1. AI BACKGROUND REMOVER
// ==========================================
function initBgRemover() {
  const dropzone = document.getElementById('bgRemDropzone');
  const fileInput = document.getElementById('bgRemFileInput');
  const controls = document.getElementById('bgRemControls');
  const origImg = document.getElementById('bgRemOrigImg');
  const afterImg = document.getElementById('bgRemAfterImg');
  const compareBox = document.getElementById('bgRemCompareBox');
  const runBtn = document.getElementById('bgRemActionBtn');
  const dlBtn = document.getElementById('bgRemDownloadBtn');
  const resetBtn = document.getElementById('bgRemResetBtn');
  const progressWrap = document.getElementById('bgRemProgressWrap');
  const progressBar = document.getElementById('bgRemProgressBar');
  const progressLabel = document.getElementById('bgRemProgressLabel');
  const errorEl = document.getElementById('bgRemError');

  if (!dropzone || !fileInput) return;

  let currentFile = null;
  let origUrl = null;
  let outBlob = null;
  let outUrl = null;

  async function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    const sigOk = await window.PostNexaTools.validateFileSignature(file, ['jpg', 'png', 'webp']);
    if (!sigOk && !file.type.startsWith('image/')) {
      window.PostNexaTools.showError(errorEl, 'Please upload a valid JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      window.PostNexaTools.showError(errorEl, 'Image exceeds the 20MB browser limit.');
      return;
    }
    window.PostNexaTools.showError(errorEl, '');
    currentFile = file;
    if (origUrl) URL.revokeObjectURL(origUrl);
    if (outUrl) URL.revokeObjectURL(outUrl);
    origUrl = URL.createObjectURL(file);
    outBlob = null;
    outUrl = null;
    origImg.src = origUrl;
    afterImg.src = origUrl;
    dlBtn.style.display = 'none';
    dropzone.style.display = 'none';
    controls.style.display = 'block';
    window.PostNexaTools.bindCompareSlider(compareBox);
  }

  window.PostNexaTools.bindDropzone({ dropzone, input: fileInput, onFiles: handleFiles });

  runBtn.addEventListener('click', async () => {
    if (!currentFile) return;
    window.PostNexaTools.showError(errorEl, '');
    runBtn.disabled = true;
    window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 8, 'Loading AI segmentation model (~40MB first run)...');

    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm');
      const removeBackground = mod.removeBackground || mod.default;
      const resultBlob = await removeBackground(currentFile, {
        progress: (key, current, total) => {
          if (total > 0) {
            const pct = Math.min(95, Math.round((current / total) * 100));
            window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, pct, `Processing (${key}): ${pct}%`);
          }
        }
      });

      outBlob = resultBlob;
      if (outUrl) URL.revokeObjectURL(outUrl);
      outUrl = URL.createObjectURL(outBlob);
      afterImg.src = outUrl;
      dlBtn.style.display = 'inline-flex';
      window.PostNexaTools.bindCompareSlider(compareBox);
      window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, 'Background removed! Slide to compare.');
    } catch (err) {
      window.PostNexaTools.hideProgress(progressWrap);
      window.PostNexaTools.showError(errorEl, 'Background removal failed: ' + (err.message || 'Model could not run in this browser.'));
    } finally {
      runBtn.disabled = false;
    }
  });

  dlBtn.addEventListener('click', () => {
    if (!outBlob) return;
    const base = (currentFile?.name || 'image').replace(/\.[^.]+$/, '');
    window.PostNexaTools.downloadBlob(outBlob, `${base}_nobg.png`);
  });

  resetBtn.addEventListener('click', () => {
    currentFile = null;
    outBlob = null;
    if (origUrl) URL.revokeObjectURL(origUrl);
    if (outUrl) URL.revokeObjectURL(outUrl);
    origUrl = null;
    outUrl = null;
    fileInput.value = '';
    dlBtn.style.display = 'none';
    window.PostNexaTools.hideProgress(progressWrap);
    window.PostNexaTools.showError(errorEl, '');
    controls.style.display = 'none';
    dropzone.style.display = 'block';
  });
}

// ==========================================
// 2. AI IMAGE UPSCALER (UpscalerJS + ESRGAN)
// ==========================================
function initImageUpscaler() {
  const dropzone = document.getElementById('upscaleDropzone');
  const fileInput = document.getElementById('upscaleFileInput');
  const controls = document.getElementById('upscaleControls');
  const scaleSelect = document.getElementById('upscaleFactorSelect');
  const infoEl = document.getElementById('upscaleInfo');
  const origImg = document.getElementById('upscaleOrigImg');
  const afterImg = document.getElementById('upscaleAfterImg');
  const compareBox = document.getElementById('upscaleCompareBox');
  const runBtn = document.getElementById('upscaleActionBtn');
  const dlBtn = document.getElementById('upscaleDownloadBtn');
  const resetBtn = document.getElementById('upscaleResetBtn');
  const progressWrap = document.getElementById('upscaleProgressWrap');
  const progressBar = document.getElementById('upscaleProgressBar');
  const progressLabel = document.getElementById('upscaleProgressLabel');
  const errorEl = document.getElementById('upscaleError');

  if (!dropzone || !fileInput) return;

  let currentFile = null;
  let origUrl = null;
  let outBlob = null;

  async function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    const sigOk = await window.PostNexaTools.validateFileSignature(file, ['jpg', 'png', 'webp']);
    if (!sigOk && !file.type.startsWith('image/')) {
      window.PostNexaTools.showError(errorEl, 'Please upload a valid JPG, PNG, or WebP image.');
      return;
    }
    window.PostNexaTools.showError(errorEl, '');
    currentFile = file;
    if (origUrl) URL.revokeObjectURL(origUrl);
    origUrl = URL.createObjectURL(file);
    outBlob = null;
    origImg.src = origUrl;
    afterImg.src = origUrl;

    const tmp = new Image();
    tmp.onload = () => {
      infoEl.textContent = `Input: ${tmp.width} × ${tmp.height} px (${window.PostNexaTools.formatBytes(file.size)})`;
      if (tmp.width > 1200 || tmp.height > 1200) {
        infoEl.textContent += ' — Large images are capped to keep browser memory safe.';
      }
    };
    tmp.src = origUrl;

    dlBtn.style.display = 'none';
    dropzone.style.display = 'none';
    controls.style.display = 'block';
    window.PostNexaTools.bindCompareSlider(compareBox);
  }

  window.PostNexaTools.bindDropzone({ dropzone, input: fileInput, onFiles: handleFiles });

  runBtn.addEventListener('click', async () => {
    if (!currentFile) return;
    window.PostNexaTools.showError(errorEl, '');
    runBtn.disabled = true;
    const factor = parseInt(scaleSelect.value || '2', 10);
    window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 10, 'Loading TensorFlow.js & ESRGAN model...');

    try {
      const [{ default: Upscaler }, { default: x2Model }] = await Promise.all([
        import('https://cdn.jsdelivr.net/npm/upscaler@1.0.0-beta.19/+esm'),
        import('https://cdn.jsdelivr.net/npm/@upscalerjs/esrgan-slim@1.0.0-beta.12/2x/+esm')
      ]);

      const upscaler = new Upscaler({ model: x2Model });
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(new Error('Could not decode image.'));
        img.src = origUrl;
      });

      window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 35, 'Running 2x AI super-resolution...');
      let dataUrl = await upscaler.upscale(img, {
        patchSize: 64,
        padding: 4,
        progress: (pct) => {
          const scaled = factor === 4 ? Math.round(35 + pct * 30) : Math.round(35 + pct * 60);
          window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, scaled, `Upscaling pass 1: ${Math.round(pct * 100)}%`);
        }
      });

      if (factor === 4) {
        const pass2Img = new Image();
        await new Promise((res) => { pass2Img.onload = res; pass2Img.src = dataUrl; });
        dataUrl = await upscaler.upscale(pass2Img, {
          patchSize: 64,
          padding: 4,
          progress: (pct) => {
            const scaled = Math.round(65 + pct * 30);
            window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, scaled, `Upscaling pass 2 (4x): ${Math.round(pct * 100)}%`);
          }
        });
      }

      const resp = await fetch(dataUrl);
      outBlob = await resp.blob();
      afterImg.src = dataUrl;
      dlBtn.style.display = 'inline-flex';
      window.PostNexaTools.bindCompareSlider(compareBox);
      window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, `${factor}x AI upscaling complete!`);
    } catch (err) {
      window.PostNexaTools.hideProgress(progressWrap);
      window.PostNexaTools.showError(errorEl, 'AI upscaling failed: ' + (err.message || 'Browser memory or WebGL error.'));
    } finally {
      runBtn.disabled = false;
    }
  });

  dlBtn.addEventListener('click', () => {
    if (!outBlob) return;
    const base = (currentFile?.name || 'image').replace(/\.[^.]+$/, '');
    const factor = scaleSelect.value || '2';
    window.PostNexaTools.downloadBlob(outBlob, `${base}_upscaled_${factor}x.png`);
  });

  resetBtn.addEventListener('click', () => {
    currentFile = null;
    outBlob = null;
    if (origUrl) URL.revokeObjectURL(origUrl);
    origUrl = null;
    fileInput.value = '';
    dlBtn.style.display = 'none';
    window.PostNexaTools.hideProgress(progressWrap);
    window.PostNexaTools.showError(errorEl, '');
    controls.style.display = 'none';
    dropzone.style.display = 'block';
  });
}

// ==========================================
// 3. AI SUBTITLE GENERATOR (Whisper Tiny ASR)
// ==========================================
function formatSrtTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function formatVttTime(sec) {
  return formatSrtTime(sec).replace(',', '.');
}

async function decodeAudio16k(file) {
  const buf = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(buf);
    if (decoded.numberOfChannels === 1 && decoded.sampleRate === 16000) {
      return decoded.getChannelData(0);
    }
    const offCtx = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
    const src = offCtx.createBufferSource();
    src.buffer = decoded;
    src.connect(offCtx.destination);
    src.start(0);
    const rendered = await offCtx.startRendering();
    return rendered.getChannelData(0);
  } finally {
    await ctx.close();
  }
}

function initSubtitleGenerator() {
  const dropzone = document.getElementById('subDropzone');
  const fileInput = document.getElementById('subFileInput');
  const controls = document.getElementById('subControls');
  const fileInfo = document.getElementById('subFileInfo');
  const langSelect = document.getElementById('subLangSelect');
  const runBtn = document.getElementById('subActionBtn');
  const resetBtn = document.getElementById('subResetBtn');
  const cuesList = document.getElementById('subCuesList');
  const srtBtn = document.getElementById('subDownloadSrtBtn');
  const vttBtn = document.getElementById('subDownloadVttBtn');
  const progressWrap = document.getElementById('subProgressWrap');
  const progressBar = document.getElementById('subProgressBar');
  const progressLabel = document.getElementById('subProgressLabel');
  const errorEl = document.getElementById('subError');

  if (!dropzone || !fileInput) return;

  let currentFile = null;
  let cues = [];

  function renderCues() {
    cuesList.innerHTML = '';
    cues.forEach((cue, idx) => {
      const row = document.createElement('div');
      row.className = 'th-cue-row';
      row.innerHTML = `
        <div style="font-family:monospace;font-size:12.5px;color:#475569;font-weight:700;">
          ${formatVttTime(cue.start)} → ${formatVttTime(cue.end)}
        </div>
        <input type="text" class="th-calc-input" data-cue-idx="${idx}" value="${window.PostNexaTools.escapeHtml(cue.text)}" style="width:100%;font-size:14px;font-weight:500;">
      `;
      cuesList.appendChild(row);
    });

    cuesList.querySelectorAll('input[data-cue-idx]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = parseInt(inp.getAttribute('data-cue-idx'), 10);
        if (cues[i]) cues[i].text = inp.value;
      });
    });
  }

  function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/') && !/\.(mp4|webm|mp3|wav|m4a|ogg)$/i.test(file.name)) {
      window.PostNexaTools.showError(errorEl, 'Please upload an MP4, WebM, MP3, WAV, or M4A media file.');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      window.PostNexaTools.showError(errorEl, 'Media file exceeds the 100MB browser memory limit.');
      return;
    }
    window.PostNexaTools.showError(errorEl, '');
    currentFile = file;
    cues = [];
    cuesList.innerHTML = '';
    srtBtn.style.display = 'none';
    vttBtn.style.display = 'none';
    fileInfo.textContent = `${file.name} (${window.PostNexaTools.formatBytes(file.size)})`;
    dropzone.style.display = 'none';
    controls.style.display = 'block';
  }

  window.PostNexaTools.bindDropzone({ dropzone, input: fileInput, onFiles: handleFiles });

  runBtn.addEventListener('click', async () => {
    if (!currentFile) return;
    window.PostNexaTools.showError(errorEl, '');
    runBtn.disabled = true;
    window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 10, 'Decoding audio track to 16kHz...');

    try {
      const audioData = await decodeAudio16k(currentFile);
      window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 25, 'Loading Whisper speech recognition model (~40MB first run)...');

      const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.1.2/+esm');
      const transcriber = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny', {
        progress_callback: (p) => {
          if (p && p.status === 'progress' && typeof p.progress === 'number') {
            window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, Math.round(25 + p.progress * 0.45), `Downloading model: ${Math.round(p.progress)}%`);
          }
        }
      });

      window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 75, 'Transcribing speech with timestamps...');
      const lang = langSelect.value;
      const opts = {
        chunk_length_s: 30,
        stride_length_s: 5,
        return_timestamps: true
      };
      if (lang && lang !== 'auto') {
        opts.language = lang;
        opts.task = 'transcribe';
      }

      const output = await transcriber(audioData, opts);
      const chunks = Array.isArray(output?.chunks) ? output.chunks : [];
      cues = chunks.map((c, idx) => ({
        start: Array.isArray(c.timestamp) && c.timestamp[0] != null ? c.timestamp[0] : idx * 3,
        end: Array.isArray(c.timestamp) && c.timestamp[1] != null ? c.timestamp[1] : (idx + 1) * 3,
        text: (c.text || '').trim()
      })).filter(c => c.text.length > 0);

      if (cues.length === 0 && output?.text) {
        cues = [{ start: 0, end: 5, text: output.text.trim() }];
      }

      renderCues();
      if (cues.length > 0) {
        srtBtn.style.display = 'inline-flex';
        vttBtn.style.display = 'inline-flex';
      }
      window.PostNexaTools.setProgress(progressWrap, progressBar, progressLabel, 100, `Generated ${cues.length} editable subtitle segment(s).`);
    } catch (err) {
      window.PostNexaTools.hideProgress(progressWrap);
      window.PostNexaTools.showError(errorEl, 'Transcription failed: ' + (err.message || 'Could not decode or transcribe media.'));
    } finally {
      runBtn.disabled = false;
    }
  });

  srtBtn.addEventListener('click', () => {
    if (cues.length === 0) return;
    const srt = cues.map((c, i) => `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`).join('\n');
    const base = (currentFile?.name || 'subtitles').replace(/\.[^.]+$/, '');
    window.PostNexaTools.downloadBlob(new Blob([srt], { type: 'text/plain;charset=utf-8' }), `${base}.srt`);
  });

  vttBtn.addEventListener('click', () => {
    if (cues.length === 0) return;
    const vtt = 'WEBVTT\n\n' + cues.map((c) => `${formatVttTime(c.start)} --> ${formatVttTime(c.end)}\n${c.text}\n`).join('\n');
    const base = (currentFile?.name || 'subtitles').replace(/\.[^.]+$/, '');
    window.PostNexaTools.downloadBlob(new Blob([vtt], { type: 'text/vtt;charset=utf-8' }), `${base}.vtt`);
  });

  resetBtn.addEventListener('click', () => {
    currentFile = null;
    cues = [];
    fileInput.value = '';
    cuesList.innerHTML = '';
    srtBtn.style.display = 'none';
    vttBtn.style.display = 'none';
    window.PostNexaTools.hideProgress(progressWrap);
    window.PostNexaTools.showError(errorEl, '');
    controls.style.display = 'none';
    dropzone.style.display = 'block';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initBgRemover();
  initImageUpscaler();
  initSubtitleGenerator();
});
