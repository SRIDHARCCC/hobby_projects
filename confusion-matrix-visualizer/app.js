/**
 * app.js
 * MetricLab: Confusion Matrix & Classification Metrics Visualizer
 * UI Controller, Event Handlers, Real-Time Interactive Synchronization,
 * and Interactive Circle Diagram (Venn / Euler Precision & Recall Dynamics)
 */

(function () {
  'use strict';

  // Fallback / Check MetricsEngine
  const Engine = window.MetricsEngine;
  if (!Engine) {
    console.error('MetricsEngine not found. Make sure metrics-engine.js is loaded first.');
    return;
  }

  // Application State
  const state = {
    tp: 80,
    fp: 20,
    fn: 15,
    tn: 85,
    fBeta: 1,
    activeHighlight: null,
    activePresetId: 'balanced',
    threshold: 0.50,
    thresholdCurveMode: 'roc',
    thresholdSweep: [],
    lastThresholdCounts: { tp: 82, fp: 18, fn: 18, tn: 82 },
    syntheticPopulation: null,
    isDraggingGraph: false
  };

  // Circle Diagram State
  const circleState = {
    r1: 80,
    r2: 80,
    c1x: 260,
    c1y: 190,
    c2x: 320,
    c2y: 190,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    lastSimulatedCounts: { tp: 80, fp: 20, fn: 20, tn: 80 }
  };

  // DOM Elements Cache
  const el = {};

  function queryElements() {
    // Inputs & Sliders
    el.inputTP = document.getElementById('inputTP');
    el.inputFP = document.getElementById('inputFP');
    el.inputFN = document.getElementById('inputFN');
    el.inputTN = document.getElementById('inputTN');

    el.sliderTP = document.getElementById('sliderTP');
    el.sliderFP = document.getElementById('sliderFP');
    el.sliderFN = document.getElementById('sliderFN');
    el.sliderTN = document.getElementById('sliderTN');

    // Cells & Quadrants
    el.cellTP = document.getElementById('cellTP');
    el.cellFP = document.getElementById('cellFP');
    el.cellFN = document.getElementById('cellFN');
    el.cellTN = document.getElementById('cellTN');

    // Cell Stats
    el.pctTP = document.getElementById('pctTP');
    el.pctFP = document.getElementById('pctFP');
    el.pctFN = document.getElementById('pctFN');
    el.pctTN = document.getElementById('pctTN');

    el.condTP = document.getElementById('condTP');
    el.condFP = document.getElementById('condFP');
    el.condFN = document.getElementById('condFN');
    el.condTN = document.getElementById('condTN');

    // Marginals
    el.valActualPositives = document.getElementById('valActualPositives');
    el.pctActualPositives = document.getElementById('pctActualPositives');
    el.valActualNegatives = document.getElementById('valActualNegatives');
    el.pctActualNegatives = document.getElementById('pctActualNegatives');

    el.valPredictedPositives = document.getElementById('valPredictedPositives');
    el.valPredictedNegatives = document.getElementById('valPredictedNegatives');
    el.valGrandTotal = document.getElementById('valGrandTotal');
    el.valTotalPopulation = document.getElementById('valTotalPopulation');

    // Primary Metric Cards
    el.cardPrecision = document.getElementById('cardPrecision');
    el.valPrecision = document.getElementById('valPrecision');
    el.decPrecision = document.getElementById('decPrecision');
    el.formulaPrecision = document.getElementById('formulaPrecision');

    el.cardRecall = document.getElementById('cardRecall');
    el.valRecall = document.getElementById('valRecall');
    el.decRecall = document.getElementById('decRecall');
    el.formulaRecall = document.getElementById('formulaRecall');

    el.cardF1 = document.getElementById('cardF1');
    el.titleFBeta = document.getElementById('titleFBeta');
    el.badgeFBeta = document.getElementById('badgeFBeta');
    el.valF1 = document.getElementById('valF1');
    el.decF1 = document.getElementById('decF1');
    el.formulaF1 = document.getElementById('formulaF1');
    el.descFBeta = document.getElementById('descFBeta');
    el.fbetaSelector = document.getElementById('fbetaSelector');

    el.cardAccuracy = document.getElementById('cardAccuracy');
    el.valAccuracy = document.getElementById('valAccuracy');
    el.decAccuracy = document.getElementById('decAccuracy');
    el.formulaAccuracy = document.getElementById('formulaAccuracy');
    el.accuracyNote = document.getElementById('accuracyNote');

    // Extended Metrics
    el.extSpecificity = document.getElementById('extSpecificity');
    el.extFPR = document.getElementById('extFPR');
    el.extFNR = document.getElementById('extFNR');
    el.extMCC = document.getElementById('extMCC');
    el.extBalancedAcc = document.getElementById('extBalancedAcc');
    el.extNPV = document.getElementById('extNPV');
    el.extFDR = document.getElementById('extFDR');

    // Proportional Bar Segments
    el.barSegTP = document.getElementById('barSegTP');
    el.barSegFP = document.getElementById('barSegFP');
    el.barSegFN = document.getElementById('barSegFN');
    el.barSegTN = document.getElementById('barSegTN');

    // Presets Container
    el.presetChipsContainer = document.getElementById('presetChipsContainer');

    // PR Graph SVG
    el.prGraphSvg = document.getElementById('prGraphSvg');
    el.isoCurvesGroup = document.getElementById('isoCurvesGroup');
    el.operationalPoint = document.getElementById('operationalPoint');
    el.crosshairX = document.getElementById('crosshairX');
    el.crosshairY = document.getElementById('crosshairY');
    el.pointLabel = document.getElementById('pointLabel');
    el.graphCoordStatus = document.getElementById('graphCoordStatus');

    // Threshold Simulator
    el.thresholdSlider = document.getElementById('thresholdSlider');
    el.thresholdNumeric = document.getElementById('thresholdNumeric');
    el.valThresholdDisplay = document.getElementById('valThresholdDisplay');
    el.badgeRocAuc = document.getElementById('badgeRocAuc');
    el.badgePrAuc = document.getElementById('badgePrAuc');
    el.thresholdCurveTitle = document.getElementById('thresholdCurveTitle');
    el.thresholdCurveSvg = document.getElementById('thresholdCurveSvg');
    el.btnSyncThresholdToMatrix = document.getElementById('btnSyncThresholdToMatrix');
    el.populationSvg = document.getElementById('populationSvg');
    el.simValTP = document.getElementById('simValTP');
    el.simValFP = document.getElementById('simValFP');
    el.simValFN = document.getElementById('simValFN');
    el.simValTN = document.getElementById('simValTN');
    el.simValPrecision = document.getElementById('simValPrecision');
    el.simSubPrecision = document.getElementById('simSubPrecision');
    el.simValRecall = document.getElementById('simValRecall');
    el.simSubRecall = document.getElementById('simSubRecall');
    el.simValF1 = document.getElementById('simValF1');
    el.simSubF1 = document.getElementById('simSubF1');

    // Interactive Circle Diagram Elements
    el.circleVennSvg = document.getElementById('circleVennSvg');
    el.actualCircleClipElem = document.getElementById('actualCircleClipElem');
    el.svgCircleActual = document.getElementById('svgCircleActual');
    el.svgCircleActualRing = document.getElementById('svgCircleActualRing');
    el.svgIntersectionLens = document.getElementById('svgIntersectionLens');
    el.svgCirclePredicted = document.getElementById('svgCirclePredicted');
    el.svgCenterPredicted = document.getElementById('svgCenterPredicted');
    el.svgDragHandle = document.getElementById('svgDragHandle');

    el.circlePrecisionBadge = document.getElementById('circlePrecisionBadge');
    el.circleRecallBadge = document.getElementById('circleRecallBadge');
    el.circleValTN = document.getElementById('circleValTN');
    el.circleValTP = document.getElementById('circleValTP');
    el.circleValFP = document.getElementById('circleValFP');
    el.circleValFN = document.getElementById('circleValFN');

    el.textCircleTP = document.getElementById('textCircleTP');
    el.textCircleFP = document.getElementById('textCircleFP');
    el.textCircleFN = document.getElementById('textCircleFN');
    el.subTextCircleTP = document.getElementById('subTextCircleTP');
    el.subTextCircleFP = document.getElementById('subTextCircleFP');
    el.subTextCircleFN = document.getElementById('subTextCircleFN');

    el.labelCircleActualHeader = document.getElementById('labelCircleActualHeader');
    el.labelCirclePredictedHeader = document.getElementById('labelCirclePredictedHeader');

    el.sliderPredictedRadius = document.getElementById('sliderPredictedRadius');
    el.valPredictedRadiusText = document.getElementById('valPredictedRadiusText');
    el.sliderCircleDistance = document.getElementById('sliderCircleDistance');
    el.valCircleDistanceText = document.getElementById('valCircleDistanceText');
    el.sliderActualRadius = document.getElementById('sliderActualRadius');
    el.valActualRadiusText = document.getElementById('valActualRadiusText');

    el.meterPrecisionVal = document.getElementById('meterPrecisionVal');
    el.meterPrecisionMath = document.getElementById('meterPrecisionMath');
    el.meterPrecisionBar = document.getElementById('meterPrecisionBar');
    el.meterRecallVal = document.getElementById('meterRecallVal');
    el.meterRecallMath = document.getElementById('meterRecallMath');
    el.meterRecallBar = document.getElementById('meterRecallBar');
    el.meterF1Val = document.getElementById('meterF1Val');
    el.meterF1Math = document.getElementById('meterF1Math');
    el.meterF1Bar = document.getElementById('meterF1Bar');

    el.circlePhysicsTakeaway = document.getElementById('circlePhysicsTakeaway');
    el.btnResetCirclePosition = document.getElementById('btnResetCirclePosition');
    el.btnSyncCircleToMatrix = document.getElementById('btnSyncCircleToMatrix');

    // Matrix Quick Actions
    el.resetAppBtn = document.getElementById('resetAppBtn');
    el.copySummaryBtn = document.getElementById('copySummaryBtn');
    el.btnScaleUp = document.getElementById('btnScaleUp');
    el.btnScaleDown = document.getElementById('btnScaleDown');
    el.btnSwapClasses = document.getElementById('btnSwapClasses');
    el.btnZeroFP = document.getElementById('btnZeroFP');
    el.btnZeroFN = document.getElementById('btnZeroFN');
  }

  /**
   * Main Render Routine
   * Recomputes all values and refreshes all UI components.
   */
  function render() {
    const { tp, fp, fn, tn } = state;
    const m = Engine.calculateMetrics(tp, fp, fn, tn);

    // 1. Sync Numeric Inputs & Sliders
    el.inputTP.value = tp;
    el.sliderTP.value = Math.min(300, tp);

    el.inputFP.value = fp;
    el.sliderFP.value = Math.min(300, fp);

    el.inputFN.value = fn;
    el.sliderFN.value = Math.min(300, fn);

    el.inputTN.value = tn;
    el.sliderTN.value = Math.min(300, tn);

    // 2. Cell Percentages & Conditional Rates
    el.pctTP.textContent = `${m.percentages.pctTP.toFixed(1)}% of total`;
    el.pctFP.textContent = `${m.percentages.pctFP.toFixed(1)}% of total`;
    el.pctFN.textContent = `${m.percentages.pctFN.toFixed(1)}% of total`;
    el.pctTN.textContent = `${m.percentages.pctTN.toFixed(1)}% of total`;

    el.condTP.textContent = `Recall: ${Engine.formatPercent(m.core.recall)}`;
    el.condFP.textContent = `Fall-out: ${Engine.formatPercent(m.extended.fpr)}`;
    el.condFN.textContent = `Miss Rate: ${Engine.formatPercent(m.extended.fnr)}`;
    el.condTN.textContent = `Specificity: ${Engine.formatPercent(m.extended.specificity)}`;

    // 3. Marginal Row & Column Totals
    el.valActualPositives.textContent = m.totals.actualPositives;
    el.pctActualPositives.textContent = `${Engine.formatPercent(m.extended.prevalence)} Prevalence`;

    el.valActualNegatives.textContent = m.totals.actualNegatives;
    const negPrevalence = m.totals.total > 0 ? (m.totals.actualNegatives / m.totals.total) : 0;
    el.pctActualNegatives.textContent = `${Engine.formatPercent(negPrevalence)} Prevalence`;

    el.valPredictedPositives.textContent = m.totals.predictedPositives;
    el.valPredictedNegatives.textContent = m.totals.predictedNegatives;
    el.valGrandTotal.textContent = m.totals.total;
    el.valTotalPopulation.textContent = m.totals.total;

    // 4. Primary Metric Cards
    // Precision
    if (m.core.precisionUndefined) {
      el.valPrecision.textContent = 'N/A';
      el.decPrecision.textContent = 'Undefined (0/0)';
      el.formulaPrecision.textContent = '0 / (0 + 0) [No predicted positives]';
    } else {
      el.valPrecision.textContent = Engine.formatPercent(m.core.precision);
      el.decPrecision.textContent = Engine.formatDecimal(m.core.precision);
      el.formulaPrecision.textContent = `${tp} / (${tp} + ${fp}) = ${tp} / ${m.totals.predictedPositives}`;
    }

    // Recall
    if (m.core.recallUndefined) {
      el.valRecall.textContent = 'N/A';
      el.decRecall.textContent = 'Undefined (0/0)';
      el.formulaRecall.textContent = '0 / (0 + 0) [No actual positives]';
    } else {
      el.valRecall.textContent = Engine.formatPercent(m.core.recall);
      el.decRecall.textContent = Engine.formatDecimal(m.core.recall);
      el.formulaRecall.textContent = `${tp} / (${tp} + ${fn}) = ${tp} / ${m.totals.actualPositives}`;
    }

    // F-Beta Score (supports 0.5, 1.0, 2.0)
    const beta = state.fBeta || 1;
    const fBetaVal = Engine.calculateFBeta(tp, fp, fn, beta);
    const betaLabel = beta === 1 ? '1' : beta.toFixed(1);
    if (el.titleFBeta) el.titleFBeta.textContent = `F${betaLabel}-Score`;
    if (el.badgeFBeta) {
      el.badgeFBeta.textContent = beta < 1 ? 'Precision-Weighted' : (beta > 1 ? 'Recall-Weighted' : 'Harmonic Mean');
    }
    if (el.descFBeta) {
      el.descFBeta.textContent = beta < 1
        ? 'Weights Precision higher than Recall (penalizes False Positives more).'
        : (beta > 1
          ? 'Weights Recall higher than Precision (penalizes False Negatives more).'
          : 'Harmonic mean of Precision and Recall. Heavily penalizes extreme trade-off imbalances.');
    }
    el.valF1.textContent = Engine.formatPercent(fBetaVal);
    el.decF1.textContent = Engine.formatDecimal(fBetaVal);
    if (m.core.precision + m.core.recall > 0) {
      if (beta === 1) {
        el.formulaF1.textContent = `2 * (${m.core.precision.toFixed(3)} * ${m.core.recall.toFixed(3)}) / (${m.core.precision.toFixed(3)} + ${m.core.recall.toFixed(3)})`;
      } else {
        const b2 = (beta * beta).toFixed(2).replace(/\.00$/, '');
        el.formulaF1.textContent = `(1+${b2})*(${m.core.precision.toFixed(3)}*${m.core.recall.toFixed(3)}) / (${b2}*${m.core.precision.toFixed(3)}+${m.core.recall.toFixed(3)})`;
      }
    } else {
      el.formulaF1.textContent = `(1+β²)*TP / ((1+β²)*TP + β²*FN + FP) = 0.0%`;
    }

    // Accuracy
    el.valAccuracy.textContent = Engine.formatPercent(m.extended.accuracy);
    el.decAccuracy.textContent = Engine.formatDecimal(m.extended.accuracy);
    el.formulaAccuracy.textContent = `(${tp} + ${tn}) / ${m.totals.total} = ${tp + tn} / ${m.totals.total}`;

    // Dynamic Accuracy Warning on Imbalanced Prevalence
    if (m.totals.total >= 50 && (m.extended.prevalence < 0.10 || m.extended.prevalence > 0.90)) {
      el.accuracyNote.innerHTML = `<strong style="color:var(--color-red)">⚠️ High Class Imbalance!</strong> Accuracy (${Engine.formatPercent(m.extended.accuracy)}) is misleading here. Rely on F1 (${Engine.formatPercent(m.core.f1)}).`;
    } else {
      el.accuracyNote.innerHTML = `Overall correct proportion. <em>Beware: High accuracy can be deceptive on imbalanced datasets!</em>`;
    }

    // 5. Extended Metrics Table
    el.extSpecificity.textContent = `${Engine.formatPercent(m.extended.specificity)} (${Engine.formatDecimal(m.extended.specificity)})`;
    el.extFPR.textContent = `${Engine.formatPercent(m.extended.fpr)} (${Engine.formatDecimal(m.extended.fpr)})`;
    el.extFNR.textContent = `${Engine.formatPercent(m.extended.fnr)} (${Engine.formatDecimal(m.extended.fnr)})`;
    el.extMCC.textContent = `${Engine.formatDecimal(m.extended.mcc, 4)}`;
    el.extBalancedAcc.textContent = `${Engine.formatPercent(m.extended.balancedAccuracy)} (${Engine.formatDecimal(m.extended.balancedAccuracy)})`;
    if (el.extNPV) el.extNPV.textContent = `${Engine.formatPercent(m.extended.npv)} (${Engine.formatDecimal(m.extended.npv)})`;
    if (el.extFDR) el.extFDR.textContent = `${Engine.formatPercent(m.extended.fdr)} (${Engine.formatDecimal(m.extended.fdr)})`;

    // 6. Proportional Stacked Bar
    const pTP = m.percentages.pctTP;
    const pFP = m.percentages.pctFP;
    const pFN = m.percentages.pctFN;
    const pTN = m.percentages.pctTN;

    el.barSegTP.style.width = `${pTP}%`;
    el.barSegTP.title = `True Positives (TP): ${tp} (${pTP.toFixed(1)}%)`;
    el.barSegTP.querySelector('.seg-text').textContent = pTP > 6 ? `TP: ${tp} (${pTP.toFixed(1)}%)` : (pTP > 3 ? `${tp}` : '');

    el.barSegFP.style.width = `${pFP}%`;
    el.barSegFP.title = `False Positives (FP): ${fp} (${pFP.toFixed(1)}%)`;
    el.barSegFP.querySelector('.seg-text').textContent = pFP > 6 ? `FP: ${fp} (${pFP.toFixed(1)}%)` : (pFP > 3 ? `${fp}` : '');

    el.barSegFN.style.width = `${pFN}%`;
    el.barSegFN.title = `False Negatives (FN): ${fn} (${pFN.toFixed(1)}%)`;
    el.barSegFN.querySelector('.seg-text').textContent = pFN > 6 ? `FN: ${fn} (${pFN.toFixed(1)}%)` : (pFN > 3 ? `${fn}` : '');

    el.barSegTN.style.width = `${pTN}%`;
    el.barSegTN.title = `True Negatives (TN): ${tn} (${pTN.toFixed(1)}%)`;
    el.barSegTN.querySelector('.seg-text').textContent = pTN > 6 ? `TN: ${tn} (${pTN.toFixed(1)}%)` : (pTN > 3 ? `${tn}` : '');

    // 7. Render 2D Precision-Recall Space
    renderGraph(m.core.recall, m.core.precision, m.core.f1);

    // 8. Render Interactive Circle Diagram
    renderCircleDiagram();
  }

  /**
   * Render Precision-Recall 2D Graph with Iso-F1 curves and operational crosshair.
   */
  function renderGraph(recall, precision, f1) {
    const originX = 50;
    const widthX = 380;
    const originY = 320;
    const heightY = 300;

    // Operational Point SVG Coordinates
    const cx = originX + Math.min(1.0, Math.max(0.0, recall)) * widthX;
    const cy = originY - Math.min(1.0, Math.max(0.0, precision)) * heightY;

    el.operationalPoint.setAttribute('cx', cx);
    el.operationalPoint.setAttribute('cy', cy);

    el.crosshairX.setAttribute('x1', cx);
    el.crosshairX.setAttribute('x2', cx);
    el.crosshairX.setAttribute('y1', 20);
    el.crosshairX.setAttribute('y2', originY);

    el.crosshairY.setAttribute('y1', cy);
    el.crosshairY.setAttribute('y2', cy);
    el.crosshairY.setAttribute('x1', originX);
    el.crosshairY.setAttribute('x2', originX + widthX);

    // Label position adjustment so it stays in canvas bounds
    const labelX = cx > 300 ? cx - 110 : cx + 12;
    const labelY = cy < 60 ? cy + 18 : cy - 8;
    el.pointLabel.setAttribute('x', labelX);
    el.pointLabel.setAttribute('y', labelY);
    el.pointLabel.textContent = `P: ${precision.toFixed(2)}, R: ${recall.toFixed(2)} (F1: ${f1.toFixed(2)})`;

    el.graphCoordStatus.textContent = `Recall: ${recall.toFixed(3)} | Precision: ${precision.toFixed(3)} | F1: ${f1.toFixed(3)}`;
  }

  /**
   * Draw static Iso-F1 contour curves once into SVG
   */
  function setupIsoF1Curves() {
    const originX = 50;
    const widthX = 380;
    const originY = 320;
    const heightY = 300;

    const targets = [0.2, 0.4, 0.6, 0.8];
    el.isoCurvesGroup.innerHTML = '';

    targets.forEach(targetF1 => {
      const points = Engine.generateIsoF1Curve(targetF1, 80);
      if (points.length === 0) return;

      let d = '';
      points.forEach((pt, idx) => {
        const x = originX + pt.r * widthX;
        const y = originY - pt.p * heightY;
        d += (idx === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`);
      });

      // Path element
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#dc2626');
      path.setAttribute('stroke-width', '1.5');
      path.setAttribute('stroke-dasharray', '4,4');
      path.setAttribute('opacity', '0.7');
      el.isoCurvesGroup.appendChild(path);

      // Label at middle of curve
      const midPt = points[Math.floor(points.length * 0.45)] || points[0];
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      const lx = originX + midPt.r * widthX + 4;
      const ly = originY - midPt.p * heightY - 4;
      text.setAttribute('x', Math.min(410, lx));
      text.setAttribute('y', Math.max(35, ly));
      text.setAttribute('font-family', "'Fira Code', monospace");
      text.setAttribute('font-size', '9');
      text.setAttribute('font-weight', '600');
      text.setAttribute('fill', '#dc2626');
      text.textContent = `F1=${targetF1.toFixed(1)}`;
      el.isoCurvesGroup.appendChild(text);
    });
  }

  /**
   * Render Interactive Circle Diagram (Venn / Euler Precision-Recall Dynamics)
   */
  function renderCircleDiagram() {
    if (!el.circleVennSvg) return;

    const { r1, r2, c1x, c1y, c2x, c2y } = circleState;
    const dx = c2x - c1x;
    const dy = c2y - c1y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Update SVG Circle geometries
    el.actualCircleClipElem.setAttribute('cx', c1x);
    el.actualCircleClipElem.setAttribute('cy', c1y);
    el.actualCircleClipElem.setAttribute('r', r1);

    el.svgCircleActual.setAttribute('cx', c1x);
    el.svgCircleActual.setAttribute('cy', c1y);
    el.svgCircleActual.setAttribute('r', r1);

    el.svgCircleActualRing.setAttribute('cx', c1x);
    el.svgCircleActualRing.setAttribute('cy', c1y);
    el.svgCircleActualRing.setAttribute('r', r1);

    el.svgCirclePredicted.setAttribute('cx', c2x);
    el.svgCirclePredicted.setAttribute('cy', c2y);
    el.svgCirclePredicted.setAttribute('r', r2);

    el.svgCenterPredicted.setAttribute('cx', c2x);
    el.svgCenterPredicted.setAttribute('cy', c2y);

    el.svgIntersectionLens.setAttribute('cx', c2x);
    el.svgIntersectionLens.setAttribute('cy', c2y);
    el.svgIntersectionLens.setAttribute('r', r2);

    // Calculate exact geometric areas & metrics
    const res = Engine.calculateCircleIntersection(r1, r2, dist, 200);
    circleState.lastSimulatedCounts = res.simulatedCounts;

    // Update Slider UI Readouts
    el.sliderPredictedRadius.value = r2;
    el.valPredictedRadiusText.textContent = `${r2}px`;
    el.sliderCircleDistance.value = Math.min(220, Math.round(dist));
    el.valCircleDistanceText.textContent = `${Math.round(dist)}px`;
    el.sliderActualRadius.value = r1;
    el.valActualRadiusText.textContent = `${r1}px`;

    // Position Header Labels above circles
    el.labelCircleActualHeader.setAttribute('x', c1x);
    el.labelCircleActualHeader.setAttribute('y', Math.max(55, c1y - r1 - 12));

    el.labelCirclePredictedHeader.setAttribute('x', c2x);
    el.labelCirclePredictedHeader.setAttribute('y', Math.max(55, c2y - r2 - 12));

    // Dynamic placement of region labels (TP, FN, FP)
    if (dist > 2) {
      const ux = dx / dist;
      const uy = dy / dist;

      // Overlap center (TP)
      const tpx = c1x + ux * (dist / 2);
      const tpy = c1y + uy * (dist / 2);
      el.textCircleTP.setAttribute('x', tpx);
      el.textCircleTP.setAttribute('y', tpy - 4);
      el.subTextCircleTP.setAttribute('x', tpx);
      el.subTextCircleTP.setAttribute('y', tpy + 14);

      // FN region (Actual minus Predicted)
      const fnx = c1x - ux * (r1 * 0.55);
      const fny = c1y - uy * (r1 * 0.55);
      el.textCircleFN.setAttribute('x', fnx);
      el.textCircleFN.setAttribute('y', fny - 4);
      el.subTextCircleFN.setAttribute('x', fnx);
      el.subTextCircleFN.setAttribute('y', fny + 14);

      // FP region (Predicted minus Actual)
      const fpx = c2x + ux * (r2 * 0.55);
      const fpy = c2y + uy * (r2 * 0.55);
      el.textCircleFP.setAttribute('x', fpx);
      el.textCircleFP.setAttribute('y', fpy - 4);
      el.subTextCircleFP.setAttribute('x', fpx);
      el.subTextCircleFP.setAttribute('y', fpy + 14);
    } else {
      // Concentric circles
      el.textCircleTP.setAttribute('x', c1x);
      el.textCircleTP.setAttribute('y', c1y - 4);
      el.subTextCircleTP.setAttribute('x', c1x);
      el.subTextCircleTP.setAttribute('y', c1y + 14);

      if (r2 > r1) {
        // FP is an outer ring
        el.textCircleFP.setAttribute('x', c1x);
        el.textCircleFP.setAttribute('y', c1y + r1 + 18);
        el.subTextCircleFP.setAttribute('x', c1x);
        el.subTextCircleFP.setAttribute('y', c1y + r1 + 32);

        el.textCircleFN.setAttribute('x', c1x);
        el.textCircleFN.setAttribute('y', -999);
      } else {
        // FN is an outer ring
        el.textCircleFN.setAttribute('x', c1x);
        el.textCircleFN.setAttribute('y', c1y + r2 + 18);
        el.subTextCircleFN.setAttribute('x', c1x);
        el.subTextCircleFN.setAttribute('y', c1y + r2 + 32);

        el.textCircleFP.setAttribute('x', c1x);
        el.textCircleFP.setAttribute('y', -999);
      }
    }

    // Hide labels if region area is 0
    if (res.areas.overlapArea < 1) {
      el.textCircleTP.setAttribute('y', -999);
      el.subTextCircleTP.setAttribute('y', -999);
    }
    if (res.areas.fnArea < 1) {
      el.textCircleFN.setAttribute('y', -999);
      el.subTextCircleFN.setAttribute('y', -999);
    }
    if (res.areas.fpArea < 1) {
      el.textCircleFP.setAttribute('y', -999);
      el.subTextCircleFP.setAttribute('y', -999);
    }

    // Update Counts in Canvas
    el.circleValTN.textContent = res.simulatedCounts.tn;
    el.circleValTP.textContent = res.simulatedCounts.tp;
    el.circleValFP.textContent = res.simulatedCounts.fp;
    el.circleValFN.textContent = res.simulatedCounts.fn;

    // Badges
    el.circlePrecisionBadge.textContent = `Precision: ${Engine.formatPercent(res.metrics.precision)}`;
    el.circleRecallBadge.textContent = `Recall: ${Engine.formatPercent(res.metrics.recall)}`;

    // Meters & Values
    const pPct = res.metrics.precision * 100;
    const rPct = res.metrics.recall * 100;
    const f1Pct = res.metrics.f1 * 100;

    el.meterPrecisionVal.textContent = Engine.formatPercent(res.metrics.precision);
    el.meterPrecisionMath.textContent = `${res.simulatedCounts.tp} / (${res.simulatedCounts.tp} + ${res.simulatedCounts.fp})`;
    el.meterPrecisionBar.style.width = `${pPct}%`;

    el.meterRecallVal.textContent = Engine.formatPercent(res.metrics.recall);
    el.meterRecallMath.textContent = `${res.simulatedCounts.tp} / (${res.simulatedCounts.tp} + ${res.simulatedCounts.fn})`;
    el.meterRecallBar.style.width = `${rPct}%`;

    el.meterF1Val.textContent = Engine.formatPercent(res.metrics.f1);
    el.meterF1Math.textContent = `Harmonic: ${Engine.formatDecimal(res.metrics.f1, 3)}`;
    el.meterF1Bar.style.width = `${f1Pct}%`;

    // Dynamic Physics Takeaway Explanation
    updateCirclePhysicsBanner(res, dist, r1, r2);
  }

  /**
   * Explanatory text that updates dynamically based on relative circle sizes and offset
   */
  function updateCirclePhysicsBanner(res, dist, r1, r2) {
    if (dist >= r1 + r2) {
      el.circlePhysicsTakeaway.innerHTML = `
        <strong style="color:var(--color-red)">🚫 Disjoint Circles (Total Misalignment):</strong> 
        The separation distance (<em>d = ${Math.round(dist)}px</em>) is greater than the combined radii (<em>${r1 + r2}px</em>). 
        The circles do not intersect: <strong>Overlap (TP) = 0</strong>, so both <strong>Precision = 0.0%</strong> and <strong>Recall = 0.0%</strong>.
      `;
    } else if (r2 >= r1 * 1.25 && res.metrics.recall >= 0.85) {
      el.circlePhysicsTakeaway.innerHTML = `
        <strong style="color:var(--color-red)">⚠️ Prediction Over-Expansion (High Recall / Low Precision):</strong> 
        The Predicted Circle is enlarged (<em>r₂ = ${r2}px</em>) and engulfs the actual target circle. 
        It captures <strong>${Engine.formatPercent(res.metrics.recall)} Recall</strong> (almost zero missed positives), 
        but its large perimeter spills heavily into negative space, generating <strong>${res.simulatedCounts.fp} False Positives</strong> and pulling 
        <strong>Precision down to ${Engine.formatPercent(res.metrics.precision)}</strong>!
      `;
    } else if (r2 <= r1 * 0.75 && res.metrics.precision >= 0.85) {
      el.circlePhysicsTakeaway.innerHTML = `
        <strong style="color:var(--color-red)">🎯 Conservative Prediction (High Precision / Low Recall):</strong> 
        The Predicted Circle is small (<em>r₂ = ${r2}px</em>) and rests cleanly inside the target circle. 
        Because it creates almost no spillover into false alarms, <strong>Precision reaches ${Engine.formatPercent(res.metrics.precision)}</strong>. 
        However, it leaves most of the Actual Circle uncovered, missing <strong>${res.simulatedCounts.fn} actual targets (Recall = ${Engine.formatPercent(res.metrics.recall)})</strong>.
      `;
    } else {
      el.circlePhysicsTakeaway.innerHTML = `
        <strong>⚖️ Balanced Operational Overlap:</strong> 
        Both circles are similarly sized with substantial mutual overlap. 
        The model achieves a balanced trade-off: <strong>Precision = ${Engine.formatPercent(res.metrics.precision)}</strong>, 
        <strong>Recall = ${Engine.formatPercent(res.metrics.recall)}</strong>, resulting in an optimal <strong>F1-Score of ${Engine.formatPercent(res.metrics.f1)}</strong>.
      `;
    }
  }

  /**
   * Set Highlighting of Confusion Matrix Cells when Metric Cards are clicked
   */
  function setMetricHighlight(metricName) {
    // Reset all highlights
    [el.cellTP, el.cellFP, el.cellFN, el.cellTN].forEach(c => c.classList.remove('highlight-active'));
    [el.cardPrecision, el.cardRecall, el.cardF1, el.cardAccuracy].forEach(c => c.classList.remove('active-highlight'));

    if (state.activeHighlight === metricName) {
      state.activeHighlight = null;
      return;
    }

    state.activeHighlight = metricName;

    if (metricName === 'precision') {
      el.cardPrecision.classList.add('active-highlight');
      el.cellTP.classList.add('highlight-active');
      el.cellFP.classList.add('highlight-active');
    } else if (metricName === 'recall') {
      el.cardRecall.classList.add('active-highlight');
      el.cellTP.classList.add('highlight-active');
      el.cellFN.classList.add('highlight-active');
    } else if (metricName === 'f1') {
      el.cardF1.classList.add('active-highlight');
      el.cellTP.classList.add('highlight-active');
      el.cellFP.classList.add('highlight-active');
      el.cellFN.classList.add('highlight-active');
    } else if (metricName === 'accuracy') {
      el.cardAccuracy.classList.add('active-highlight');
      el.cellTP.classList.add('highlight-active');
      el.cellTN.classList.add('highlight-active');
    }
  }

  /**
   * Build Preset Scenario Chips
   */
  function setupPresets() {
    const presets = Engine.getPresets();
    el.presetChipsContainer.innerHTML = '';

    presets.forEach(p => {
      const btn = document.createElement('button');
      btn.className = `chip-btn ${p.id === state.activePresetId ? 'active' : ''}`;
      btn.dataset.presetId = p.id;
      btn.innerHTML = `<strong>${p.badge}:</strong> ${p.name}`;
      btn.title = p.description;

      btn.addEventListener('click', () => {
        state.tp = p.values.tp;
        state.fp = p.values.fp;
        state.fn = p.values.fn;
        state.tn = p.values.tn;
        state.activePresetId = p.id;

        document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        render();
      });

      el.presetChipsContainer.appendChild(btn);
    });
  }

  /**
   * Interactive Graph Drag / Click Handler
   * Allows dragging or clicking on the 2D SVG graph to change Precision and Recall directly.
   */
  function handleGraphInteraction(e) {
    const rect = el.prGraphSvg.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);
    if (clientX === undefined || clientY === undefined) return;

    // ViewBox is 460 x 380, plot origin is (50, 320), width=380, height=300
    const scaleX = 460 / rect.width;
    const scaleY = 380 / rect.height;

    const svgX = (clientX - rect.left) * scaleX;
    const svgY = (clientY - rect.top) * scaleY;

    const targetRecall = Math.max(0.01, Math.min(1.0, (svgX - 50) / 380));
    const targetPrecision = Math.max(0.01, Math.min(1.0, (320 - svgY) / 300));

    // Derive approximate whole numbers preserving total population ~200
    const totalPositives = state.tp + state.fn || 100;
    const newTP = Math.max(1, Math.round(targetRecall * totalPositives));
    const newFN = Math.max(0, totalPositives - newTP);

    // precision = newTP / (newTP + newFP) => newFP = (newTP / precision) - newTP
    const newFP = Math.max(0, Math.round((newTP / targetPrecision) - newTP));
    const totalNegatives = state.fp + state.tn || 100;
    const newTN = Math.max(0, Math.max(10, totalNegatives - newFP + state.fp));

    state.tp = newTP;
    state.fn = newFN;
    state.fp = Math.min(2000, newFP);
    state.tn = Math.min(2000, newTN);
    state.activePresetId = null;
    document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('active'));

    render();
  }

  /**
   * Setup Threshold Simulator Tab
   */
  function setupThresholdSimulator() {
    state.syntheticPopulation = Engine.createSyntheticPopulation(100, 100, 0.35);
    state.thresholdSweep = Engine.computeThresholdSweep(state.syntheticPopulation, 100);

    const rocAuc = Engine.computeCurveAUC(state.thresholdSweep.map(pt => ({ x: pt.fpr, y: pt.tpr })));
    const prAuc = Engine.computeCurveAUC(state.thresholdSweep.map(pt => ({ x: pt.recall, y: pt.precision })));
    if (el.badgeRocAuc) el.badgeRocAuc.textContent = `ROC-AUC: ${Engine.formatDecimal(rocAuc, 4)}`;
    if (el.badgePrAuc) el.badgePrAuc.textContent = `PR-AUC: ${Engine.formatDecimal(prAuc, 4)}`;

    function updateThreshold(val) {
      state.threshold = Number(val);
      el.thresholdSlider.value = state.threshold.toFixed(2);
      el.thresholdNumeric.textContent = state.threshold.toFixed(2);
      el.valThresholdDisplay.textContent = state.threshold.toFixed(2);

      const res = Engine.evaluateThreshold(state.syntheticPopulation, state.threshold);
      state.lastThresholdCounts = res.counts;

      el.simValTP.textContent = res.counts.tp;
      el.simValFP.textContent = res.counts.fp;
      el.simValFN.textContent = res.counts.fn;
      el.simValTN.textContent = res.counts.tn;

      el.simValPrecision.textContent = Engine.formatPercent(res.metrics.core.precision);
      el.simSubPrecision.textContent = `${res.counts.tp} / (${res.counts.tp} + ${res.counts.fp})`;

      el.simValRecall.textContent = Engine.formatPercent(res.metrics.core.recall);
      el.simSubRecall.textContent = `${res.counts.tp} / (${res.counts.tp} + ${res.counts.fn})`;

      el.simValF1.textContent = Engine.formatPercent(res.metrics.core.f1);

      renderPopulationSvg();
      renderThresholdCurveSvg(res);
    }

    el.thresholdSlider.addEventListener('input', (e) => {
      updateThreshold(e.target.value);
    });

    document.querySelectorAll('.threshold-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        updateThreshold(btn.dataset.threshold);
      });
    });

    document.querySelectorAll('.curve-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.thresholdCurveMode = btn.dataset.curve === 'pr' ? 'pr' : 'roc';
        document.querySelectorAll('.curve-toggle-btn').forEach(b => {
          b.classList.toggle('active', b === btn);
        });
        if (el.thresholdCurveTitle) {
          el.thresholdCurveTitle.textContent = state.thresholdCurveMode === 'roc'
            ? 'ROC Curve (FPR vs TPR)'
            : 'PR Curve (Recall vs Precision)';
        }
        renderThresholdCurveSvg();
      });
    });

    if (el.btnSyncThresholdToMatrix) {
      el.btnSyncThresholdToMatrix.addEventListener('click', () => {
        if (!state.lastThresholdCounts) return;
        state.tp = state.lastThresholdCounts.tp;
        state.fp = state.lastThresholdCounts.fp;
        state.fn = state.lastThresholdCounts.fn;
        state.tn = state.lastThresholdCounts.tn;
        state.activePresetId = null;
        document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('active'));

        document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'tab-matrix'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-matrix'));

        render();

        const origText = el.btnSyncThresholdToMatrix.textContent;
        el.btnSyncThresholdToMatrix.textContent = '✓ Synced to Main Playground!';
        setTimeout(() => {
          el.btnSyncThresholdToMatrix.textContent = origText;
        }, 1800);
      });
    }

    updateThreshold(0.50);
  }

  /**
   * Render ROC (FPR vs TPR) or PR (Recall vs Precision) Curve SVG synced with thresholdSlider
   */
  function renderThresholdCurveSvg(currentEval) {
    const svg = el.thresholdCurveSvg;
    if (!svg) return;
    svg.innerHTML = '';

    const originX = 52;
    const originY = 270;
    const plotW = 380;
    const plotH = 245;
    const ns = 'http://www.w3.org/2000/svg';

    const makeEl = (tag, attrs, text) => {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, v);
      }
      if (text !== undefined) node.textContent = text;
      return node;
    };

    // Plot Box
    svg.appendChild(makeEl('rect', {
      x: originX, y: originY - plotH, width: plotW, height: plotH,
      fill: '#ffffff', stroke: '#dc2626', 'stroke-width': '1.5'
    }));

    // Grid & Ticks
    for (let i = 0; i <= 5; i++) {
      const frac = i / 5;
      const gx = originX + frac * plotW;
      const gy = originY - frac * plotH;

      if (i > 0 && i < 5) {
        svg.appendChild(makeEl('line', {
          x1: gx, y1: originY - plotH, x2: gx, y2: originY,
          stroke: '#f0f0f0', 'stroke-width': '1'
        }));
        svg.appendChild(makeEl('line', {
          x1: originX, y1: gy, x2: originX + plotW, y2: gy,
          stroke: '#f0f0f0', 'stroke-width': '1'
        }));
      }

      svg.appendChild(makeEl('text', {
        x: gx, y: originY + 15, 'text-anchor': 'middle',
        'font-family': "'Fira Code', monospace", 'font-size': '10', fill: '#000'
      }, frac.toFixed(1)));

      svg.appendChild(makeEl('text', {
        x: originX - 8, y: gy + 3, 'text-anchor': 'end',
        'font-family': "'Fira Code', monospace", 'font-size': '10', fill: '#000'
      }, frac.toFixed(1)));
    }

    const isRoc = state.thresholdCurveMode === 'roc';
    const sweep = state.thresholdSweep || [];

    // Reference baseline
    if (isRoc) {
      svg.appendChild(makeEl('line', {
        x1: originX, y1: originY, x2: originX + plotW, y2: originY - plotH,
        stroke: '#999999', 'stroke-width': '1', 'stroke-dasharray': '4,4'
      }));
    } else {
      const pop = state.syntheticPopulation || [];
      const posCount = pop.filter(s => s.actual === 1).length;
      const prevalence = pop.length > 0 ? posCount / pop.length : 0.5;
      const baseY = originY - prevalence * plotH;
      svg.appendChild(makeEl('line', {
        x1: originX, y1: baseY, x2: originX + plotW, y2: baseY,
        stroke: '#999999', 'stroke-width': '1', 'stroke-dasharray': '4,4'
      }));
    }

    // Curve Path
    if (sweep.length > 0) {
      const pts = sweep.map(pt => ({
        x: isRoc ? pt.fpr : pt.recall,
        y: isRoc ? pt.tpr : pt.precision
      })).sort((a, b) => (a.x - b.x) || (a.y - b.y));

      let d = '';
      pts.forEach((p, idx) => {
        const sx = originX + Math.min(1, Math.max(0, p.x)) * plotW;
        const sy = originY - Math.min(1, Math.max(0, p.y)) * plotH;
        d += `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)} `;
      });

      svg.appendChild(makeEl('path', {
        d: d.trim(), fill: 'none', stroke: '#dc2626', 'stroke-width': '2.5'
      }));
    }

    // Current Operating Point synced with thresholdSlider
    const evalRes = currentEval || Engine.evaluateThreshold(state.syntheticPopulation || [], state.threshold);
    const { tp, fp } = evalRes.counts;
    const curXVal = isRoc ? evalRes.metrics.extended.fpr : evalRes.metrics.core.recall;
    const curYVal = isRoc ? evalRes.metrics.core.recall : ((tp + fp) > 0 ? evalRes.metrics.core.precision : 1.0);

    const cx = originX + Math.min(1, Math.max(0, curXVal)) * plotW;
    const cy = originY - Math.min(1, Math.max(0, curYVal)) * plotH;

    svg.appendChild(makeEl('line', {
      x1: cx, y1: originY - plotH, x2: cx, y2: originY,
      stroke: '#dc2626', 'stroke-width': '1', 'stroke-dasharray': '3,3'
    }));
    svg.appendChild(makeEl('line', {
      x1: originX, y1: cy, x2: originX + plotW, y2: cy,
      stroke: '#dc2626', 'stroke-width': '1', 'stroke-dasharray': '3,3'
    }));
    svg.appendChild(makeEl('circle', {
      cx: cx.toFixed(1), cy: cy.toFixed(1), r: '6',
      fill: '#000000', stroke: '#dc2626', 'stroke-width': '2.5'
    }));

    const labelX = cx > originX + plotW * 0.62 ? cx - 10 : cx + 10;
    const labelAnchor = cx > originX + plotW * 0.62 ? 'end' : 'start';
    const labelY = cy < (originY - plotH + 25) ? cy + 16 : cy - 10;
    const coordText = isRoc
      ? `FPR: ${curXVal.toFixed(2)}, TPR: ${curYVal.toFixed(2)}`
      : `R: ${curXVal.toFixed(2)}, P: ${curYVal.toFixed(2)}`;

    svg.appendChild(makeEl('text', {
      x: labelX.toFixed(1), y: labelY.toFixed(1), 'text-anchor': labelAnchor,
      'font-family': "'Fira Code', monospace", 'font-size': '10.5', 'font-weight': '700', fill: '#000'
    }, coordText));

    // Axis Titles
    svg.appendChild(makeEl('text', {
      x: originX + plotW / 2, y: 306, 'text-anchor': 'middle',
      'font-size': '11.5', 'font-weight': '700', fill: '#000'
    }, isRoc ? 'False Positive Rate (FPR)' : 'Recall (TPR)'));

    svg.appendChild(makeEl('text', {
      x: -(originY - plotH / 2), y: 15, transform: 'rotate(-90)', 'text-anchor': 'middle',
      'font-size': '11.5', 'font-weight': '700', fill: '#000'
    }, isRoc ? 'True Positive Rate (TPR)' : 'Precision (PPV)'));
  }

  /**
   * Render Population Strip Chart (SVG)
   */
  function renderPopulationSvg() {
    const svg = el.populationSvg;
    svg.innerHTML = '';

    const width = 760;
    const height = 220;
    const paddingLeft = 60;
    const paddingRight = 40;
    const plotWidth = width - paddingLeft - paddingRight;

    // Background and Axis Line
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', paddingLeft);
    bg.setAttribute('y', 20);
    bg.setAttribute('width', plotWidth);
    bg.setAttribute('height', 160);
    bg.setAttribute('fill', '#ffffff');
    bg.setAttribute('stroke', '#dc2626');
    bg.setAttribute('stroke-width', '1.5');
    svg.appendChild(bg);

    // Ticks & Labels (0.0 to 1.0)
    for (let t = 0; t <= 10; t++) {
      const val = t / 10;
      const x = paddingLeft + val * plotWidth;
      
      const tick = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      tick.setAttribute('x1', x);
      tick.setAttribute('x2', x);
      tick.setAttribute('y1', 180);
      tick.setAttribute('y2', 186);
      tick.setAttribute('stroke', '#dc2626');
      tick.setAttribute('stroke-width', '1');
      svg.appendChild(tick);

      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', x);
      label.setAttribute('y', 202);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-family', "'Fira Code', monospace");
      label.setAttribute('font-size', '10');
      label.setAttribute('fill', '#000000');
      label.textContent = val.toFixed(1);
      svg.appendChild(label);
    }

    // Row Labels
    const labelPos = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    labelPos.setAttribute('x', paddingLeft - 8);
    labelPos.setAttribute('y', 70);
    labelPos.setAttribute('text-anchor', 'end');
    labelPos.setAttribute('font-size', '11');
    labelPos.setAttribute('font-weight', '700');
    labelPos.setAttribute('fill', '#000000');
    labelPos.textContent = 'Actual Pos (1)';
    svg.appendChild(labelPos);

    const labelNeg = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    labelNeg.setAttribute('x', paddingLeft - 8);
    labelNeg.setAttribute('y', 130);
    labelNeg.setAttribute('text-anchor', 'end');
    labelNeg.setAttribute('font-size', '11');
    labelNeg.setAttribute('font-weight', '700');
    labelNeg.setAttribute('fill', '#000000');
    labelNeg.textContent = 'Actual Neg (0)';
    svg.appendChild(labelNeg);

    // Scatter Dots
    const pop = state.syntheticPopulation || [];
    pop.forEach((item, index) => {
      const x = paddingLeft + item.score * plotWidth;
      // Stagger slightly vertically for readability
      const jitter = ((index % 7) - 3) * 3;
      const y = item.actual === 1 ? 65 + jitter : 125 + jitter;

      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', x.toFixed(1));
      circle.setAttribute('cy', y.toFixed(1));
      circle.setAttribute('r', '4');

      const isPredictedPos = item.score >= state.threshold;

      if (item.actual === 1) {
        // Ground Truth Positive
        circle.setAttribute('fill', isPredictedPos ? '#dc2626' : '#000000');
        circle.setAttribute('stroke', '#000000');
        circle.setAttribute('stroke-width', '1');
      } else {
        // Ground Truth Negative
        circle.setAttribute('fill', isPredictedPos ? '#fee2e2' : '#ffffff');
        circle.setAttribute('stroke', isPredictedPos ? '#dc2626' : '#000000');
        circle.setAttribute('stroke-width', '1.5');
      }

      svg.appendChild(circle);
    });

    // Threshold Line
    const threshX = paddingLeft + state.threshold * plotWidth;
    const threshLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    threshLine.setAttribute('x1', threshX);
    threshLine.setAttribute('x2', threshX);
    threshLine.setAttribute('y1', 15);
    threshLine.setAttribute('y2', 185);
    threshLine.setAttribute('stroke', '#dc2626');
    threshLine.setAttribute('stroke-width', '3');
    svg.appendChild(threshLine);

    // Threshold Marker Head
    const marker = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    marker.setAttribute('points', `${threshX - 6},15 ${threshX + 6},15 ${threshX},23`);
    marker.setAttribute('fill', '#dc2626');
    svg.appendChild(marker);

    // Region Explanatory Labels
    const leftText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    leftText.setAttribute('x', Math.max(paddingLeft + 10, threshX - 10));
    leftText.setAttribute('y', 35);
    leftText.setAttribute('text-anchor', 'end');
    leftText.setAttribute('font-size', '10');
    leftText.setAttribute('font-weight', '700');
    leftText.setAttribute('fill', '#444444');
    leftText.textContent = 'Predicted Negative (TN, FN) ⮘';
    svg.appendChild(leftText);

    const rightText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    rightText.setAttribute('x', Math.min(width - paddingRight - 10, threshX + 10));
    rightText.setAttribute('y', 35);
    rightText.setAttribute('text-anchor', 'start');
    rightText.setAttribute('font-size', '10');
    rightText.setAttribute('font-weight', '700');
    rightText.setAttribute('fill', '#dc2626');
    rightText.textContent = '⮚ Predicted Positive (TP, FP)';
    svg.appendChild(rightText);
  }

  /**
   * Setup Interactive Circle Diagram Listeners & Dragging
   */
  function setupCircleDiagramListeners() {
    if (!el.circleVennSvg) return;

    // Helper: Convert client coords to SVG viewBox coords
    function getSvgCoords(e) {
      const rect = el.circleVennSvg.getBoundingClientRect();
      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);
      if (clientX === undefined || clientY === undefined) return null;

      const scaleX = 680 / rect.width;
      const scaleY = 380 / rect.height;

      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    // Direct Drag on Predicted Circle / Handle
    function startCircleDrag(e) {
      const pt = getSvgCoords(e);
      if (!pt) return;

      circleState.isDragging = true;
      circleState.dragStartX = pt.x;
      circleState.dragStartY = pt.y;
      circleState.initialC2X = circleState.c2x;
      circleState.initialC2Y = circleState.c2y;
      if (el.svgCirclePredicted) {
        el.svgCirclePredicted.style.cursor = 'grabbing';
      }
    }

    function moveCircleDrag(e) {
      if (!circleState.isDragging) return;
      const pt = getSvgCoords(e);
      if (!pt) return;

      const dx = pt.x - circleState.dragStartX;
      const dy = pt.y - circleState.dragStartY;

      // Constrain inside canvas
      circleState.c2x = Math.max(50, Math.min(630, Math.round(circleState.initialC2X + dx)));
      circleState.c2y = Math.max(50, Math.min(330, Math.round(circleState.initialC2Y + dy)));

      renderCircleDiagram();
    }

    function endCircleDrag() {
      if (circleState.isDragging) {
        circleState.isDragging = false;
        if (el.svgCirclePredicted) {
          el.svgCirclePredicted.style.cursor = 'grab';
        }
      }
    }

    el.svgCirclePredicted.addEventListener('mousedown', startCircleDrag);
    el.svgDragHandle.addEventListener('mousedown', startCircleDrag);
    el.circleVennSvg.addEventListener('mousedown', (e) => {
      // Allow dragging anywhere near circle 2
      const pt = getSvgCoords(e);
      if (!pt) return;
      const distToC2 = Math.hypot(pt.x - circleState.c2x, pt.y - circleState.c2y);
      if (distToC2 <= circleState.r2 + 10) {
        startCircleDrag(e);
      }
    });

    window.addEventListener('mousemove', moveCircleDrag);
    window.addEventListener('mouseup', endCircleDrag);

    // Touch events
    el.svgCirclePredicted.addEventListener('touchstart', startCircleDrag, { passive: true });
    el.svgDragHandle.addEventListener('touchstart', startCircleDrag, { passive: true });
    window.addEventListener('touchmove', moveCircleDrag, { passive: true });
    window.addEventListener('touchend', endCircleDrag);

    // Circle Radius & Distance Sliders
    el.sliderPredictedRadius.addEventListener('input', (e) => {
      circleState.r2 = parseInt(e.target.value, 10) || 80;
      renderCircleDiagram();
    });

    el.sliderActualRadius.addEventListener('input', (e) => {
      circleState.r1 = parseInt(e.target.value, 10) || 80;
      renderCircleDiagram();
    });

    el.sliderCircleDistance.addEventListener('input', (e) => {
      const d = parseInt(e.target.value, 10) || 0;
      // Keep horizontal alignment with Circle 1
      circleState.c2x = circleState.c1x + d;
      circleState.c2y = circleState.c1y;
      renderCircleDiagram();
    });

    // Reset / Center Circle button
    el.btnResetCirclePosition.addEventListener('click', () => {
      circleState.c2x = circleState.c1x + 45;
      circleState.c2y = circleState.c1y;
      renderCircleDiagram();
    });

    // Circle Presets
    document.querySelectorAll('.circle-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const presetId = btn.dataset.preset;
        const presets = Engine.getCirclePresets();
        const p = presets.find(item => item.id === presetId);
        if (p) {
          circleState.r1 = p.r1;
          circleState.r2 = p.r2;
          circleState.c2x = circleState.c1x + p.d;
          circleState.c2y = circleState.c1y;

          document.querySelectorAll('.circle-preset-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');

          renderCircleDiagram();
        }
      });
    });

    // Sync to Main Matrix
    el.btnSyncCircleToMatrix.addEventListener('click', () => {
      if (circleState.lastSimulatedCounts) {
        state.tp = circleState.lastSimulatedCounts.tp;
        state.fp = circleState.lastSimulatedCounts.fp;
        state.fn = circleState.lastSimulatedCounts.fn;
        state.tn = circleState.lastSimulatedCounts.tn;
        state.activePresetId = null;

        // Switch to Tab 1
        document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'tab-matrix'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-matrix'));

        render();

        const origText = el.btnSyncCircleToMatrix.textContent;
        el.btnSyncCircleToMatrix.textContent = '✓ Synced to Main Playground!';
        setTimeout(() => {
          el.btnSyncCircleToMatrix.textContent = origText;
        }, 1800);
      }
    });
  }

  /**
   * Setup Event Listeners
   */
  function setupEventListeners() {
    // Inputs & Sliders Change Handlers
    function bindControl(inputElem, sliderElem, stateKey) {
      inputElem.addEventListener('input', () => {
        state[stateKey] = Math.max(0, parseInt(inputElem.value, 10) || 0);
        state.activePresetId = null;
        document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('active'));
        render();
      });

      sliderElem.addEventListener('input', () => {
        state[stateKey] = parseInt(sliderElem.value, 10) || 0;
        state.activePresetId = null;
        document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('active'));
        render();
      });
    }

    bindControl(el.inputTP, el.sliderTP, 'tp');
    bindControl(el.inputFP, el.sliderFP, 'fp');
    bindControl(el.inputFN, el.sliderFN, 'fn');
    bindControl(el.inputTN, el.sliderTN, 'tn');

    // Stepper Buttons
    document.querySelectorAll('.step-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        const delta = parseInt(btn.dataset.delta, 10) || 0;
        if (state[target] !== undefined) {
          state[target] = Math.max(0, state[target] + delta);
          state.activePresetId = null;
          document.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('active'));
          render();
        }
      });
    });

    // Navigation Tabs Switching
    document.querySelectorAll('.nav-tab').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => {
        const tabId = tabBtn.dataset.tab;
        document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));

        tabBtn.classList.add('active');
        const targetPane = document.getElementById(tabId);
        if (targetPane) {
          targetPane.classList.add('active');
        }

        if (tabId === 'tab-threshold') {
          renderPopulationSvg();
          renderThresholdCurveSvg();
        } else if (tabId === 'tab-sets') {
          renderCircleDiagram();
        }
      });
    });

    // F-Beta Selector Buttons (prevent card click-to-highlight toggle)
    if (el.fbetaSelector) {
      el.fbetaSelector.querySelectorAll('.fbeta-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.fBeta = parseFloat(btn.dataset.beta) || 1;
          el.fbetaSelector.querySelectorAll('.fbeta-btn').forEach(b => {
            b.classList.toggle('active', b === btn);
          });
          render();
        });
      });
    }

    // Metric Cards Click-to-Highlight
    [el.cardPrecision, el.cardRecall, el.cardF1, el.cardAccuracy].forEach(card => {
      card.addEventListener('click', () => {
        setMetricHighlight(card.dataset.metric);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setMetricHighlight(card.dataset.metric);
        }
      });
    });

    // 2D SVG Graph Click & Drag
    el.prGraphSvg.addEventListener('mousedown', (e) => {
      state.isDraggingGraph = true;
      handleGraphInteraction(e);
    });

    window.addEventListener('mousemove', (e) => {
      if (state.isDraggingGraph) {
        handleGraphInteraction(e);
      }
    });

    window.addEventListener('mouseup', () => {
      state.isDraggingGraph = false;
    });

    // Touch Support for Graph
    el.prGraphSvg.addEventListener('touchstart', (e) => {
      state.isDraggingGraph = true;
      handleGraphInteraction(e);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (state.isDraggingGraph) {
        handleGraphInteraction(e);
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      state.isDraggingGraph = false;
    });

    // Quick Matrix Action Buttons
    el.btnScaleUp.addEventListener('click', () => {
      state.tp = Math.round(state.tp * 2);
      state.fp = Math.round(state.fp * 2);
      state.fn = Math.round(state.fn * 2);
      state.tn = Math.round(state.tn * 2);
      render();
    });

    el.btnScaleDown.addEventListener('click', () => {
      state.tp = Math.max(0, Math.round(state.tp / 2));
      state.fp = Math.max(0, Math.round(state.fp / 2));
      state.fn = Math.max(0, Math.round(state.fn / 2));
      state.tn = Math.max(0, Math.round(state.tn / 2));
      render();
    });

    el.btnSwapClasses.addEventListener('click', () => {
      const prevTP = state.tp;
      const prevTN = state.tn;
      const prevFP = state.fp;
      const prevFN = state.fn;

      state.tp = prevTN;
      state.tn = prevTP;
      state.fp = prevFN;
      state.fn = prevFP;
      render();
    });

    el.btnZeroFP.addEventListener('click', () => {
      state.fp = 0;
      render();
    });

    el.btnZeroFN.addEventListener('click', () => {
      state.fn = 0;
      render();
    });

    // Reset Button
    el.resetAppBtn.addEventListener('click', () => {
      state.tp = 80;
      state.fp = 20;
      state.fn = 15;
      state.tn = 85;
      state.activePresetId = 'balanced';
      state.activeHighlight = null;
      document.querySelectorAll('.chip-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.presetId === 'balanced');
      });
      setMetricHighlight(null);
      render();
    });

    // Copy Summary Button
    el.copySummaryBtn.addEventListener('click', () => {
      const m = Engine.calculateMetrics(state.tp, state.fp, state.fn, state.tn);
      const text = [
        '=== MetricLab: Confusion Matrix & Metrics Summary ===',
        `Counts: TP=${state.tp}, FP=${state.fp}, FN=${state.fn}, TN=${state.tn} (Total=${m.totals.total})`,
        `Precision: ${Engine.formatPercent(m.core.precision)} (${Engine.formatDecimal(m.core.precision)})`,
        `Recall:    ${Engine.formatPercent(m.core.recall)} (${Engine.formatDecimal(m.core.recall)})`,
        `F1-Score:  ${Engine.formatPercent(m.core.f1)} (${Engine.formatDecimal(m.core.f1)})`,
        `Accuracy:  ${Engine.formatPercent(m.extended.accuracy)} (${Engine.formatDecimal(m.extended.accuracy)})`,
        `Specificity: ${Engine.formatPercent(m.extended.specificity)}`,
        `MCC:         ${Engine.formatDecimal(m.extended.mcc, 4)}`,
        '====================================================='
      ].join('\n');

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          const original = el.copySummaryBtn.innerHTML;
          el.copySummaryBtn.innerHTML = '<span>✓ Copied!</span>';
          setTimeout(() => {
            el.copySummaryBtn.innerHTML = original;
          }, 1800);
        }).catch(() => fallbackCopy(text));
      } else {
        fallbackCopy(text);
      }
    });

    function fallbackCopy(text) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        alert('Summary copied to clipboard!');
      } catch (err) {
        prompt('Copy metrics summary manually:', text);
      }
      document.body.removeChild(ta);
    }
  }

  // Application Entry Point
  function init() {
    queryElements();
    setupPresets();
    setupIsoF1Curves();
    setupThresholdSimulator();
    setupCircleDiagramListeners();
    setupEventListeners();
    render();
  }

  // Boot on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
