/**
 * Automated Verification & Unit Test Suite for SoundLab: Sound Physics & ANC Lab
 */
const fs = require('fs');
const path = require('path');
const SoundEngine = require('./audio-engine.js');

console.log('=== Running Verification for SoundLab: Sound Physics & ANC Lab ===');

let allPassed = true;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ❌ FAILED: ${message}`);
    allPassed = false;
  }
}

// 1. Required Files Check
console.log('\n[Phase 1] Checking Required Repository Files:');
const requiredFiles = [
  'index.html',
  'style.css',
  'app.js',
  'audio-engine.js',
  'server.py',
  'Dockerfile',
  'nginx.conf',
  '.dockerignore',
  'README.md'
];

requiredFiles.forEach(file => {
  const p = path.join(__dirname, file);
  if (!fs.existsSync(p) || fs.statSync(p).size === 0) {
    console.error(`  ❌ Missing or empty file: ${file}`);
    allPassed = false;
  } else {
    console.log(`  ✓ Verified ${file} (${fs.statSync(p).size} bytes)`);
  }
});

// 2. Module 1: DC Offset & Square Wave Non-Normalization Tests
console.log('\n[Phase 2] Verifying DC Offset & Square Wave DSP:');

const dcPos = SoundEngine.generateDCBuffer(0.75, 0.1, 48000);
assert(dcPos.length === 4800, 'DC buffer length matches duration * sampleRate');
assert(dcPos.every(v => Math.abs(v - 0.75) < 1e-6), 'DC +0.75 buffer stays flat at +0.75 without normalization');

const dcNeg = SoundEngine.generateDCBuffer(-0.75, 0.1, 48000);
assert(dcNeg.every(v => Math.abs(v + 0.75) < 1e-6), 'DC -0.75 buffer stays flat at -0.75');

const sqPos = SoundEngine.generateSquareWave(200, 0.0, 0.5, 0.05, 48000);
const sqNeg = SoundEngine.generateSquareWave(200, -0.5, 0.0, 0.05, 48000);
const sqQuiet = SoundEngine.generateSquareWave(200, 0.0, 0.05, 0.05, 48000);

assert(Math.max(...sqPos) === 0.5 && Math.min(...sqPos) === 0.0, 'Square wave [0.0, 0.5] preserves exact bounds (no auto-normalization)');
assert(Math.max(...sqNeg) === 0.0 && Math.min(...sqNeg) === -0.5, 'Square wave [-0.5, 0.0] preserves exact bounds');
assert(Math.abs(Math.max(...sqQuiet) - 0.05) < 1e-6, 'Square wave [0.0, 0.05] preserves low amplitude without normalization');

const mPos = SoundEngine.getSquareWaveMetrics(200, 0.0, 0.5, 48000);
const mNeg = SoundEngine.getSquareWaveMetrics(200, -0.5, 0.0, 48000);
assert(mPos.peakToPeak === mNeg.peakToPeak && mPos.peakToPeak === 0.5, 'Asymmetric [0.0, +0.5] and [-0.5, 0.0] share identical ΔA = 0.5');
assert(mPos.dcOffset === 0.25 && mNeg.dcOffset === -0.25, 'DC offsets are +0.25 and -0.25 respectively');
assert(mPos.samplesPerHalfCycle === 120, 'Samples per half-cycle at 200 Hz / 48 kHz === 120');

// 3. Module 2: Phonetics & A-to-Z Alphabet Synthesis Tests
console.log('\n[Phase 3] Verifying Phonetics & A-to-Z Synthesis:');

const kWave = SoundEngine.generatePhoneme('k', 48000);
const nWave = SoundEngine.generatePhoneme('n', 48000);
const rWave = SoundEngine.generatePhoneme('r', 48000);

assert(kWave.length === 28800, 'Phoneme /k/ generates 0.6s buffer');
assert(kWave[0] === 0 && kWave[100] === 0, 'Phoneme /k/ starts with silence gap before plosive burst');
assert(Math.max(...kWave.map(Math.abs)) > 0.1, 'Phoneme /k/ contains high-energy plosive burst');
assert(Math.max(...nWave.map(Math.abs)) > 0.4, 'Phoneme /n/ generates voiced nasal waveform');
assert(Math.max(...rWave.map(Math.abs)) > 0.4, 'Phoneme /r/ generates voiced liquid waveform');

const alpha = SoundEngine.generateAlphabetTrack(48000);
assert(alpha.segments.length === 26, 'A-to-Z sequence contains all 26 letter segments');
assert(alpha.segments[0].letter === 'A' && alpha.segments[25].letter === 'Z', 'Segments span A through Z');
assert(alpha.buffer.length > 48000 * 5, 'A-to-Z buffer spans >5 seconds of synthesized speech');

// 4. Module 3: Phase Cancellation & Comb Filtering Tests
console.log('\n[Phase 4] Verifying 180° Phase Cancellation & Comb Filtering:');

const musicBuf = SoundEngine.generateMusicalLoop(48000);
assert(musicBuf.length > 48000 * 3, 'Musical loop buffer generated (>3 seconds)');

// At 0 sample offset, Track 1 + (-Track 1) MUST be exact 0.0 silence
const cancelZero = SoundEngine.computePhaseCancellationSum(musicBuf, 0, true, true);
assert(cancelZero.maxAbs === 0 && cancelZero.rms === 0, 'Offset = 0 samples yields exact 0.0 mathematical silence (maxAbs === 0, rms === 0)');

// At ±1 to ±50 samples offset, comb filtering occurs (non-zero residual)
const comb1 = SoundEngine.computePhaseCancellationSum(musicBuf, 1, true, true);
const comb25 = SoundEngine.computePhaseCancellationSum(musicBuf, 25, true, true);
const combNeg10 = SoundEngine.computePhaseCancellationSum(musicBuf, -10, true, true);
assert(comb1.rms > 0 && comb25.rms > comb1.rms, 'Nudging offset (+1, +25 samples) produces increasing comb-filtering residual');
assert(combNeg10.rms > 0, 'Negative sample offset (-10 samples) produces comb-filtering residual');

// DelayNode bidirectional math
const dNeg500 = SoundEngine.computeTrackDelays(-500, 48000);
const dZero = SoundEngine.computeTrackDelays(0, 48000);
const dPos500 = SoundEngine.computeTrackDelays(500, 48000);
assert(dNeg500.track2DelaySec > 0 && dNeg500.track2DelaySec < dZero.track1DelaySec, 'Offset -500 samples shifts Track 2 backward while staying >= 0s');
assert(dZero.track2DelaySec === dZero.track1DelaySec, 'Offset 0 samples aligns Track 1 and Track 2 delays identically');
assert(dPos500.track2DelaySec > dPos500.track1DelaySec, 'Offset +500 samples shifts Track 2 forward');

// Status badge states
assert(SoundEngine.getANCStatus(false, false, 0).code === 'SILENCE_OFF', 'Badge: SILENCE (Both OFF)');
assert(SoundEngine.getANCStatus(true, false, 0).code === 'SINGLE_ACTIVE', 'Badge: PLAYING AUDIO (Single Track Active)');
assert(SoundEngine.getANCStatus(true, true, 0).code === 'COMPLETE_SILENCE', 'Badge: COMPLETE SILENCE — WAVES CANCELLED (Offset = 0 samples)');
assert(SoundEngine.getANCStatus(true, true, 12).code === 'COMB_FILTERING', 'Badge: COMB FILTERING / PARTIAL CANCELLATION (Offset ≠ 0)');

if (!allPassed) {
  console.error('\n❌ Some verification checks failed.');
  process.exit(1);
}

console.log('\n🎉 All SoundLab verification checks passed!');
