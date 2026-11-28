/**
 * test_app.js
 * Automated Node.js integration verification suite for MetricLab (confusion-matrix-visualizer).
 * Verifies mathematical accuracy, edge-case resilience, and file integrity.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const MetricsEngine = require('./metrics-engine');

console.log('🧪 Starting MetricLab Test Suite...\n');

let passedTests = 0;
let totalTests = 0;

function test(description, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ ${description}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${description}`);
    console.error(err);
    process.exit(1);
  }
}

// 1. Standard Confusion Matrix Metrics Tests
test('Standard Matrix (TP=80, FP=20, FN=10, TN=90)', () => {
  const m = MetricsEngine.calculateMetrics(80, 20, 10, 90);

  // Precision = 80 / (80 + 20) = 80 / 100 = 0.8
  assert.strictEqual(m.core.precision, 0.8, 'Precision should be 0.8');
  assert.strictEqual(m.core.precisionUndefined, false);

  // Recall = 80 / (80 + 10) = 80 / 90 = 8/9 ≈ 0.8888888888888888
  assert(Math.abs(m.core.recall - (80 / 90)) < 1e-9, 'Recall should be 8/9');
  assert.strictEqual(m.core.recallUndefined, false);

  // F1 = 2 * (0.8 * 8/9) / (0.8 + 8/9) = 160 / 190 ≈ 0.842105263
  const expectedF1 = (2 * 80) / (2 * 80 + 20 + 10);
  assert(Math.abs(m.core.f1 - expectedF1) < 1e-9, 'F1 score should match harmonic mean');

  // Specificity = 90 / (90 + 20) = 90 / 110 = 9/11 ≈ 0.8181818
  assert(Math.abs(m.extended.specificity - (90 / 110)) < 1e-9);

  // Accuracy = (80 + 90) / 200 = 170 / 200 = 0.85
  assert.strictEqual(m.extended.accuracy, 0.85);

  // FPR = 20 / 110, FNR = 10 / 90
  assert(Math.abs(m.extended.fpr - (20 / 110)) < 1e-9);
  assert(Math.abs(m.extended.fnr - (10 / 90)) < 1e-9);
});

// 2. Edge Case Tests: All Zeros
test('Zero Counts Handled Gracefully (Zero Division Safety)', () => {
  const m = MetricsEngine.calculateMetrics(0, 0, 0, 0);
  assert.strictEqual(m.core.precision, 0);
  assert.strictEqual(m.core.precisionUndefined, true);
  assert.strictEqual(m.core.recall, 0);
  assert.strictEqual(m.core.recallUndefined, true);
  assert.strictEqual(m.core.f1, 0);
  assert.strictEqual(m.extended.accuracy, 0);
  assert.strictEqual(m.extended.mcc, 0);
});

// 3. Perfect Classifier Test
test('Perfect Classification (TP=100, FP=0, FN=0, TN=100)', () => {
  const m = MetricsEngine.calculateMetrics(100, 0, 0, 100);
  assert.strictEqual(m.core.precision, 1.0);
  assert.strictEqual(m.core.recall, 1.0);
  assert.strictEqual(m.core.f1, 1.0);
  assert.strictEqual(m.extended.accuracy, 1.0);
  assert.strictEqual(m.extended.specificity, 1.0);
  assert.strictEqual(m.extended.mcc, 1.0);
});

// 4. Worst Classifier Test (All Errors)
test('Worst Classification (TP=0, FP=100, FN=100, TN=0)', () => {
  const m = MetricsEngine.calculateMetrics(0, 100, 100, 0);
  assert.strictEqual(m.core.precision, 0.0);
  assert.strictEqual(m.core.recall, 0.0);
  assert.strictEqual(m.core.f1, 0.0);
  assert.strictEqual(m.extended.accuracy, 0.0);
  assert.strictEqual(m.extended.specificity, 0.0);
  assert.strictEqual(m.extended.mcc, -1.0);
});

// 5. Imbalanced Class Test (Accuracy Paradox)
test('Class Imbalance Detection (High Accuracy, Low F1)', () => {
  const m = MetricsEngine.calculateMetrics(5, 5, 20, 970);
  // Accuracy = 975 / 1000 = 97.5%
  assert.strictEqual(m.extended.accuracy, 0.975);
  // Recall = 5 / 25 = 20%
  assert.strictEqual(m.core.recall, 0.2);
  // Precision = 5 / 10 = 50%
  assert.strictEqual(m.core.precision, 0.5);
  // F1 = 2*(0.5*0.2)/(0.7) = 0.2/0.7 ≈ 0.2857
  assert(m.core.f1 < 0.3, 'F1 should expose poor performance despite 97.5% accuracy');
});

// 6. Iso-F1 Curve Generation Test
test('Iso-F1 Curve Point Calculation', () => {
  const curve = MetricsEngine.generateIsoF1Curve(0.5, 50);
  assert(curve.length > 0, 'Curve should contain points');
  for (const pt of curve) {
    // Check that 2*P*R / (P + R) is very close to 0.5
    const computedF1 = (2 * pt.p * pt.r) / (pt.p + pt.r);
    assert(Math.abs(computedF1 - 0.5) < 0.02, `Computed F1 (${computedF1}) should be close to target 0.5`);
  }
});

// 7. Synthetic Population & Threshold Simulation Test
test('Synthetic Population & Decision Threshold Evaluation', () => {
  const population = MetricsEngine.createSyntheticPopulation(50, 50, 0.4);
  assert.strictEqual(population.length, 100);

  // Evaluate at high threshold (0.9): Expect low Recall, high Precision
  const resHigh = MetricsEngine.evaluateThreshold(population, 0.9);
  // Evaluate at low threshold (0.1): Expect high Recall, lower Precision
  const resLow = MetricsEngine.evaluateThreshold(population, 0.1);

  assert(resLow.metrics.core.recall >= resHigh.metrics.core.recall, 'Lower threshold should yield higher or equal recall');
  assert.strictEqual(resLow.counts.tp + resLow.counts.fp + resLow.counts.fn + resLow.counts.tn, 100);
});

// 8. Preset Library Test
test('Preset Library Availability', () => {
  const presets = MetricsEngine.getPresets();
  assert(Array.isArray(presets) && presets.length >= 5, 'Presets array should have at least 5 configurations');
  for (const p of presets) {
    assert(p.id && p.name && p.values);
    const m = MetricsEngine.calculateMetrics(p.values.tp, p.values.fp, p.values.fn, p.values.tn);
    assert(!isNaN(m.core.f1));
  }
});

// 9. Interactive Circle Diagram Geometric Calculations
test('Circle Diagram Geometry: Perfect Overlap (r1=80, r2=80, d=0)', () => {
  const res = MetricsEngine.calculateCircleIntersection(80, 80, 0);
  assert.strictEqual(res.metrics.precision, 1.0, 'Precision should be 1.0 for concentric identical circles');
  assert.strictEqual(res.metrics.recall, 1.0, 'Recall should be 1.0 for concentric identical circles');
  assert.strictEqual(res.metrics.f1, 1.0, 'F1 should be 1.0');
});

test('Circle Diagram Geometry: Disjoint Separation (r1=80, r2=80, d=200)', () => {
  const res = MetricsEngine.calculateCircleIntersection(80, 80, 200);
  assert.strictEqual(res.metrics.precision, 0.0, 'Disjoint circles must have 0 precision');
  assert.strictEqual(res.metrics.recall, 0.0, 'Disjoint circles must have 0 recall');
  assert.strictEqual(res.metrics.f1, 0.0, 'Disjoint circles must have 0 F1');
});

test('Circle Diagram Geometry: Small Inside Large (High Precision / Low Recall)', () => {
  // r1=100 (actual), r2=50 (predicted), d=0. Area ratio is (50^2)/(100^2) = 0.25
  const res = MetricsEngine.calculateCircleIntersection(100, 50, 0);
  assert.strictEqual(res.metrics.precision, 1.0, 'Small circle fully inside target must have 100% precision');
  assert(Math.abs(res.metrics.recall - 0.25) < 1e-4, 'Recall should equal area ratio (0.25)');
});

test('Circle Diagram Geometry: Large Engulfing Small (High Recall / Low Precision)', () => {
  // r1=50 (actual), r2=100 (predicted), d=0. Area ratio is 0.25 for precision, 1.0 for recall
  const res = MetricsEngine.calculateCircleIntersection(50, 100, 0);
  assert.strictEqual(res.metrics.recall, 1.0, 'Engulfing circle must have 100% recall');
  assert(Math.abs(res.metrics.precision - 0.25) < 1e-4, 'Precision should equal area ratio (0.25)');
});

// 10. Required Files Verification
test('Required App Files Verification', () => {
  const required = [
    'index.html',
    'style.css',
    'app.js',
    'metrics-engine.js',
    'server.py',
    'Dockerfile',
    'nginx.conf',
    '.dockerignore',
    'README.md'
  ];

  for (const f of required) {
    const p = path.join(__dirname, f);
    assert(fs.existsSync(p), `Required file ${f} must exist`);
    const size = fs.statSync(p).size;
    assert(size > 0, `File ${f} must not be empty (was ${size} bytes)`);
  }
});

// 11. F-Beta Score Calculation Tests
test('F-Beta Score Calculation (beta = 0.5, 1.0, 2.0)', () => {
  // TP=80, FP=20, FN=10 -> Precision = 0.8, Recall = 8/9
  const f1 = MetricsEngine.calculateFBeta(80, 20, 10, 1);
  const f05 = MetricsEngine.calculateFBeta(80, 20, 10, 0.5);
  const f2 = MetricsEngine.calculateFBeta(80, 20, 10, 2);

  const m = MetricsEngine.calculateMetrics(80, 20, 10, 90);
  assert(Math.abs(f1 - m.core.f1) < 1e-9, 'F-Beta with beta=1 must equal F1');
  // Since Recall (0.889) > Precision (0.8), F2 > F1 > F0.5
  assert(f2 > f1 && f1 > f05, 'F2 should be > F1 > F0.5 when Recall > Precision');

  // Exact F0.5 = (1 + 0.25)*80 / (1.25*80 + 0.25*10 + 20) = 100 / 122.5
  assert(Math.abs(f05 - (100 / 122.5)) < 1e-9, 'F0.5 should match exact formula');
  // Exact F2 = (1 + 4)*80 / (5*80 + 4*10 + 20) = 400 / 460
  assert(Math.abs(f2 - (400 / 460)) < 1e-9, 'F2 should match exact formula');

  // Zero division safety
  assert.strictEqual(MetricsEngine.calculateFBeta(0, 0, 0, 1), 0);
});

// 12. Threshold Sweep & Curve AUC Tests
test('Threshold Sweep & ROC/PR AUC Computation', () => {
  const population = MetricsEngine.createSyntheticPopulation(100, 100, 0.35);
  const sweep = MetricsEngine.computeThresholdSweep(population, 50);

  assert.strictEqual(sweep.length, 51, '50 steps should yield 51 points (0.00 to 1.00 inclusive)');
  assert.strictEqual(sweep[0].threshold, 0);
  assert.strictEqual(sweep[50].threshold, 1);
  assert.strictEqual(sweep[0].tpr, 1, 'At threshold 0, all positives are predicted positive (TPR=1)');
  assert.strictEqual(sweep[0].fpr, 1, 'At threshold 0, all negatives are predicted positive (FPR=1)');

  const rocPoints = sweep.map(pt => ({ x: pt.fpr, y: pt.tpr }));
  const prPoints = sweep.map(pt => ({ x: pt.recall, y: pt.precision }));
  const rocAuc = MetricsEngine.computeCurveAUC(rocPoints);
  const prAuc = MetricsEngine.computeCurveAUC(prPoints);

  assert(rocAuc > 0.8 && rocAuc <= 1.0, `ROC-AUC (${rocAuc}) should be high for separated Gaussians`);
  assert(prAuc > 0.8 && prAuc <= 1.0, `PR-AUC (${prAuc}) should be high for separated Gaussians`);

  // Exact AUC test on unit square / triangle
  assert.strictEqual(MetricsEngine.computeCurveAUC([{ x: 0, y: 0 }, { x: 1, y: 1 }]), 0.5);
  assert.strictEqual(MetricsEngine.computeCurveAUC([]), 0);
  assert.strictEqual(MetricsEngine.computeCurveAUC(null), 0);
});

console.log(`\n🎉 ALL ${passedTests}/${totalTests} TESTS PASSED SUCCESSFULLY!`);
