# 📊 MetricLab: Confusion Matrix, Precision, Recall & F1 Visualizer

> An interactive, architectural visual lab designed to explore the mechanics and trade-offs of binary classification evaluation: **True Positives (TP)**, **True Negatives (TN)**, **False Positives (FP)**, **False Negatives (FN)**, **Precision**, **Recall**, and the **F1-Score**.

---

## 🎯 Pedagogical Objectives

When students, engineers, and machine learning practitioners evaluate predictive models, they frequently encounter fundamental questions:
- *Why does a 99% accurate model often fail completely in fraud detection or rare cancer screening?*
- *Why do Precision and Recall pull in opposite directions when adjusting a decision threshold?*
- *Why does the F1-Score use the Harmonic Mean instead of the simple Arithmetic Average?*
- *When should an engineering team optimize for High Recall (low FN) vs. High Precision (low FP)?*
- *How does the decision boundary threshold ($\tau$) directly dictate the balance between Type I and Type II errors?*

**MetricLab** breaks down the confusion matrix and its derived metrics into a visual, interactive sandbox with real-time feedback, set-theoretic Euler/Venn diagrams, 2D Precision-Recall operational spaces with Iso-F1 contours, and a dynamic decision threshold simulator.

---

## 📐 Mathematical Foundations

### 1. The Confusion Matrix (2x2 Contingency Table)

For any binary classifier predicting positive ($\hat{y} = 1$) or negative ($\hat{y} = 0$) against ground truth ($y \in \{0, 1\}$):

| | **Predicted Positive ($\hat{y} = 1$)** | **Predicted Negative ($\hat{y} = 0$)** | **Marginal Total** |
|---|---|---|---|
| **Actual Positive ($y = 1$)** | **True Positive (TP)**<br>*(Hit / Power)* | **False Negative (FN)**<br>*(Miss / Type II Error)* | **Condition Positive (P)**<br>$P = TP + FN$ |
| **Actual Negative ($y = 0$)** | **False Positive (FP)**<br>*(False Alarm / Type I Error)* | **True Negative (TN)**<br>*(Correct Rejection)* | **Condition Negative (N)**<br>$N = FP + TN$ |
| **Marginal Total** | **Predicted Positive (PP)**<br>$PP = TP + FP$ | **Predicted Negative (PN)**<br>$PN = FN + TN$ | **Total Population**<br>$N_{\text{total}} = TP + FP + FN + TN$ |

---

### 2. Core Metrics Formulations

#### **Precision (Positive Predictive Value - PPV)**
$$\text{Precision} = \frac{TP}{TP + FP} = \frac{TP}{\text{Predicted Positives}}$$
- **Intuition:** "Of all items the model flagged as positive, what percentage was actually positive?"
- **Risk:** Sensitive to False Positives ($FP$). If a spam filter has low precision, critical emails are misclassified as spam.

#### **Recall (Sensitivity / True Positive Rate - TPR)**
$$\text{Recall} = \frac{TP}{TP + FN} = \frac{TP}{\text{Actual Positives}}$$
- **Intuition:** "Of all actual positive instances in reality, what fraction did the model successfully detect?"
- **Risk:** Sensitive to False Negatives ($FN$). If a cancer diagnostic tool has low recall, sick patients go undetected.

#### **F1-Score (Harmonic Mean)**
$$F_1 = 2 \times \frac{\text{Precision} \times \text{Recall}}{\text{Precision} + \text{Recall}} = \frac{2 \times TP}{2 \times TP + FP + FN}$$
- **Why Harmonic Mean?** The harmonic mean penalizes extreme imbalances between Precision and Recall. If a dummy model achieves $100\%$ Recall by predicting positive for everything, but has $1\%$ Precision:
  - **Arithmetic Mean:** $\frac{1.0 + 0.01}{2} = 50.5\%$ *(Misleadingly decent!)*
  - **Harmonic Mean ($F_1$):** $2 \times \frac{1.0 \times 0.01}{1.0 + 0.01} \approx 1.98\%$ *(Accurately flags total failure!)*

#### **Specificity (True Negative Rate - TNR)**
$$\text{Specificity} = \frac{TN}{TN + FP} = 1 - \text{FPR}$$
- **Intuition:** Ability to correctly reject healthy or negative instances.

#### **Accuracy & The Imbalance Paradox**
$$\text{Accuracy} = \frac{TP + TN}{TP + FP + FN + TN}$$
- **The Paradox:** On an imbalanced dataset with $990$ negatives and $10$ positives, a trivial model predicting negative for everything scores **$99.0\%$ Accuracy**, but has **$0\%$ Recall, $0\%$ Precision, and $0\%$ F1**!

#### **Matthews Correlation Coefficient (MCC)**
$$\text{MCC} = \frac{TP \times TN - FP \times FN}{\sqrt{(TP + FP)(TP + FN)(TN + FP)(TN + FN)}}$$
- Ranges from $-1.0$ (complete disagreement) through $0.0$ (random guessing) to $+1.0$ (perfect classification).

---

### 3. The Precision-Recall Trade-off & Iso-F1 Curves

By solving the $F_1$ equation for Precision ($P$) in terms of Recall ($R$):
$$P = \frac{F_1 \times R}{2R - F_1} \quad \left(\text{defined for } R > \frac{F_1}{2}\right)$$
These form hyperbolic contour lines (**Iso-F1 curves**) across the $[0, 1] \times [0, 1]$ operational space. MetricLab plots these curves dynamically, allowing users to see the exact trade-off point where their model operates.

---

## 🌟 Key Application Features

### ▦ Tab 1: Interactive Confusion Matrix & Metrics
- **Dynamic 2x2 Table**: Adjust $TP, FP, FN, TN$ via direct number inputs, range sliders, or instant stepper buttons ($-5, -1, +1, +5$).
- **Click-to-Highlight Component Inspection**: Clicking any primary metric card (Precision, Recall, F1, Accuracy) highlights the corresponding cells in the matrix (e.g. Precision illuminates $TP$ and $FP$).
- **Real-Time Formula Arithmetic**: Displays full substituted arithmetic step-by-step for every calculation.
- **2D Operational Plot (SVG)**: Live interactive coordinate space plotting Recall ($X$) vs. Precision ($Y$) with dashed Iso-F1 contour lines ($F_1 = 0.2, 0.4, 0.6, 0.8$). Drag the operational point to re-derive matrix counts!
- **100% Proportional Stacked Distribution Bar**: Treemap-style proportional bar showing how the population partitions into $TP, FP, FN, TN$.
- **Quick Preset Scenarios**:
  - *Balanced Performance* (TP=80, FP=20, FN=15, TN=85)
  - *Spam Filter (High Precision / Low FP)* (TP=90, FP=5, FN=40, TN=265)
  - *Medical Screening (High Recall / Low FN)* (TP=96, FP=55, FN=4, TN=245)
  - *Fraud Detection (Class Imbalance Trap)* (TP=8, FP=12, FN=2, TN=978)
  - *Trivial All-Positive Predictor* (TP=100, FP=150, FN=0, TN=0)
  - *Random Guessing (Coin Toss)* (TP=50, FP=50, FN=50, TN=50)

### ⚲ Tab 2: Decision Threshold Simulator
- **Continuous Threshold Slider ($\tau \in [0.00, 1.00]$)**: Slide the decision boundary across ground-truth positive and negative Gaussian distributions.
- **Instant Confusion Update**: Watch how sliding to the right cuts False Positives (boosting Precision) while creating False Negatives (lowering Recall).
- **Dual-Distribution Strip Chart**: Visualizes individual samples and the cutoff boundary line in SVG.

### ◎ Tab 3: Interactive Circle Diagram (Venn / Euler Dynamics)
- **Direct Interactive Dragging**: Drag Circle B (Predicted Positives) directly with mouse or touch, or adjust radii and offset distance sliders.
- **Dynamic Geometric Overlap ($A_{\text{overlap}} = TP$)**: Closed-form circle-circle intersection lens computation calculates exact overlap area in real time.
- **Physical Precision & Recall Mechanics**:
  - *Precision as Target Purity:* $\text{Precision} = \frac{\text{Overlap Area}}{\text{Predicted Circle Area}} = \frac{TP}{TP + FP}$. Demonstrates why expanding Circle B beyond Circle A spills into False Positives and degrades precision.
  - *Recall as Target Coverage:* $\text{Recall} = \frac{\text{Overlap Area}}{\text{Actual Circle Area}} = \frac{TP}{TP + FN}$. Demonstrates why shrinking Circle B leaves parts of Circle A uncovered, degrading recall.
- **Physical Meters & Dynamic Explanations**: Real-time progress bars for Precision, Recall, and F1, accompanied by an intelligent dynamic physics banner that explains the current configuration.
- **Sync to Playground**: One-click sync button applies the circle diagram's derived counts directly into the main 2x2 confusion matrix.

### 🕮 Tab 4: Mathematical Theory & Guide
- **Deep Reference Guide**: Thorough write-up of Type I & Type II errors, harmonic mean derivation, and practical engineering trade-off matrix.

---

## 🎨 Architectural Design System

Adhering strictly to the specified clean architectural guidelines:
- **Canvas / Background**: Clean white (`#ffffff` / `#fcfcfc`).
- **Typography**: Deep crisp black (`#000000` / `#1a1a1a`) with clean monospace accents (`Fira Code`).
- **Borders & Dividers**: Distinct structural red (`#dc2626` / `#b91c1c`, 2px solid).
- **Minimalist Aesthetic**: High-contrast, blueprint-style layout with zero unnecessary decorative clutter or heavy glowing gradients.

---

## 🛠️ Repository Architecture & File Structure

```text
hobby_projects/confusion-matrix-visualizer/
├── index.html         # Semantic layout, header, tabs, matrix, and SVG visualizers
├── style.css          # Design system stylesheet (White bg, black text, red borders)
├── metrics-engine.js  # Pure domain logic, metrics calculations & threshold simulator
├── app.js             # UI controller, event bindings, SVG rendering, and reactivity
├── server.py          # Standalone Python 3 HTTP server (zero external dependencies)
├── test_app.js        # Automated Node.js integration verification test suite
├── Dockerfile         # Multi-platform Nginx container template (nginx:alpine)
├── nginx.conf         # Dynamic $PORT reverse proxy configuration
├── .dockerignore      # Container build exclusions
└── README.md          # Comprehensive educational & technical documentation
```

---

## 🚀 How to Run

### Option 1: Direct in Web Browser (Zero Installation)
Simply open `index.html` directly in any web browser:
```bash
# Windows
start index.html

# macOS
open index.html

# Linux
xdg-open index.html
```

### Option 2: Standalone Python Server
Run the built-in HTTP server (no pip packages required):
```bash
python server.py --open
```
*Listens on port 8080 (or respects `$PORT` in cloud environments).*

### Option 3: Docker Container
Build and run the lightweight Alpine Nginx image:
```bash
docker build -t confusion-matrix-visualizer .
docker run -p 8080:8080 confusion-matrix-visualizer
```
Navigate to `http://localhost:8080` in your browser.

---

## 🧪 Automated Testing

Execute the comprehensive Node.js test suite:
```bash
node test_app.js
```
The suite verifies:
1. Standard matrix evaluations ($TP, FP, FN, TN$).
2. Safe zero-division handling for empty matrices.
3. Perfect ($1.0$) and worst-case ($-1.0$ MCC) boundaries.
4. Class imbalance trap detection.
5. Iso-F1 contour calculations.
6. Synthetic population threshold evaluations.
7. Preset integrity.
8. Required repository file existence and non-empty size checks.

---

## 📜 Compliance & Verification

Run the repository compliance audit script:
```bash
python ../.agents/skills/hobby-project-builder/scripts/verify.py confusion-matrix-visualizer
```

---

## 📄 License

MIT License. Open-source educational project in the [Hobby Projects](../README.md) collection.
