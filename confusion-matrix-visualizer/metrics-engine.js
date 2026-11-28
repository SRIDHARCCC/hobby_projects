/**
 * metrics-engine.js
 * Domain logic for Confusion Matrix, Precision, Recall, F1 Score, and derived evaluation metrics.
 * Decoupled from DOM; exports for both Node.js and Browser environments.
 */

(function () {
  'use strict';

  const MetricsEngine = {
    /**
     * Compute all classification metrics from basic confusion matrix counts.
     * @param {number} tp - True Positives
     * @param {number} fp - False Positives
     * @param {number} fn - False Negatives
     * @param {number} tn - True Negatives
     * @returns {Object} Comprehensive metrics object
     */
    calculateMetrics(tp, fp, fn, tn) {
      tp = Math.max(0, Number(tp) || 0);
      fp = Math.max(0, Number(fp) || 0);
      fn = Math.max(0, Number(fn) || 0);
      tn = Math.max(0, Number(tn) || 0);

      const total = tp + fp + fn + tn;
      const actualPositives = tp + fn; // Condition Positive (P)
      const actualNegatives = tn + fp; // Condition Negative (N)
      const predictedPositives = tp + fp; // Test Outcome Positive (PP)
      const predictedNegatives = tn + fn; // Test Outcome Negative (PN)

      // Precision / Positive Predictive Value (PPV) = TP / (TP + FP)
      const precision = predictedPositives > 0 ? tp / predictedPositives : 0;
      const precisionUndefined = predictedPositives === 0;

      // Recall / Sensitivity / True Positive Rate (TPR) = TP / (TP + FN)
      const recall = actualPositives > 0 ? tp / actualPositives : 0;
      const recallUndefined = actualPositives === 0;

      // F1-Score = 2 * (P * R) / (P + R) = 2*TP / (2*TP + FP + FN)
      let f1 = 0;
      const f1Denominator = 2 * tp + fp + fn;
      if (f1Denominator > 0) {
        f1 = (2 * tp) / f1Denominator;
      }

      // Specificity / Selectivity / True Negative Rate (TNR) = TN / (TN + FP)
      const specificity = actualNegatives > 0 ? tn / actualNegatives : 0;
      const specificityUndefined = actualNegatives === 0;

      // Accuracy = (TP + TN) / Total
      const accuracy = total > 0 ? (tp + tn) / total : 0;

      // False Positive Rate (FPR) / Fall-out = FP / (FP + TN) = 1 - Specificity
      const fpr = actualNegatives > 0 ? fp / actualNegatives : 0;

      // False Negative Rate (FNR) / Miss Rate = FN / (FN + TP) = 1 - Recall
      const fnr = actualPositives > 0 ? fn / actualPositives : 0;

      // False Discovery Rate (FDR) = FP / (FP + TP) = 1 - Precision
      const fdr = predictedPositives > 0 ? fp / predictedPositives : 0;

      // Negative Predictive Value (NPV) = TN / (TN + FN)
      const npv = predictedNegatives > 0 ? tn / predictedNegatives : 0;

      // Prevalence = Actual Positives / Total
      const prevalence = total > 0 ? actualPositives / total : 0;

      // Balanced Accuracy = (Recall + Specificity) / 2
      const balancedAccuracy = (recall + specificity) / 2;

      // Matthews Correlation Coefficient (MCC)
      // MCC = (TP*TN - FP*FN) / sqrt((TP+FP)(TP+FN)(TN+FP)(TN+FN))
      let mcc = 0;
      const mccNumerator = (tp * tn) - (fp * fn);
      const mccDenominator = Math.sqrt(
        (tp + fp) * (tp + fn) * (tn + fp) * (tn + fn)
      );
      if (mccDenominator > 0) {
        mcc = mccNumerator / mccDenominator;
      }

      // Proportions of total for cell treemap/distribution
      const pctTP = total > 0 ? (tp / total) * 100 : 0;
      const pctFP = total > 0 ? (fp / total) * 100 : 0;
      const pctFN = total > 0 ? (fn / total) * 100 : 0;
      const pctTN = total > 0 ? (tn / total) * 100 : 0;

      return {
        inputs: { tp, fp, fn, tn },
        totals: {
          total,
          actualPositives,
          actualNegatives,
          predictedPositives,
          predictedNegatives
        },
        percentages: {
          pctTP,
          pctFP,
          pctFN,
          pctTN
        },
        core: {
          precision,
          precisionUndefined,
          recall,
          recallUndefined,
          f1
        },
        extended: {
          specificity,
          specificityUndefined,
          accuracy,
          balancedAccuracy,
          fpr,
          fnr,
          fdr,
          npv,
          prevalence,
          mcc
        }
      };
    },

    /**
     * Generate Iso-F1 curves for 2D Precision vs Recall plotting.
     * Given an F1 score target, computes Recall -> Precision curve points.
     * Since F1 = 2*P*R / (P + R), solving for P gives:
     * P = (F1 * R) / (2*R - F1)
     * Valid when 2*R > F1, i.e., R > F1/2.
     * @param {number} targetF1 - F1 score between 0.05 and 0.95
     * @param {number} steps - Number of interpolation points
     * @returns {Array<{r: number, p: number}>} Array of points
     */
    generateIsoF1Curve(targetF1, steps = 100) {
      if (targetF1 <= 0 || targetF1 >= 1) return [];
      const points = [];
      const minRecall = (targetF1 / 2) + 0.005;
      const maxRecall = 1.0;

      for (let i = 0; i <= steps; i++) {
        const r = minRecall + (i / steps) * (maxRecall - minRecall);
        const denom = (2 * r) - targetF1;
        if (denom > 0.0001) {
          const p = (targetF1 * r) / denom;
          if (p >= 0 && p <= 1.0) {
            points.push({ r: Number(r.toFixed(4)), p: Number(p.toFixed(4)) });
          }
        }
      }
      return points;
    },

    /**
     * Generate standard curated presets for educational comparison.
     */
    getPresets() {
      return [
        {
          id: 'balanced',
          name: 'Balanced Performance',
          badge: 'Balanced',
          description: 'Solid model with high precision and recall (TP=80, FP=20, FN=15, TN=85).',
          values: { tp: 80, fp: 20, fn: 15, tn: 85 }
        },
        {
          id: 'high-precision',
          name: 'Spam Filter (High Precision)',
          badge: 'Low FP',
          description: 'Strict threshold: Minimizes False Positives so legitimate emails are never lost (TP=90, FP=5, FN=40, TN=265).',
          values: { tp: 90, fp: 5, fn: 40, tn: 265 }
        },
        {
          id: 'high-recall',
          name: 'Medical Screening (High Recall)',
          badge: 'Low FN',
          description: 'Sensitive threshold: Minimizes False Negatives so no sick patient goes undetected (TP=96, FP=55, FN=4, TN=245).',
          values: { tp: 96, fp: 55, fn: 4, tn: 245 }
        },
        {
          id: 'severe-imbalance',
          name: 'Fraud Detection (Class Imbalance)',
          badge: 'Imbalance Trap',
          description: '99% negative prevalence. High accuracy (98.6%) disguises a low F1 score (TP=8, FP=12, FN=2, TN=978).',
          values: { tp: 8, fp: 12, fn: 2, tn: 978 }
        },
        {
          id: 'all-positive',
          name: 'Trivial All-Positive Predictor',
          badge: 'Over-flagging',
          description: 'Predicts Positive for everything. 100% Recall, but poor Precision and F1 (TP=100, FP=150, FN=0, TN=0).',
          values: { tp: 100, fp: 150, fn: 0, tn: 0 }
        },
        {
          id: 'random-coin',
          name: 'Random Guessing (Coin Toss)',
          badge: 'Baseline',
          description: 'Random coin toss classifier on a balanced 50/50 test set (TP=50, FP=50, FN=50, TN=50).',
          values: { tp: 50, fp: 50, fn: 50, tn: 50 }
        }
      ];
    },

    /**
     * Synthetic Population Model for Decision Threshold Simulation.
     * Generates a population of ground-truth positive and negative samples with simulated scores.
     * Returns counts of TP, FP, FN, TN at a given decision threshold.
     */
    createSyntheticPopulation(numPositives = 100, numNegatives = 100, separation = 0.35) {
      // Deterministic PRNG seed for stable visual feedback
      let seed = 42;
      function pseudoRandom() {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      }

      function sampleGaussian(mean, std) {
        // Box-Muller transform
        const u1 = Math.max(1e-6, pseudoRandom());
        const u2 = pseudoRandom();
        const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        return Math.min(1.0, Math.max(0.0, mean + z0 * std));
      }

      const samples = [];
      const negMean = Math.max(0.15, 0.5 - separation / 2);
      const posMean = Math.min(0.85, 0.5 + separation / 2);
      const std = 0.15;

      // Negatives (Ground Truth = 0)
      for (let i = 0; i < numNegatives; i++) {
        const score = sampleGaussian(negMean, std);
        samples.push({ id: `neg-${i}`, actual: 0, score: Number(score.toFixed(3)) });
      }

      // Positives (Ground Truth = 1)
      for (let i = 0; i < numPositives; i++) {
        const score = sampleGaussian(posMean, std);
        samples.push({ id: `pos-${i}`, actual: 1, score: Number(score.toFixed(3)) });
      }

      return samples;
    },

    /**
     * Evaluate synthetic population at a specific decision threshold.
     * @param {Array<{actual: number, score: number}>} samples
     * @param {number} threshold - Decision threshold between 0.0 and 1.0
     * @returns {Object} Confusion counts and classification result
     */
    evaluateThreshold(samples, threshold) {
      let tp = 0;
      let fp = 0;
      let fn = 0;
      let tn = 0;

      for (let i = 0; i < samples.length; i++) {
        const item = samples[i];
        const predicted = item.score >= threshold ? 1 : 0;
        if (item.actual === 1 && predicted === 1) tp++;
        else if (item.actual === 0 && predicted === 1) fp++;
        else if (item.actual === 1 && predicted === 0) fn++;
        else if (item.actual === 0 && predicted === 0) tn++;
      }

      const metrics = this.calculateMetrics(tp, fp, fn, tn);
      return {
        threshold,
        counts: { tp, fp, fn, tn },
        metrics
      };
    },

    /**
     * Compute geometric circle-circle intersection and derived Precision & Recall.
     * Circle 1 = Ground Truth Actual Positives (Center at origin, radius r1)
     * Circle 2 = Model Predicted Positives (Center at distance d, radius r2)
     * Overlap = True Positives (TP)
     * Circle 1 - Overlap = False Negatives (FN)
     * Circle 2 - Overlap = False Positives (FP)
     * @param {number} r1 - Radius of Actual Positives circle
     * @param {number} r2 - Radius of Predicted Positives circle
     * @param {number} d - Distance between circle centers
     * @param {number} totalPopulation - Target population size
     * @returns {Object} Geometric areas, Precision, Recall, and simulated counts
     */
    calculateCircleIntersection(r1, r2, d, totalPopulation = 200) {
      r1 = Math.max(10, Number(r1) || 75);
      r2 = Math.max(10, Number(r2) || 75);
      d = Math.max(0, Number(d) || 0);

      const a1 = Math.PI * r1 * r1; // Area of Actual Positives
      const a2 = Math.PI * r2 * r2; // Area of Predicted Positives

      let overlapArea = 0;

      if (d >= r1 + r2) {
        overlapArea = 0; // Disjoint circles
      } else if (d <= Math.abs(r1 - r2)) {
        overlapArea = Math.PI * Math.pow(Math.min(r1, r2), 2); // Fully contained
      } else {
        // Circle-circle intersection lens formula
        const alpha = 2 * Math.acos(Math.max(-1, Math.min(1, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1))));
        const beta = 2 * Math.acos(Math.max(-1, Math.min(1, (d * d + r2 * r2 - r1 * r1) / (2 * d * r2))));
        overlapArea = 0.5 * r1 * r1 * (alpha - Math.sin(alpha)) + 0.5 * r2 * r2 * (beta - Math.sin(beta));
      }

      overlapArea = Math.max(0, Math.min(Math.min(a1, a2), overlapArea));
      const fnArea = Math.max(0, a1 - overlapArea);
      const fpArea = Math.max(0, a2 - overlapArea);

      // Precision = Overlap / Area(Predicted Circle)
      const precision = a2 > 0 ? overlapArea / a2 : 0;
      // Recall = Overlap / Area(Actual Circle)
      const recall = a1 > 0 ? overlapArea / a1 : 0;
      // F1
      let f1 = 0;
      if (precision + recall > 0) {
        f1 = (2 * precision * recall) / (precision + recall);
      }

      // Map to discrete counts normalized around 100 actual positives
      const scale = 100 / a1;
      const simTP = Math.max(0, Math.round(overlapArea * scale));
      const simFN = Math.max(0, Math.round(fnArea * scale));
      const simFP = Math.max(0, Math.round(fpArea * scale));
      const simTN = Math.max(0, totalPopulation - simTP - simFN - simFP);

      return {
        r1,
        r2,
        d,
        areas: {
          a1,
          a2,
          overlapArea,
          fnArea,
          fpArea
        },
        metrics: {
          precision,
          recall,
          f1
        },
        simulatedCounts: {
          tp: simTP,
          fp: simFP,
          fn: simFN,
          tn: simTN
        }
      };
    },

    /**
     * Presets for Interactive Circle Diagram
     */
    getCirclePresets() {
      return [
        {
          id: 'circle-balanced',
          name: 'Balanced Overlap',
          desc: 'Predicted circle matches size of Actual circle with strong overlap. Precision ~80%, Recall ~80%.',
          r1: 80,
          r2: 80,
          d: 45
        },
        {
          id: 'circle-high-precision',
          name: 'Conservative (High Precision)',
          desc: 'Small predicted circle tucked inside Actual circle. Precision ~95%, but Recall is low (~40%).',
          r1: 90,
          r2: 45,
          d: 25
        },
        {
          id: 'circle-high-recall',
          name: 'Permissive / Aggressive (High Recall)',
          desc: 'Huge predicted circle swallowing Actual circle completely. Recall ~96%, but spills into FP, dropping Precision (~55%).',
          r1: 65,
          r2: 110,
          d: 35
        },
        {
          id: 'circle-disjoint',
          name: 'Total Misalignment',
          desc: 'Circles pulled completely apart. Zero overlap: Precision = 0%, Recall = 0%.',
          r1: 75,
          r2: 75,
          d: 180
        }
      ];
    },

    /**
     * Compute the F-Beta score from confusion matrix counts.
     * F_beta = (1 + beta^2) * TP / ((1 + beta^2) * TP + beta^2 * FN + FP)
     * @param {number} tp - True Positives
     * @param {number} fp - False Positives
     * @param {number} fn - False Negatives
     * @param {number} [beta=1] - Weight of recall relative to precision (> 0)
     * @returns {number} F-Beta score in [0, 1]
     */
    calculateFBeta(tp, fp, fn, beta = 1) {
      tp = Math.max(0, Number(tp) || 0);
      fp = Math.max(0, Number(fp) || 0);
      fn = Math.max(0, Number(fn) || 0);
      const b = (typeof beta === 'number' && !isNaN(beta) && isFinite(beta) && beta >= 0)
        ? beta
        : (Number(beta) >= 0 && isFinite(Number(beta)) ? Number(beta) : 1);

      const betaSq = b * b;
      const numerator = (1 + betaSq) * tp;
      const denominator = numerator + (betaSq * fn) + fp;
      return denominator > 0 ? numerator / denominator : 0;
    },

    /**
     * Sweep decision thresholds from 0.0 to 1.0 over a scored population.
     * @param {Array<{actual: number, score: number}>} samples
     * @param {number} [steps=50] - Number of intervals between 0 and 1
     * @returns {Array<Object>} Array of threshold evaluation points
     */
    computeThresholdSweep(samples, steps = 50) {
      if (!Array.isArray(samples) || samples.length === 0) return [];
      const numSteps = Math.max(1, Math.floor(Number(steps) || 50));
      const points = [];

      for (let i = 0; i <= numSteps; i++) {
        const threshold = Number((i / numSteps).toFixed(4));
        const res = this.evaluateThreshold(samples, threshold);
        const { tp, fp, fn, tn } = res.counts;
        const { precision, recall, f1 } = res.metrics.core;
        const { fpr } = res.metrics.extended;

        // Standard PR convention: when no positives are predicted, precision is 1.0
        const prPrecision = (tp + fp) > 0 ? precision : 1.0;

        points.push({
          threshold,
          tp,
          fp,
          fn,
          tn,
          tpr: recall,
          fpr,
          recall,
          precision: prPrecision,
          f1
        });
      }

      return points;
    },

    /**
     * Compute Area Under Curve (AUC) via trapezoidal integration.
     * Accepts points with {x, y}, {fpr, tpr}, or {r, p} / {recall, precision}.
     * @param {Array<Object>} points
     * @returns {number} Area under the curve
     */
    computeCurveAUC(points) {
      if (!Array.isArray(points) || points.length < 2) return 0;

      const normalized = points
        .map(pt => {
          if (pt == null) return null;
          let x;
          let y;
          if (typeof pt.x === 'number' && typeof pt.y === 'number') {
            x = pt.x;
            y = pt.y;
          } else if (typeof pt.fpr === 'number' && typeof pt.tpr === 'number') {
            x = pt.fpr;
            y = pt.tpr;
          } else if (typeof pt.recall === 'number' && typeof pt.precision === 'number') {
            x = pt.recall;
            y = pt.precision;
          } else if (typeof pt.r === 'number' && typeof pt.p === 'number') {
            x = pt.r;
            y = pt.p;
          } else {
            return null;
          }
          if (!isFinite(x) || !isFinite(y)) return null;
          return { x, y };
        })
        .filter(Boolean);

      if (normalized.length < 2) return 0;

      normalized.sort((a, b) => (a.x - b.x) || (a.y - b.y));

      let auc = 0;
      for (let i = 1; i < normalized.length; i++) {
        const dx = normalized[i].x - normalized[i - 1].x;
        const avgY = 0.5 * (normalized[i].y + normalized[i - 1].y);
        auc += dx * avgY;
      }

      return Math.max(0, Math.min(1, auc));
    },

    /**
     * Format a decimal number as percentage or decimal string.
     */
    formatPercent(val, decimals = 1) {
      if (typeof val !== 'number' || isNaN(val)) return '0.0%';
      return (val * 100).toFixed(decimals) + '%';
    },

    formatDecimal(val, decimals = 4) {
      if (typeof val !== 'number' || isNaN(val)) return '0.0000';
      return val.toFixed(decimals);
    }
  };

  // Export for Node.js and Browser
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = MetricsEngine;
  } else {
    window.MetricsEngine = MetricsEngine;
  }
})();
