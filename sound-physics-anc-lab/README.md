# 🔊 SoundLab: Interactive Sound Physics & ANC Lab

An interactive, 100% client-side **Audio Waveform & Phase Cancellation Lab** built with the Web Audio API and pure ES6+ DSP. Explore why static DC offsets are silent, how speech organs shape pressure waves, and how 180°-inverted anti-sound achieves sample-locked **Active Noise Cancellation (ANC)**.

---

## ✨ Key Features

### 1. Wave & Amplitude Lab (DC Offset vs. Vibration)
- **Constant DC Offset Generator:** Play flat `+0.75`, `-0.75`, and `0.0` buffers to hear that static speaker displacement only clicks at start/stop.
- **Interactive Square Wave Synthesizer:** Adjust frequency (`1 Hz – 1000 Hz`), low amplitude (`-1.0` to `1.0`), and high amplitude (`-1.0` to `1.0`) with **auto-normalization disabled**.
- **Asymmetric vs. Symmetric Presets:** Compare `[0.0 to +0.5]`, `[-0.5 to 0.0]`, `[+0.05 to 0.0]`, and `[-1.0 to +1.0]` on a fixed `[-1.1, +1.1]` oscilloscope to prove hearing depends on peak-to-peak swing ($\Delta A$).

### 2. Speech & Alphabet Waveforms (Phonetics Explorer)
- **Isolated Consonant Synthesizer (Pure DSP):**
  - **Plosive (`/k/`):** Silence gap → exponential decaying high-energy noise burst → silence.
  - **Nasal (`/n/`):** Smooth `150 Hz` fundamental + `300 Hz` overtone.
  - **Liquid (`/r/`):** Voiced `150 Hz` fundamental + downward-gliding formant (`1400 Hz → 1000 Hz`).
- **A-to-Z Alphabet Sequence:** Synthesized 26-letter vocal track with live letter highlighting, synchronized waveform, and real-time FFT spectrum.

### 3. Live ANC Cancellation Lab (Destructive Interference)
- **4 Audio Sources:** Built-in solo brass loop, 60-second continuous square/sine tone generator, spoken A-to-Z track, or user-uploaded `.wav` / `.mp3` files.
- **Sample-Locked Dual Tracks:** Track 1 (`+1.0`) and Track 2 (`-1.0` via `GainNode`) start at the exact same `AudioContext.currentTime` timestamp.
- **Comb Filtering Explorer:** Route both tracks through `50 ms` baseline `DelayNode`s for bidirectional `-500` to `+500` sample shifting, with `-10`, `-1`, `Snap to 0`, `+1`, `+10` controls and a live `Track 1 + Track 2` sum oscilloscope.

---

## 🛠 Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, ES6+ JavaScript, HTML5 `<canvas>`
- **Audio Engine:** Web Audio API (`AudioContext`, `GainNode`, `DelayNode`, `AnalyserNode`, `AudioBufferSourceNode`)
- **Server / Container:** Standalone Python 3 `http.server` & Alpine Nginx Docker container

---

## 🚀 How to Run

### Option 1: Direct in Browser
Open `index.html` directly in any modern browser.

### Option 2: Standalone Python Server
```bash
python server.py --open
```

### Option 3: Docker Container
```bash
docker build -t sound-physics-anc-lab .
docker run -p 8080:8080 sound-physics-anc-lab
```

### Run Automated Tests
```bash
node test_app.js
```
