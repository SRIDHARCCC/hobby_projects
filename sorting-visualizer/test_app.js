/**
 * End-to-end verification script for SortLab (Sorting Visualizer)
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const SortingEngine = require('./sorting-engine.js');

console.log("=== RUNNING SORTLAB INTEGRATION SUITE ===");

// Check 1: File Integrity
const requiredFiles = [
  'index.html',
  'style.css',
  'sorting-engine.js',
  'app.js',
  'server.py',
  'Dockerfile',
  'nginx.conf',
  '.dockerignore',
  'README.md'
];

console.log("\n[Check 1] Verifying Required Files:");
requiredFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) {
    console.error(`FAILED: Missing required file: ${file}`);
    process.exit(1);
  }
  const stat = fs.statSync(filePath);
  console.log(`  ✓ ${file} (${stat.size} bytes)`);
});
console.log("✓ Check 1 Passed: All 9 core files exist.");

// Check 2: Production SortingEngine Generator Verification
console.log("\n[Check 2] Verifying Production SortingEngine Generators (5 algorithms):");

const algorithms = ['bubble', 'selection', 'merge', 'insertion', 'quick'];
assert.deepStrictEqual(
  SortingEngine.ALGORITHMS.slice().sort(),
  algorithms.slice().sort(),
  'SortingEngine.ALGORITHMS should expose all 5 algorithms'
);

function runGeneratorToCompletion(algo, input) {
  const arr = [...input];
  const stats = { comparisons: 0, swaps: 0 };
  const gen = SortingEngine.createGenerator(algo, arr, stats);

  let steps = 0;
  let sawPivot = false;
  let lastDescriptor = null;

  while (true) {
    const res = gen.next();
    if (res.value) {
      lastDescriptor = res.value;
      if (res.value.highlights && res.value.highlights.pivot !== undefined) {
        sawPivot = true;
      }
    }
    if (res.done) break;
    steps++;
    if (steps > 10000) {
      throw new Error(`Generator for ${algo} exceeded step safety limit`);
    }
  }

  return { sorted: arr, stats, steps, sawPivot, lastDescriptor };
}

const testInputs = [
  { name: 'standard random', data: [64, 34, 25, 12, 22, 11, 90] },
  { name: 'reversed', data: [5, 4, 3, 2, 1] },
  { name: 'already sorted', data: [1, 2, 3, 4, 5] },
  { name: 'single element', data: [42] },
  { name: 'empty array', data: [] },
  { name: 'duplicates', data: [9, 9, 3, 3, 7, 1] },
  { name: 'all equal', data: [7, 7, 7, 7] },
  { name: 'negatives and zero', data: [-5, 0, -1, 3, 0] }
];

testInputs.forEach(({ name, data }, idx) => {
  const expected = [...data].sort((a, b) => a - b);

  algorithms.forEach(algo => {
    const result = runGeneratorToCompletion(algo, data);
    assert.deepStrictEqual(
      result.sorted,
      expected,
      `${algo} failed on "${name}" [${data.join(', ')}]`
    );

    // Final descriptor should mark all indices as sorted
    assert.ok(result.lastDescriptor && result.lastDescriptor.highlights, `${algo} missing final highlights`);
    assert.strictEqual(
      result.lastDescriptor.highlights.sorted.size,
      data.length,
      `${algo} should mark all ${data.length} indices sorted on "${name}"`
    );

    if (algo === 'quick' && data.length >= 2) {
      assert.ok(result.sawPivot, `quick sort should emit pivot highlight on "${name}"`);
    }
  });

  console.log(`  ✓ Case ${idx + 1} (${name}): [${data.slice(0, 5).join(', ')}${data.length > 5 ? '...' : ''}] sorted by all 5 algorithms`);
});

console.log("✓ Check 2 Passed: Bubble, Selection, Merge, Insertion & Quick Sort generators validated.");

console.log("\n==========================================");
console.log("🎉 ALL TESTS PASSED! APPLICATION VERIFIED.");
console.log("==========================================");
