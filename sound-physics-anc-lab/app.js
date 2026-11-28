/**
 * SoundLab: Sound Physics & ANC Lab - Web Audio & UI Controller
 */
(function () {
  'use strict';

  const Engine = window.SoundEngine;

  // Shared AudioContext & Master Gain (defaults to 0.5 for headphone safety)
  let audioCtx = null;
  let masterGain = null;
  let masterVolume = 0.5;

  // Module 1 state
  let sqSource = null;
  let sqPlaying = false;
  let dcSource = null;

  // Module 2 state
  let phonemeSource = null;
  let alphabetSource = null;
  let alphabetAnalyser = null;
  let alphabetData = null;
  let alphabetStartTime = 0;
  let alphabetAnimId = null;

  // Module 3 (ANC Lab) state
  const ancState = {
    sourceType: 'music',
    toneType: 'square',
    toneFreq: 220,
    uploadedBuffer: null,
    activeBuffer: null,
    track1Active: false,
    track2Active: false,
    offsetSamples: 0,
    src1: null,
    src2: null,
    invGain2: null,
    muteGain1: null,
    muteGain2: null,
    delay1: null,
    delay2: null,
    analyser1: null,
    analyser2: null,
    analyserSum: null,
    sumNode: null,
    animId: null
  };

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = masterVolume;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function toAudioBuffer(float32Array) {
    const ctx = ensureAudioContext();
    const buf = ctx.createBuffer(1, float32Array.length, ctx.sampleRate);
    buf.getChannelData(0).set(float32Array);
    return buf;
  }

  // =========================================================================
  // CANVAS DRAWING HELPERS
  // =========================================================================
  function drawWaveform(canvas, samples, options = {}) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const color = options.color || '#38bdf8';
    const yMax = options.yMax || 1.1;

    ctx.fillStyle = '#0b111e';
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (const frac of [0.25, 0.5, 0.75]) {
      const y = h * frac;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 0.0 Center axis
    ctx.strokeStyle = '#334155';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!samples || samples.length === 0) return;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();

    const step = Math.max(1, Math.floor(samples.length / w));
    for (let x = 0; x < w; x++) {
      const idx = Math.min(samples.length - 1, Math.floor((x / w) * samples.length));
      const val = samples[idx];
      const y = h / 2 - (val / yMax) * (h / 2 - 8);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      void step;
    }
    ctx.stroke();
  }

  // =========================================================================
  // TAB NAVIGATION & GLOBAL CONTROLS
  // =========================================================================
  function initTabs() {
    const tabs = document.querySelectorAll('.nav-tab');
    const panes = document.querySelectorAll('.tab-pane');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        panes.forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        const target = document.getElementById(tab.dataset.tab);
        if (target) target.classList.add('active');
      });
    });
  }

  function stopAllAudio() {
    stopSquareWave();
    stopDC();
    stopAlphabet();
    stopPhoneme();
    stopANCAudio();
    ancState.track1Active = false;
    ancState.track2Active = false;
    updateANCUI();
  }

  // =========================================================================
  // MODULE 1: DC OFFSET VS VIBRATION
  // =========================================================================
  function stopDC() {
    if (dcSource) {
      try { dcSource.stop(); } catch (_) {}
      dcSource.disconnect();
      dcSource = null;
    }
  }

  function playDC(dcVal) {
    stopSquareWave();
    stopDC();
    const ctx = ensureAudioContext();
    const raw = Engine.generateDCBuffer(dcVal, 1.0, ctx.sampleRate);
    const buf = toAudioBuffer(raw);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(masterGain);
    src.start();
    dcSource = src;

    const scope = document.getElementById('waveScopeCanvas');
    drawWaveform(scope, raw.subarray(0, 1024), { color: '#f59e0b', yMax: 1.1 });
    document.getElementById('dcStatusText').textContent =
      `Playing 1.0s flat DC (${dcVal >= 0 ? '+' : ''}${dcVal.toFixed(2)}) — only start/stop click, silence in between.`;
  }

  function getSquareParams() {
    return {
      freq: Number(document.getElementById('sqFreqSlider').value),
      low: Number(document.getElementById('sqLowSlider').value),
      high: Number(document.getElementById('sqHighSlider').value)
    };
  }

  function updateSquareMetricsAndScope(overrideRaw) {
    const { freq, low, high } = getSquareParams();
    const sr = audioCtx ? audioCtx.sampleRate : Engine.DEFAULT_SAMPLE_RATE;
    const m = Engine.getSquareWaveMetrics(freq, low, high, sr);

    document.getElementById('sqFreqVal').textContent = `${m.freq} Hz`;
    document.getElementById('sqLowVal').textContent = `${low >= 0 ? '+' : ''}${low.toFixed(2)}`;
    document.getElementById('sqHighVal').textContent = `${high >= 0 ? '+' : ''}${high.toFixed(2)}`;

    document.getElementById('metricDeltaA').textContent = m.peakToPeak.toFixed(2);
    document.getElementById('metricDcOffset').textContent = `${m.dcOffset >= 0 ? '+' : ''}${m.dcOffset.toFixed(2)}`;
    document.getElementById('metricHalfCycle').textContent = m.samplesPerHalfCycle.toFixed(1);
    document.getElementById('metricPeriod').textContent = `${m.periodMs.toFixed(2)} ms`;

    const scope = document.getElementById('waveScopeCanvas');
    const previewSamples = overrideRaw || Engine.generateSquareWave(freq, low, high, 0.025, sr);
    drawWaveform(scope, previewSamples, { color: '#38bdf8', yMax: 1.1 });
  }

  function stopSquareWave() {
    if (sqSource) {
      try { sqSource.stop(); } catch (_) {}
      sqSource.disconnect();
      sqSource = null;
    }
    sqPlaying = false;
    const btn = document.getElementById('sqPlayBtn');
    if (btn) btn.textContent = '▶ Play Square Wave';
  }

  function startOrRefreshSquareWave() {
    stopDC();
    const { freq, low, high } = getSquareParams();
    const ctx = ensureAudioContext();
    const raw = Engine.generateSquareWave(freq, low, high, 1.0, ctx.sampleRate);
    const buf = toAudioBuffer(raw);

    if (sqSource) {
      try { sqSource.stop(); } catch (_) {}
      sqSource.disconnect();
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(masterGain);
    src.start();
    sqSource = src;
    sqPlaying = true;
    document.getElementById('sqPlayBtn').textContent = '🔊 Playing Square Wave';
    updateSquareMetricsAndScope();
  }

  function initModule1() {
    document.querySelectorAll('.dc-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => playDC(Number(btn.dataset.dc)));
    });

    const onSqChange = () => {
      updateSquareMetricsAndScope();
      if (sqPlaying) startOrRefreshSquareWave();
    };

    ['sqFreqSlider', 'sqLowSlider', 'sqHighSlider'].forEach(id => {
      document.getElementById(id).addEventListener('input', onSqChange);
    });

    document.querySelectorAll('.sq-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.sq-preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('sqLowSlider').value = btn.dataset.low;
        document.getElementById('sqHighSlider').value = btn.dataset.high;
        onSqChange();
      });
    });

    document.getElementById('sqPlayBtn').addEventListener('click', startOrRefreshSquareWave);
    document.getElementById('sqStopBtn').addEventListener('click', stopSquareWave);
    updateSquareMetricsAndScope();
  }

  // =========================================================================
  // MODULE 2: PHONETICS & ALPHABET WAVEFORMS
  // =========================================================================
  function stopPhoneme() {
    if (phonemeSource) {
      try { phonemeSource.stop(); } catch (_) {}
      phonemeSource.disconnect();
      phonemeSource = null;
    }
  }

  function playPhoneme(type) {
    stopPhoneme();
    const ctx = ensureAudioContext();
    const raw = Engine.generatePhoneme(type, ctx.sampleRate);
    const buf = toAudioBuffer(raw);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(masterGain);
    src.start();
    phonemeSource = src;

    const canvas = document.getElementById('phonemeCanvas');
    drawWaveform(canvas, raw, { color: '#10b981', yMax: 1.0 });
    document.getElementById('phonemeCanvasLabel').textContent = `Phoneme /${type}/ (0.60s pure DSP)`;
  }

  function buildAlphabetGrid() {
    const grid = document.getElementById('alphabetGrid');
    grid.innerHTML = '';
    Engine.ALPHABET_PHONEMES.forEach(item => {
      const cell = document.createElement('div');
      cell.className = 'alpha-cell';
      cell.id = `alpha-${item.letter}`;
      cell.textContent = item.letter;
      grid.appendChild(cell);
    });
  }

  function stopAlphabet() {
    if (alphabetAnimId) {
      cancelAnimationFrame(alphabetAnimId);
      alphabetAnimId = null;
    }
    if (alphabetSource) {
      try { alphabetSource.stop(); } catch (_) {}
      alphabetSource.disconnect();
      alphabetSource = null;
    }
    document.querySelectorAll('.alpha-cell').forEach(c => c.classList.remove('active'));
  }

  function playAlphabet() {
    stopAlphabet();
    const ctx = ensureAudioContext();
    alphabetData = Engine.generateAlphabetTrack(ctx.sampleRate);
    const buf = toAudioBuffer(alphabetData.buffer);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    alphabetAnalyser = ctx.createAnalyser();
    alphabetAnalyser.fftSize = 2048;

    src.connect(alphabetAnalyser);
    alphabetAnalyser.connect(masterGain);

    alphabetStartTime = ctx.currentTime;
    src.start(alphabetStartTime);
    alphabetSource = src;

    src.onended = () => stopAlphabet();

    const waveCanvas = document.getElementById('alphabetWaveCanvas');
    const specCanvas = document.getElementById('alphabetSpecCanvas');
    const timeBuf = new Float32Array(alphabetAnalyser.fftSize);
    const freqBuf = new Uint8Array(alphabetAnalyser.frequencyBinCount);

    function renderLoop() {
      if (!alphabetSource) return;
      const elapsed = ctx.currentTime - alphabetStartTime;
      document.querySelectorAll('.alpha-cell').forEach(c => c.classList.remove('active'));
      const seg = alphabetData.segments.find(s => elapsed >= s.startTime && elapsed <= s.endTime);
      if (seg) {
        const el = document.getElementById(`alpha-${seg.letter}`);
        if (el) el.classList.add('active');
      }

      alphabetAnalyser.getFloatTimeDomainData(timeBuf);
      drawWaveform(waveCanvas, timeBuf, { color: '#38bdf8', yMax: 1.0 });

      alphabetAnalyser.getByteFrequencyData(freqBuf);
      const sctx = specCanvas.getContext('2d');
      const sw = specCanvas.width;
      const sh = specCanvas.height;
      sctx.fillStyle = '#0b111e';
      sctx.fillRect(0, 0, sw, sh);
      const bins = Math.min(180, freqBuf.length);
      const barW = sw / bins;
      for (let i = 0; i < bins; i++) {
        const val = freqBuf[i] / 255;
        const barH = val * (sh - 12);
        sctx.fillStyle = `hsl(${195 - val * 145}, 85%, 55%)`;
        sctx.fillRect(i * barW, sh - barH, Math.max(1, barW - 1), barH);
      }

      alphabetAnimId = requestAnimationFrame(renderLoop);
    }

    alphabetAnimId = requestAnimationFrame(renderLoop);
  }

  function initModule2() {
    buildAlphabetGrid();
    document.querySelectorAll('.play-phoneme-btn').forEach(btn => {
      btn.addEventListener('click', () => playPhoneme(btn.dataset.phoneme));
    });
    document.getElementById('playAlphabetBtn').addEventListener('click', playAlphabet);
    document.getElementById('stopAlphabetBtn').addEventListener('click', stopAlphabet);

    const idlePhoneme = Engine.generatePhoneme('n', Engine.DEFAULT_SAMPLE_RATE);
    drawWaveform(document.getElementById('phonemeCanvas'), idlePhoneme, { color: '#10b981', yMax: 1.0 });
  }

  // =========================================================================
  // MODULE 3: LIVE PHASE CANCELLATION & ANC LAB
  // =========================================================================
  function buildANCSourceFloat32(sampleRate) {
    if (ancState.sourceType === 'music') {
      return Engine.generateMusicalLoop(sampleRate);
    }
    if (ancState.sourceType === 'tone') {
      // 60-second continuous loop
      if (ancState.toneType === 'square') {
        return Engine.generateSquareWave(ancState.toneFreq, -0.5, 0.5, 60.0, sampleRate);
      }
      return Engine.generateSineWave(ancState.toneFreq, 0.5, 60.0, sampleRate);
    }
    if (ancState.sourceType === 'alphabet') {
      return Engine.generateAlphabetTrack(sampleRate).buffer;
    }
    if (ancState.sourceType === 'upload' && ancState.uploadedBuffer) {
      return ancState.uploadedBuffer.getChannelData(0);
    }
    return Engine.generateMusicalLoop(sampleRate);
  }

  function stopANCAudio() {
    if (ancState.animId) {
      cancelAnimationFrame(ancState.animId);
      ancState.animId = null;
    }
    [ancState.src1, ancState.src2].forEach(src => {
      if (src) {
        try { src.stop(); } catch (_) {}
        src.disconnect();
      }
    });
    ancState.src1 = null;
    ancState.src2 = null;
  }

  function startSampleLockedANCGraph() {
    stopANCAudio();
    const ctx = ensureAudioContext();
    const raw = buildANCSourceFloat32(ctx.sampleRate);
    const audioBuf = toAudioBuffer(raw);
    ancState.activeBuffer = audioBuf;

    // Two identical BufferSourceNodes started at the exact same ctx.currentTime
    const src1 = ctx.createBufferSource();
    const src2 = ctx.createBufferSource();
    src1.buffer = audioBuf;
    src2.buffer = audioBuf;
    src1.loop = true;
    src2.loop = true;

    // Track 1: Gain +1.0 -> Delay(50ms) -> MuteGain -> Analyser1 -> SumNode
    const gain1 = ctx.createGain();
    gain1.gain.value = 1.0;
    const delay1 = ctx.createDelay(0.2);
    const muteGain1 = ctx.createGain();
    muteGain1.gain.value = ancState.track1Active ? 1.0 : 0.0;
    const analyser1 = ctx.createAnalyser();
    analyser1.fftSize = 1024;

    // Track 2: Gain -1.0 -> Delay(50ms + offset) -> MuteGain -> Analyser2 -> SumNode
    const invGain2 = ctx.createGain();
    invGain2.gain.value = -1.0;
    const delay2 = ctx.createDelay(0.2);
    const muteGain2 = ctx.createGain();
    muteGain2.gain.value = ancState.track2Active ? 1.0 : 0.0;
    const analyser2 = ctx.createAnalyser();
    analyser2.fftSize = 1024;

    const delays = Engine.computeTrackDelays(ancState.offsetSamples, ctx.sampleRate);
    delay1.delayTime.value = delays.track1DelaySec;
    delay2.delayTime.value = delays.track2DelaySec;

    const sumNode = ctx.createGain();
    sumNode.gain.value = 1.0;
    const analyserSum = ctx.createAnalyser();
    analyserSum.fftSize = 1024;

    src1.connect(gain1).connect(delay1).connect(muteGain1).connect(analyser1).connect(sumNode);
    src2.connect(invGain2).connect(delay2).connect(muteGain2).connect(analyser2).connect(sumNode);
    sumNode.connect(analyserSum).connect(masterGain);

    // Sample-locked start timestamp
    const startAt = ctx.currentTime + 0.02;
    src1.start(startAt);
    src2.start(startAt);

    ancState.src1 = src1;
    ancState.src2 = src2;
    ancState.invGain2 = invGain2;
    ancState.muteGain1 = muteGain1;
    ancState.muteGain2 = muteGain2;
    ancState.delay1 = delay1;
    ancState.delay2 = delay2;
    ancState.analyser1 = analyser1;
    ancState.analyser2 = analyser2;
    ancState.analyserSum = analyserSum;
    ancState.sumNode = sumNode;

    const buf1 = new Float32Array(analyser1.fftSize);
    const buf2 = new Float32Array(analyser2.fftSize);
    const bufSum = new Float32Array(analyserSum.fftSize);
    const c1 = document.getElementById('ancTrack1Canvas');
    const c2 = document.getElementById('ancTrack2Canvas');
    const cSum = document.getElementById('ancSumCanvas');

    function drawLoop() {
      if (!ancState.src1) return;
      analyser1.getFloatTimeDomainData(buf1);
      analyser2.getFloatTimeDomainData(buf2);
      analyserSum.getFloatTimeDomainData(bufSum);

      drawWaveform(c1, buf1, { color: '#38bdf8', yMax: 1.1 });
      drawWaveform(c2, buf2, { color: '#f59e0b', yMax: 1.1 });
      drawWaveform(cSum, bufSum, { color: '#10b981', yMax: 1.1 });

      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < bufSum.length; i++) {
        const v = bufSum[i];
        sumSq += v * v;
        if (Math.abs(v) > peak) peak = Math.abs(v);
      }
      const rms = Math.sqrt(sumSq / bufSum.length);
      document.getElementById('ancRmsReadout').textContent = `Combined RMS: ${rms.toFixed(4)}`;
      document.getElementById('ancSumPeakVal').textContent = `Peak: ${peak.toFixed(3)}`;

      ancState.animId = requestAnimationFrame(drawLoop);
    }

    ancState.animId = requestAnimationFrame(drawLoop);
  }

  function applyOffsetToDelay() {
    const sr = audioCtx ? audioCtx.sampleRate : Engine.DEFAULT_SAMPLE_RATE;
    const delays = Engine.computeTrackDelays(ancState.offsetSamples, sr);
    document.getElementById('ancOffsetSlider').value = delays.offsetSamples;
    document.getElementById('ancOffsetReadout').textContent =
      `${delays.offsetSamples} samples (${delays.offsetMs >= 0 ? '+' : ''}${delays.offsetMs.toFixed(2)} ms)`;

    if (ancState.delay2 && audioCtx) {
      ancState.delay2.delayTime.setValueAtTime(delays.track2DelaySec, audioCtx.currentTime);
    }
    updateANCUI();
  }

  function updateANCUI() {
    const status = Engine.getANCStatus(ancState.track1Active, ancState.track2Active, ancState.offsetSamples);
    const banner = document.getElementById('ancStatusBanner');
    banner.className = `anc-status-banner status-${status.tone}`;
    document.getElementById('ancStatusText').textContent = status.label;

    const btn1 = document.getElementById('toggleTrack1Btn');
    const btn2 = document.getElementById('toggleTrack2Btn');
    btn1.textContent = ancState.track1Active ? '🔊 Track 1 ON (Mute)' : '▶ Enable Track 1';
    btn1.className = ancState.track1Active ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
    btn2.textContent = ancState.track2Active ? '🔊 Track 2 ON (Mute)' : '▶ Enable Track 2';
    btn2.className = ancState.track2Active ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  }

  function toggleANCTrack(trackNum) {
    if (trackNum === 1) ancState.track1Active = !ancState.track1Active;
    else ancState.track2Active = !ancState.track2Active;

    const anyActive = ancState.track1Active || ancState.track2Active;
    if (anyActive && !ancState.src1) {
      startSampleLockedANCGraph();
    } else if (!anyActive) {
      stopANCAudio();
      const zero = new Float32Array(512);
      drawWaveform(document.getElementById('ancTrack1Canvas'), zero, { color: '#38bdf8', yMax: 1.1 });
      drawWaveform(document.getElementById('ancTrack2Canvas'), zero, { color: '#f59e0b', yMax: 1.1 });
      drawWaveform(document.getElementById('ancSumCanvas'), zero, { color: '#10b981', yMax: 1.1 });
      document.getElementById('ancRmsReadout').textContent = 'Combined RMS: 0.0000';
      document.getElementById('ancSumPeakVal').textContent = 'Peak: 0.000';
    } else if (audioCtx) {
      ancState.muteGain1.gain.setValueAtTime(ancState.track1Active ? 1.0 : 0.0, audioCtx.currentTime);
      ancState.muteGain2.gain.setValueAtTime(ancState.track2Active ? 1.0 : 0.0, audioCtx.currentTime);
    }

    updateANCUI();
  }

  function initModule3() {
    const srcSelect = document.getElementById('ancSourceSelect');
    const toneCfg = document.getElementById('ancToneConfig');
    const uploadCfg = document.getElementById('ancUploadConfig');

    srcSelect.addEventListener('change', () => {
      ancState.sourceType = srcSelect.value;
      toneCfg.classList.toggle('hidden', ancState.sourceType !== 'tone');
      uploadCfg.classList.toggle('hidden', ancState.sourceType !== 'upload');
      if (ancState.track1Active || ancState.track2Active) {
        startSampleLockedANCGraph();
      }
    });

    document.getElementById('ancToneType').addEventListener('change', e => {
      ancState.toneType = e.target.value;
      if (ancState.track1Active || ancState.track2Active) startSampleLockedANCGraph();
    });

    document.getElementById('ancToneFreq').addEventListener('input', e => {
      ancState.toneFreq = Number(e.target.value);
      document.getElementById('ancToneFreqVal').textContent = `${ancState.toneFreq} Hz`;
      if (ancState.track1Active || ancState.track2Active) startSampleLockedANCGraph();
    });

    document.getElementById('ancFileInput').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      const ctx = ensureAudioContext();
      const arr = await file.arrayBuffer();
      ancState.uploadedBuffer = await ctx.decodeAudioData(arr);
      document.getElementById('ancUploadStatus').textContent =
        `Loaded "${file.name}" (${ancState.uploadedBuffer.duration.toFixed(1)}s @ ${ancState.uploadedBuffer.sampleRate} Hz)`;
      if (ancState.track1Active || ancState.track2Active) startSampleLockedANCGraph();
    });

    document.getElementById('ancOffsetSlider').addEventListener('input', e => {
      ancState.offsetSamples = Number(e.target.value);
      applyOffsetToDelay();
    });

    document.querySelectorAll('.nudge-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ancState.offsetSamples = Math.max(-500, Math.min(500, ancState.offsetSamples + Number(btn.dataset.nudge)));
        applyOffsetToDelay();
      });
    });

    document.getElementById('snapZeroBtn').addEventListener('click', () => {
      ancState.offsetSamples = 0;
      applyOffsetToDelay();
    });

    document.getElementById('toggleTrack1Btn').addEventListener('click', () => toggleANCTrack(1));
    document.getElementById('toggleTrack2Btn').addEventListener('click', () => toggleANCTrack(2));

    applyOffsetToDelay();
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initModule1();
    initModule2();
    initModule3();

    document.getElementById('masterVolumeSlider').addEventListener('input', e => {
      masterVolume = Number(e.target.value);
      document.getElementById('masterVolumeValue').textContent = `${Math.round(masterVolume * 100)}%`;
      if (masterGain && audioCtx) {
        masterGain.gain.setValueAtTime(masterVolume, audioCtx.currentTime);
      }
    });

    document.getElementById('stopAllAudioBtn').addEventListener('click', stopAllAudio);
    document.getElementById('resetAppBtn').addEventListener('click', () => {
      stopAllAudio();
      document.getElementById('sqFreqSlider').value = 220;
      document.getElementById('sqLowSlider').value = 0.0;
      document.getElementById('sqHighSlider').value = 0.5;
      updateSquareMetricsAndScope();
      ancState.offsetSamples = 0;
      applyOffsetToDelay();
    });
  });
})();
