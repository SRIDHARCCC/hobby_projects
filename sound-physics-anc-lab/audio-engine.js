/**
 * SoundLab Audio DSP Engine (Pure JavaScript, Zero Dependencies)
 *
 * Generates sample-accurate digital audio buffers for:
 *  1. DC Offset & Square Wave Amplitude/Pitch experiments (never auto-normalized)
 *  2. Phonetics & Speech DSP (Plosive 'k', Nasal 'n', Liquid 'r', and A-to-Z formant speech)
 *  3. ANC Lab sources (Solo Trumpet/Brass melody loop, 60s Tone loop, A-to-Z track)
 *  4. Mathematical phase inversion & sample-offset sum verification
 */
(function (root) {
  'use strict';

  const DEFAULT_SAMPLE_RATE = 48000;
  const BASE_DELAY_SECONDS = 0.05; // 50 ms baseline buffer for bidirectional DelayNode shifting

  /**
   * Generates a constant DC offset Float32Array (no oscillation).
   * @param {number} dcValue - Constant sample value in [-1.0, 1.0]
   * @param {number} durationSec - Duration in seconds
   * @param {number} sampleRate - Sample rate in Hz
   * @returns {Float32Array}
   */
  function generateDCBuffer(dcValue, durationSec = 1.0, sampleRate = DEFAULT_SAMPLE_RATE) {
    const length = Math.max(1, Math.round(durationSec * sampleRate));
    const buffer = new Float32Array(length);
    const clamped = Math.max(-1.0, Math.min(1.0, Number(dcValue) || 0));
    buffer.fill(clamped);
    return buffer;
  }

  /**
   * Computes square wave metrics for a given frequency and amplitude bounds.
   * @param {number} freq - Frequency in Hz (1..1000)
   * @param {number} lowAmp - Low level (-1.0..1.0)
   * @param {number} highAmp - High level (-1.0..1.0)
   * @param {number} sampleRate - Sample rate in Hz
   */
  function getSquareWaveMetrics(freq, lowAmp, highAmp, sampleRate = DEFAULT_SAMPLE_RATE) {
    const safeFreq = Math.max(1, Math.min(1000, Number(freq) || 1));
    const samplesPerHalfCycle = sampleRate / (2 * safeFreq);
    const peakToPeak = Math.abs(highAmp - lowAmp);
    const dcOffset = (highAmp + lowAmp) / 2;
    return {
      freq: safeFreq,
      lowAmp,
      highAmp,
      samplesPerHalfCycle,
      peakToPeak,
      dcOffset,
      periodMs: 1000 / safeFreq
    };
  }

  /**
   * Generates a raw square wave Float32Array without auto-normalization.
   * @param {number} freq - Frequency in Hz (1..1000)
   * @param {number} lowAmp - Low amplitude (-1.0..1.0)
   * @param {number} highAmp - High amplitude (-1.0..1.0)
   * @param {number} durationSec - Duration in seconds
   * @param {number} sampleRate - Sample rate in Hz
   * @returns {Float32Array}
   */
  function generateSquareWave(freq, lowAmp, highAmp, durationSec = 1.0, sampleRate = DEFAULT_SAMPLE_RATE) {
    const safeFreq = Math.max(1, Math.min(1000, Number(freq) || 1));
    const low = Math.max(-1.0, Math.min(1.0, Number(lowAmp)));
    const high = Math.max(-1.0, Math.min(1.0, Number(highAmp)));
    const length = Math.max(1, Math.round(durationSec * sampleRate));
    const buffer = new Float32Array(length);
    const halfCycleSamples = sampleRate / (2 * safeFreq);

    for (let i = 0; i < length; i++) {
      const halfCycleIndex = Math.floor(i / halfCycleSamples);
      buffer[i] = (halfCycleIndex % 2 === 0) ? high : low;
    }
    return buffer;
  }

  /**
   * Generates a pure sine wave Float32Array without auto-normalization.
   */
  function generateSineWave(freq, amplitude = 0.5, durationSec = 1.0, sampleRate = DEFAULT_SAMPLE_RATE) {
    const safeFreq = Math.max(1, Number(freq) || 220);
    const amp = Math.max(-1.0, Math.min(1.0, Number(amplitude)));
    const length = Math.max(1, Math.round(durationSec * sampleRate));
    const buffer = new Float32Array(length);
    const twoPiF = 2 * Math.PI * safeFreq;

    for (let i = 0; i < length; i++) {
      buffer[i] = amp * Math.sin(twoPiF * (i / sampleRate));
    }
    return buffer;
  }

  /**
   * Deterministic pseudo-random generator (Mulberry32) for reproducible noise bursts.
   */
  function createRng(seed = 1337) {
    let a = seed >>> 0;
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Module 2: Isolated Consonant Synthesizer (Pure DSP)
   *  - 'k' (Plosive): Silence gap -> exponential decaying high-energy noise burst -> silence
   *  - 'n' (Nasal): Smooth low-frequency fundamental sine (150 Hz) + soft overtone (300 Hz)
   *  - 'r' (Liquid/Approximant): Voiced fundamental (150 Hz) + downward-gliding formant resonance (1400 Hz -> 1000 Hz)
   */
  function generatePhoneme(type, sampleRate = DEFAULT_SAMPLE_RATE) {
    const durationSec = 0.6;
    const length = Math.round(durationSec * sampleRate);
    const buffer = new Float32Array(length);
    const rng = createRng(42);

    if (type === 'k') {
      const gapEnd = Math.round(0.15 * sampleRate);
      const burstEnd = Math.round(0.28 * sampleRate);
      let prev = 0;
      for (let i = gapEnd; i < burstEnd; i++) {
        const t = (i - gapEnd) / sampleRate;
        const env = Math.exp(-t * 38);
        const white = rng() * 2 - 1;
        // High-pass emphasis for crisp velar plosive burst
        const hp = white - 0.7 * prev;
        prev = white;
        buffer[i] = Math.max(-0.95, Math.min(0.95, hp * env * 0.8));
      }
      return buffer;
    }

    if (type === 'n') {
      const fadeSamples = Math.round(0.03 * sampleRate);
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        let env = 1.0;
        if (i < fadeSamples) env = i / fadeSamples;
        else if (i > length - fadeSamples) env = (length - i) / fadeSamples;
        // Smooth 150 Hz fundamental + soft 300 Hz nasal overtone
        const sig = 0.55 * Math.sin(2 * Math.PI * 150 * t) + 0.18 * Math.sin(2 * Math.PI * 300 * t);
        buffer[i] = sig * env;
      }
      return buffer;
    }

    if (type === 'r') {
      const fadeSamples = Math.round(0.03 * sampleRate);
      let formantPhase = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        const progress = i / length;
        let env = 1.0;
        if (i < fadeSamples) env = i / fadeSamples;
        else if (i > length - fadeSamples) env = (length - i) / fadeSamples;

        // Voiced fundamental at 150 Hz + downward-gliding formant (1400 Hz -> 1000 Hz)
        const fundamental = 0.45 * Math.sin(2 * Math.PI * 150 * t) + 0.12 * Math.sin(2 * Math.PI * 300 * t);
        const formantFreq = 1400 - 400 * progress;
        formantPhase += (2 * Math.PI * formantFreq) / sampleRate;
        const formant = 0.25 * Math.sin(formantPhase);

        buffer[i] = (fundamental + formant) * env;
      }
      return buffer;
    }

    return buffer;
  }

  /**
   * Formant table for synthesized A-to-Z English alphabet pronunciation (pure DSP).
   * Each entry defines a letter label, optional onset consonant, and vowel/coda formant targets.
   */
  const ALPHABET_PHONEMES = [
    { letter: 'A', f1: [500, 400], f2: [1800, 2200], dur: 0.24, onset: null },
    { letter: 'B', f1: [300, 280], f2: [2200, 2300], dur: 0.24, onset: 'plosive' },
    { letter: 'C', f1: [300, 280], f2: [2200, 2300], dur: 0.25, onset: 'fricative' },
    { letter: 'D', f1: [300, 280], f2: [2150, 2250], dur: 0.24, onset: 'plosive' },
    { letter: 'E', f1: [280, 270], f2: [2300, 2350], dur: 0.24, onset: null },
    { letter: 'F', f1: [550, 550], f2: [1800, 1750], dur: 0.24, onset: 'fricative_end' },
    { letter: 'G', f1: [300, 280], f2: [2200, 2300], dur: 0.25, onset: 'plosive' },
    { letter: 'H', f1: [480, 380], f2: [1850, 2200], dur: 0.26, onset: 'fricative' },
    { letter: 'I', f1: [720, 400], f2: [1200, 2200], dur: 0.26, onset: null },
    { letter: 'J', f1: [480, 380], f2: [1850, 2200], dur: 0.26, onset: 'plosive' },
    { letter: 'K', f1: [480, 380], f2: [1850, 2200], dur: 0.26, onset: 'plosive' },
    { letter: 'L', f1: [550, 420], f2: [1750, 1100], dur: 0.25, onset: null },
    { letter: 'M', f1: [550, 300], f2: [1750, 1200], dur: 0.25, onset: 'nasal_end' },
    { letter: 'N', f1: [550, 290], f2: [1750, 1450], dur: 0.25, onset: 'nasal_end' },
    { letter: 'O', f1: [500, 350], f2: [900, 750], dur: 0.26, onset: null },
    { letter: 'P', f1: [300, 280], f2: [2200, 2300], dur: 0.24, onset: 'plosive' },
    { letter: 'Q', f1: [320, 300], f2: [2000, 850], dur: 0.27, onset: 'plosive' },
    { letter: 'R', f1: [700, 450], f2: [1150, 1300], dur: 0.26, onset: null },
    { letter: 'S', f1: [550, 550], f2: [1800, 1750], dur: 0.25, onset: 'fricative_end' },
    { letter: 'T', f1: [300, 280], f2: [2200, 2300], dur: 0.24, onset: 'plosive' },
    { letter: 'U', f1: [320, 300], f2: [2100, 880], dur: 0.25, onset: null },
    { letter: 'V', f1: [300, 280], f2: [2200, 2300], dur: 0.24, onset: 'voiced_fric' },
    { letter: 'W', f1: [350, 320], f2: [900, 850], dur: 0.28, onset: null },
    { letter: 'X', f1: [550, 550], f2: [1800, 1750], dur: 0.27, onset: 'fricative_end' },
    { letter: 'Y', f1: [700, 400], f2: [1200, 2200], dur: 0.27, onset: null },
    { letter: 'Z', f1: [300, 280], f2: [2200, 2300], dur: 0.25, onset: 'voiced_fric' }
  ];

  /**
   * Synthesizes a spoken A-to-Z vocal sequence using pure formant DSP.
   * Returns { buffer, segments } where segments maps each letter's start/end time.
   */
  function generateAlphabetTrack(sampleRate = DEFAULT_SAMPLE_RATE) {
    const gapSec = 0.06;
    const gapSamples = Math.round(gapSec * sampleRate);
    const rng = createRng(2026);

    let totalSamples = 0;
    const segments = [];
    for (const item of ALPHABET_PHONEMES) {
      const len = Math.round(item.dur * sampleRate);
      segments.push({
        letter: item.letter,
        startSample: totalSamples,
        endSample: totalSamples + len,
        startTime: totalSamples / sampleRate,
        endTime: (totalSamples + len) / sampleRate
      });
      totalSamples += len + gapSamples;
    }

    const buffer = new Float32Array(totalSamples);
    const f0 = 145; // Natural speaking pitch

    for (let idx = 0; idx < ALPHABET_PHONEMES.length; idx++) {
      const item = ALPHABET_PHONEMES[idx];
      const seg = segments[idx];
      const len = seg.endSample - seg.startSample;
      let p1 = 0;
      let p2 = 0;

      for (let i = 0; i < len; i++) {
        const prog = i / len;
        const t = i / sampleRate;
        const pitch = f0 * (1 - 0.06 * prog); // Gentle natural pitch contour
        const glottal = 0.35 * Math.sin(2 * Math.PI * pitch * t) + 0.15 * Math.sin(2 * Math.PI * 2 * pitch * t);

        const f1 = item.f1[0] + (item.f1[1] - item.f1[0]) * prog;
        const f2 = item.f2[0] + (item.f2[1] - item.f2[0]) * prog;
        p1 += (2 * Math.PI * f1) / sampleRate;
        p2 += (2 * Math.PI * f2) / sampleRate;

        const vowel = (glottal + 0.25 * Math.sin(p1) + 0.14 * Math.sin(p2)) * 0.65;
        let sample = vowel;

        // Envelope
        const attack = Math.min(1, i / (0.02 * sampleRate));
        const release = Math.min(1, (len - i) / (0.03 * sampleRate));
        let env = Math.min(attack, release);

        if (item.onset === 'plosive' && prog < 0.16) {
          sample = (rng() * 2 - 1) * 0.4 * (1 - prog / 0.16);
          env = 1;
        } else if (item.onset === 'fricative' && prog < 0.25) {
          sample = (rng() * 2 - 1) * 0.28;
          env = 1;
        } else if (item.onset === 'fricative_end' && prog > 0.72) {
          sample = (rng() * 2 - 1) * 0.25;
        } else if (item.onset === 'voiced_fric' && prog < 0.22) {
          sample = sample * 0.6 + (rng() * 2 - 1) * 0.15;
        } else if (item.onset === 'nasal_end' && prog > 0.65) {
          sample = 0.4 * Math.sin(2 * Math.PI * pitch * t);
        }

        buffer[seg.startSample + i] = Math.max(-0.9, Math.min(0.9, sample * env));
      }
    }

    return { buffer, segments, durationSec: totalSamples / sampleRate };
  }

  /**
   * Generates a built-in solo brass/trumpet-like musical loop (4 seconds) for ANC Lab.
   */
  function generateMusicalLoop(sampleRate = DEFAULT_SAMPLE_RATE) {
    const notes = [
      { freq: 392.00, dur: 0.45 }, // G4
      { freq: 440.00, dur: 0.45 }, // A4
      { freq: 493.88, dur: 0.45 }, // B4
      { freq: 587.33, dur: 0.65 }, // D5
      { freq: 523.25, dur: 0.45 }, // C5
      { freq: 493.88, dur: 0.45 }, // B4
      { freq: 440.00, dur: 0.55 }, // A4
      { freq: 392.00, dur: 0.55 }  // G4
    ];

    const totalSec = notes.reduce((acc, n) => acc + n.dur, 0);
    const totalSamples = Math.round(totalSec * sampleRate);
    const buffer = new Float32Array(totalSamples);

    let cursor = 0;
    for (const note of notes) {
      const len = Math.round(note.dur * sampleRate);
      for (let i = 0; i < len && cursor + i < totalSamples; i++) {
        const t = i / sampleRate;
        const attack = Math.min(1, i / (0.035 * sampleRate));
        const release = Math.min(1, (len - i) / (0.04 * sampleRate));
        const env = Math.min(attack, release);

        // Subtle vibrato + brass-like odd/even harmonic rolloff
        const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t);
        const f = note.freq * vib;
        const sig =
          0.42 * Math.sin(2 * Math.PI * f * t) +
          0.26 * Math.sin(2 * Math.PI * 2 * f * t) +
          0.16 * Math.sin(2 * Math.PI * 3 * f * t) +
          0.08 * Math.sin(2 * Math.PI * 4 * f * t) +
          0.04 * Math.sin(2 * Math.PI * 5 * f * t);

        buffer[cursor + i] = sig * env * 0.72;
      }
      cursor += len;
    }

    return buffer;
  }

  /**
   * Computes the mathematical sample-by-sample sum of Track 1 (+1) and Track 2 (-1)
   * with an integer sample offset for Track 2.
   * Used for both the Combined Output oscilloscope and unit-test verification.
   */
  function computePhaseCancellationSum(track1Buffer, offsetSamples = 0, track1Active = true, track2Active = true) {
    const len = track1Buffer.length;
    const sum = new Float32Array(len);
    const shift = Math.round(offsetSamples);

    let maxAbs = 0;
    let sumSq = 0;

    for (let i = 0; i < len; i++) {
      const s1 = track1Active ? track1Buffer[i] : 0;
      let s2 = 0;
      if (track2Active) {
        // Wrap around seamlessly for continuous loop modeling
        const srcIdx = ((i - shift) % len + len) % len;
        s2 = -track1Buffer[srcIdx];
      }
      const combined = s1 + s2;
      sum[i] = combined;
      const absVal = Math.abs(combined);
      if (absVal > maxAbs) maxAbs = absVal;
      sumSq += combined * combined;
    }

    return {
      sum,
      maxAbs,
      rms: Math.sqrt(sumSq / len)
    };
  }

  /**
   * Computes DelayNode delay time in seconds for Track 2 given sample offset.
   * Baseline is 50ms so negative offsets (-500 samples) remain >= 0s.
   */
  function computeTrackDelays(offsetSamples, sampleRate = DEFAULT_SAMPLE_RATE) {
    const clampedOffset = Math.max(-500, Math.min(500, Math.round(offsetSamples)));
    const offsetSec = clampedOffset / sampleRate;
    return {
      track1DelaySec: BASE_DELAY_SECONDS,
      track2DelaySec: Math.max(0, BASE_DELAY_SECONDS + offsetSec),
      offsetSamples: clampedOffset,
      offsetMs: offsetSec * 1000
    };
  }

  /**
   * Determines the ANC Lab status badge state.
   */
  function getANCStatus(track1Active, track2Active, offsetSamples) {
    if (!track1Active && !track2Active) {
      return {
        code: 'SILENCE_OFF',
        label: 'SILENCE (Both OFF)',
        tone: 'muted'
      };
    }
    if (track1Active !== track2Active) {
      return {
        code: 'SINGLE_ACTIVE',
        label: 'PLAYING AUDIO (Single Track Active)',
        tone: 'accent'
      };
    }
    if (Math.round(offsetSamples) === 0) {
      return {
        code: 'COMPLETE_SILENCE',
        label: 'COMPLETE SILENCE — WAVES CANCELLED (Offset = 0 samples)',
        tone: 'success'
      };
    }
    return {
      code: 'COMB_FILTERING',
      label: 'COMB FILTERING / PARTIAL CANCELLATION (Offset ≠ 0)',
      tone: 'warning'
    };
  }

  const SoundEngine = {
    DEFAULT_SAMPLE_RATE,
    BASE_DELAY_SECONDS,
    ALPHABET_PHONEMES,
    generateDCBuffer,
    getSquareWaveMetrics,
    generateSquareWave,
    generateSineWave,
    generatePhoneme,
    generateAlphabetTrack,
    generateMusicalLoop,
    computePhaseCancellationSum,
    computeTrackDelays,
    getANCStatus
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SoundEngine;
  } else {
    root.SoundEngine = SoundEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
