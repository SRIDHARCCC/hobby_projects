/**
 * SortLab - Interactive Bubble, Selection & Merge Sort Visualizer
 */

// Application State
const state = {
  mode: 'single', // 'single' or 'compare'
  algo1: 'bubble', // 'bubble', 'selection', or 'merge'
  algo2: 'selection',
  algo3: 'merge',
  arraySize: 15,
  speedLevel: 3,
  preset: 'random',
  initialArray: [],
  
  // Execution controllers
  isRunning: false,
  isPaused: false,
  timerId: null,

  // Engine instances
  engine1: null,
  engine2: null,
  engine3: null,

  // Sound state (default OFF)
  soundEnabled: false
};

let audioCtx = null;

function ensureAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(soundMeta, maxVal) {
  if (!state.soundEnabled || state.mode !== 'single' || !audioCtx || !soundMeta) return;
  if (typeof soundMeta.value !== 'number') return;

  const ctx = audioCtx;
  if (ctx.state === 'suspended') return;

  const safeMax = Math.max(maxVal, 1);
  const ratio = Math.max(0, Math.min(1, soundMeta.value / safeMax));
  const freq = 220 + ratio * 580;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = soundMeta.type === 'compare' ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.06);
}

const SPEED_DELAYS = {
  1: 650, // Very slow
  2: 320, // Slow
  3: 150, // Medium
  4: 60,  // Fast
  5: 15   // Very fast
};

const SPEED_LABELS = {
  1: 'Slowest',
  2: 'Slow',
  3: 'Medium',
  4: 'Fast',
  5: 'Lightning'
};

// DOM Elements
const singleModeBtn = document.getElementById('singleModeBtn');
const compareModeBtn = document.getElementById('compareModeBtn');
const visualizerContainer = document.getElementById('visualizerContainer');
const panel2 = document.getElementById('panel2');
const panel3 = document.getElementById('panel3');

const arraySizeInput = document.getElementById('arraySize');
const sizeVal = document.getElementById('sizeVal');
const sortSpeedInput = document.getElementById('sortSpeed');
const speedVal = document.getElementById('speedVal');
const arrayPresetSelect = document.getElementById('arrayPreset');

const newArrayBtn = document.getElementById('newArrayBtn');
const playBtn = document.getElementById('playBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stepBtn = document.getElementById('stepBtn');
const resetBtn = document.getElementById('resetBtn');
const soundToggleBtn = document.getElementById('soundToggleBtn');

const algoSelect1 = document.getElementById('algoSelect1');
const complexityTag1 = document.getElementById('complexityTag1');
const swapLabel1 = document.getElementById('swapLabel1');
const conceptTitle1 = document.getElementById('conceptTitle1');
const conceptBody1 = document.getElementById('conceptBody1');

// Concept descriptions for Single View toggle
const ALGO_CONCEPTS = {
  bubble: {
    title: '💡 How Bubble Sort Works',
    complexity: 'Time: O(n²) | Space: O(1)',
    body: `
      <p><strong>Mechanism:</strong> Iterates through the list, comparing adjacent items <code>(A[j], A[j+1])</code>. If they are in the wrong order, it swaps them.</p>
      <p><strong>Why "Bubble"?</strong> With each complete pass, the largest remaining unsorted element "bubbles up" to its correct final place at the end of the list.</p>
      <div class="code-preview">
        <pre><code>for (let i = 0; i &lt; n - 1; i++) {
  for (let j = 0; j &lt; n - i - 1; j++) {
    if (arr[j] &gt; arr[j + 1]) {
      swap(arr[j], arr[j + 1]);
    }
  }
}</code></pre>
      </div>`
  },
  selection: {
    title: '💡 How Selection Sort Works',
    complexity: 'Time: O(n²) | Space: O(1)',
    body: `
      <p><strong>Mechanism:</strong> Divides the array into a sorted portion and an unsorted portion. Scans the unsorted portion to find the <em>absolute minimum</em>, then places it at the front.</p>
      <p><strong>Key Feature:</strong> Performs significantly fewer writes/swaps than Bubble Sort (at most <strong>1 swap per pass</strong>), but always takes O(n²) comparisons.</p>
      <div class="code-preview">
        <pre><code>for (let i = 0; i &lt; n - 1; i++) {
  let minIdx = i;
  for (let j = i + 1; j &lt; n; j++) {
    if (arr[j] &lt; arr[minIdx]) minIdx = j;
  }
  if (minIdx !== i) swap(arr[i], arr[minIdx]);
}</code></pre>
      </div>`
  },
  merge: {
    title: '💡 How Merge Sort Works',
    complexity: 'Time: O(n log n) | Space: O(n)',
    body: `
      <p><strong>Mechanism:</strong> A classic <em>Divide and Conquer</em> algorithm. Recursively divides the array into halves until subarrays contain a single item, then repeatedly merges two sorted halves back together in linear time.</p>
      <p><strong>Key Feature:</strong> Consistently finishes in <strong>O(n log n)</strong> comparisons regardless of initial array ordering, drastically outperforming O(n²) quadratic sorts.</p>
      <div class="code-preview">
        <pre><code>function mergeSort(arr, l, r) {
  if (l &gt;= r) return;
  const m = Math.floor((l + r) / 2);
  mergeSort(arr, l, m);
  mergeSort(arr, m + 1, r);
  merge(arr, l, m, r);
}</code></pre>
      </div>`
  },
  insertion: {
    title: '💡 How Insertion Sort Works',
    complexity: 'Time: O(n²) | Space: O(1)',
    body: `
      <p><strong>Mechanism:</strong> Builds the sorted array one item at a time. Picks the next <em>key</em> element and shifts larger sorted elements right until the key fits into its proper slot.</p>
      <p><strong>Key Feature:</strong> Adaptive and fast (<strong>O(n)</strong>) on nearly-sorted or small arrays, and preserves relative order of equal items (stable).</p>
      <div class="code-preview">
        <pre><code>for (let i = 1; i &lt; n; i++) {
  const key = arr[i];
  let j = i - 1;
  while (j &gt;= 0 &amp;&amp; arr[j] &gt; key) {
    arr[j + 1] = arr[j];
    j--;
  }
  arr[j + 1] = key;
}</code></pre>
      </div>`
  },
  quick: {
    title: '💡 How Quick Sort Works',
    complexity: 'Time: O(n log n) avg | Space: O(log n)',
    body: `
      <p><strong>Mechanism:</strong> Picks a <em>pivot</em> element and partitions the subarray so values smaller than the pivot move left and larger values move right, locking the pivot in its final position before recursing.</p>
      <p><strong>Key Feature:</strong> In-place divide-and-conquer with strong cache locality, typically the fastest general-purpose sort in practice.</p>
      <div class="code-preview">
        <pre><code>function quickSort(arr, low, high) {
  if (low &gt;= high) return;
  const p = partition(arr, low, high);
  quickSort(arr, low, p - 1);
  quickSort(arr, p + 1, high);
}</code></pre>
      </div>`
  }
};

/**
 * Creates an execution engine for a specific algorithm on an array
 */
class SortEngine {
  constructor(panelIndex, algoType) {
    this.panelIndex = panelIndex;
    this.algoType = algoType;
    this.barsContainer = document.getElementById(`barsContainer${panelIndex}`);
    this.compElement = document.getElementById(`compCount${panelIndex}`);
    this.swapElement = document.getElementById(`swapCount${panelIndex}`);
    this.statusElement = document.getElementById(`statusText${panelIndex}`);
    this.explanationElement = document.getElementById(`explanationText${panelIndex}`);
    
    this.array = [];
    this.stats = { comparisons: 0, swaps: 0 };
    this.comparisons = 0;
    this.swaps = 0;
    this.generator = null;
    this.isFinished = false;
  }

  init(sourceArray) {
    this.array = [...sourceArray];
    this.stats = { comparisons: 0, swaps: 0 };
    this.comparisons = 0;
    this.swaps = 0;
    this.isFinished = false;
    this.generator = this.createGenerator();
    this.updateStats();
    this.setStatus('Ready', 'status-ready');
    this.setExplanation('Array loaded. Click "Start Sort" or "Step" to observe the algorithm in action.');
    this.renderBars();
  }

  setStatus(text, className) {
    this.statusElement.textContent = text;
    this.statusElement.className = className;
  }

  setExplanation(text) {
    this.explanationElement.innerHTML = text;
  }

  updateStats() {
    this.comparisons = this.stats.comparisons;
    this.swaps = this.stats.swaps;
    this.compElement.textContent = this.comparisons;
    this.swapElement.textContent = this.swaps;
  }

  createGenerator() {
    return SortingEngine.createGenerator(this.algoType, this.array, this.stats);
  }

  renderBars(highlights = {}) {
    this.barsContainer.innerHTML = '';
    const maxVal = Math.max(...this.array, 100);
    const count = this.array.length;

    this.array.forEach((val, idx) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'bar-wrapper';

      const valLabel = document.createElement('span');
      valLabel.className = 'bar-val';
      // If array is dense, show values for fewer elements or smaller font
      valLabel.textContent = count <= 25 ? val : '';

      const bar = document.createElement('div');
      bar.className = 'bar';
      
      const heightPercent = Math.max(10, Math.round((val / maxVal) * 88));
      bar.style.height = `${heightPercent}%`;

      // Apply highlights
      if (highlights.sorted && highlights.sorted.has(idx)) {
        bar.classList.add('sorted');
      } else if (highlights.swapping && highlights.swapping.includes(idx)) {
        bar.classList.add('swapping');
      } else if (highlights.overwriting && highlights.overwriting.includes(idx)) {
        bar.classList.add('overwriting');
      } else if (highlights.pivot !== undefined && highlights.pivot === idx) {
        bar.classList.add('pivot');
      } else if (highlights.min !== undefined && highlights.min === idx) {
        bar.classList.add('min-candidate');
      } else if (highlights.comparing && highlights.comparing.includes(idx)) {
        bar.classList.add('comparing');
      }

      if (highlights.range && idx >= highlights.range[0] && idx <= highlights.range[1]) {
        bar.classList.add('active-range');
      }

      wrapper.appendChild(valLabel);
      wrapper.appendChild(bar);
      this.barsContainer.appendChild(wrapper);
    });
  }

  step() {
    if (this.isFinished || !this.generator) return true;
    const result = this.generator.next();
    this.updateStats();

    if (result.value) {
      this.renderBars(result.value.highlights || {});
      if (result.value.explanation) {
        this.setExplanation(result.value.explanation);
      }
      if (this.panelIndex === 1 && result.value.sound) {
        playTone(result.value.sound, Math.max(...this.array, 100));
      }
    }

    if (result.done) {
      this.isFinished = true;
      this.setStatus('Completed 🎉', 'status-done');
      return true;
    }
    return false;
  }
}

// Array Generation Utilities
function generateArray(size, type) {
  const result = [];
  switch (type) {
    case 'reversed': {
      const step = Math.floor(90 / size);
      for (let i = 0; i < size; i++) {
        result.push(95 - i * step);
      }
      break;
    }
    case 'nearlySorted': {
      const step = Math.floor(85 / size);
      for (let i = 0; i < size; i++) {
        result.push(10 + i * step);
      }
      // Swap 2 or 3 random pairs
      const swaps = Math.max(1, Math.floor(size / 5));
      for (let s = 0; s < swaps; s++) {
        const i1 = Math.floor(Math.random() * size);
        const i2 = Math.floor(Math.random() * size);
        const temp = result[i1];
        result[i1] = result[i2];
        result[i2] = temp;
      }
      break;
    }
    case 'fewUnique': {
      const uniqueValues = [20, 45, 70, 92];
      for (let i = 0; i < size; i++) {
        result.push(uniqueValues[Math.floor(Math.random() * uniqueValues.length)]);
      }
      break;
    }
    case 'random':
    default: {
      for (let i = 0; i < size; i++) {
        result.push(Math.floor(Math.random() * 88) + 12);
      }
      break;
    }
  }
  return result;
}

// Main Flow Control
function initVisualizers() {
  stopAutoPlay();
  state.initialArray = generateArray(state.arraySize, state.preset);
  
  state.engine1 = new SortEngine(1, state.algo1);
  state.engine1.init(state.initialArray);

  if (state.mode === 'compare') {
    state.engine2 = new SortEngine(2, 'selection');
    state.engine2.init(state.initialArray);

    state.engine3 = new SortEngine(3, 'merge');
    state.engine3.init(state.initialArray);
  }

  updateControlsState({ running: false });
}

function resetCurrentArray() {
  stopAutoPlay();
  state.engine1 = new SortEngine(1, state.algo1);
  state.engine1.init(state.initialArray);

  if (state.mode === 'compare') {
    state.engine2 = new SortEngine(2, 'selection');
    state.engine2.init(state.initialArray);

    state.engine3 = new SortEngine(3, 'merge');
    state.engine3.init(state.initialArray);
  }

  updateControlsState({ running: false });
}

function stepForward() {
  const finished1 = state.engine1 && state.engine1.isFinished;
  const finished2 = !state.engine2 || state.engine2.isFinished;
  const finished3 = !state.engine3 || state.engine3.isFinished;

  if (finished1 && finished2 && finished3) {
    return;
  }

  if (!finished1) {
    state.engine1.setStatus('Stepping...', 'status-running');
    state.engine1.step();
  }

  if (state.mode === 'compare' && state.engine2 && !finished2) {
    state.engine2.setStatus('Stepping...', 'status-running');
    state.engine2.step();
  }

  if (state.mode === 'compare' && state.engine3 && !finished3) {
    state.engine3.setStatus('Stepping...', 'status-running');
    state.engine3.step();
  }

  checkAllFinished();
}

function startAutoPlay() {
  if (state.isRunning) return;

  state.isRunning = true;
  state.isPaused = false;
  updateControlsState({ running: true });

  if (state.engine1 && !state.engine1.isFinished) state.engine1.setStatus('Sorting...', 'status-running');
  if (state.engine2 && !state.engine2.isFinished) state.engine2.setStatus('Sorting...', 'status-running');
  if (state.engine3 && !state.engine3.isFinished) state.engine3.setStatus('Sorting...', 'status-running');

  runLoop();
}

function runLoop() {
  if (!state.isRunning || state.isPaused) return;

  const done1 = state.engine1.step();
  let done2 = true;
  if (state.mode === 'compare' && state.engine2) {
    done2 = state.engine2.step();
  }
  let done3 = true;
  if (state.mode === 'compare' && state.engine3) {
    done3 = state.engine3.step();
  }

  if (done1 && done2 && done3) {
    stopAutoPlay();
    checkAllFinished();
    return;
  }

  const delay = SPEED_DELAYS[state.speedLevel] || 150;
  state.timerId = setTimeout(runLoop, delay);
}

function pauseAutoPlay() {
  state.isPaused = true;
  state.isRunning = false;
  if (state.timerId) clearTimeout(state.timerId);
  updateControlsState({ running: false, paused: true });

  if (state.engine1 && !state.engine1.isFinished) state.engine1.setStatus('Paused', 'status-ready');
  if (state.engine2 && !state.engine2.isFinished) state.engine2.setStatus('Paused', 'status-ready');
  if (state.engine3 && !state.engine3.isFinished) state.engine3.setStatus('Paused', 'status-ready');
}

function stopAutoPlay() {
  state.isRunning = false;
  state.isPaused = false;
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
}

function checkAllFinished() {
  const finished1 = state.engine1 && state.engine1.isFinished;
  const finished2 = !state.engine2 || state.engine2.isFinished;
  const finished3 = !state.engine3 || state.engine3.isFinished;

  if (finished1 && finished2 && finished3) {
    stopAutoPlay();
    updateControlsState({ running: false, finished: true });
  }
}

function updateControlsState({ running = false, paused = false, finished = false }) {
  playBtn.disabled = running;
  pauseBtn.disabled = !running;
  stepBtn.disabled = running || finished;
  newArrayBtn.disabled = running;
  arraySizeInput.disabled = running;
  arrayPresetSelect.disabled = running;
  algoSelect1.disabled = running;

  if (finished) {
    playBtn.disabled = true;
  }
}

// Event Listeners
singleModeBtn.addEventListener('click', () => {
  if (state.mode === 'single') return;
  state.mode = 'single';
  singleModeBtn.classList.add('active');
  compareModeBtn.classList.remove('active');
  visualizerContainer.classList.remove('compare-layout');
  visualizerContainer.classList.add('single-layout');
  panel2.classList.add('hidden');
  panel3.classList.add('hidden');
  initVisualizers();
});

compareModeBtn.addEventListener('click', () => {
  if (state.mode === 'compare') return;
  state.mode = 'compare';
  compareModeBtn.classList.add('active');
  singleModeBtn.classList.remove('active');
  visualizerContainer.classList.remove('single-layout');
  visualizerContainer.classList.add('compare-layout');
  panel2.classList.remove('hidden');
  panel3.classList.remove('hidden');
  
  // In compare mode, panel 1 is Bubble Sort
  state.algo1 = 'bubble';
  algoSelect1.value = 'bubble';
  updateConceptExplanation('bubble');
  initVisualizers();
});

algoSelect1.addEventListener('change', (e) => {
  state.algo1 = e.target.value;
  updateConceptExplanation(state.algo1);
  initVisualizers();
});

function updateConceptExplanation(algo) {
  const data = ALGO_CONCEPTS[algo];
  if (data) {
    conceptTitle1.textContent = data.title;
    conceptBody1.innerHTML = data.body;
    if (complexityTag1 && data.complexity) {
      complexityTag1.textContent = data.complexity;
    }
    if (swapLabel1) {
      swapLabel1.textContent = algo === 'merge' ? 'Writes / Merges' : (algo === 'insertion' ? 'Shifts' : 'Swaps');
    }
  }
}

arraySizeInput.addEventListener('input', (e) => {
  state.arraySize = parseInt(e.target.value, 10);
  sizeVal.textContent = state.arraySize;
  initVisualizers();
});

sortSpeedInput.addEventListener('input', (e) => {
  state.speedLevel = parseInt(e.target.value, 10);
  speedVal.textContent = SPEED_LABELS[state.speedLevel];
});

arrayPresetSelect.addEventListener('change', (e) => {
  state.preset = e.target.value;
  initVisualizers();
});

newArrayBtn.addEventListener('click', () => {
  initVisualizers();
});

playBtn.addEventListener('click', () => {
  startAutoPlay();
});

pauseBtn.addEventListener('click', () => {
  pauseAutoPlay();
});

stepBtn.addEventListener('click', () => {
  stepForward();
});

resetBtn.addEventListener('click', () => {
  resetCurrentArray();
});

if (soundToggleBtn) {
  soundToggleBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    if (state.soundEnabled) {
      ensureAudioContext();
      soundToggleBtn.textContent = '🔊 Sound: ON';
      soundToggleBtn.classList.add('sound-on');
      soundToggleBtn.setAttribute('aria-pressed', 'true');
    } else {
      soundToggleBtn.textContent = '🔇 Sound: OFF';
      soundToggleBtn.classList.remove('sound-on');
      soundToggleBtn.setAttribute('aria-pressed', 'false');
    }
  });
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', () => {
  initVisualizers();
});
