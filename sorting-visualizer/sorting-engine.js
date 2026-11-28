/**
 * SortingEngine - Pure, DOM-free UMD module providing generator-based
 * steppers for Bubble, Selection, Merge, Insertion, and Quick Sort.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else {
    root.SortingEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function markAllSorted(sortedIndices, n) {
    for (let k = 0; k < n; k++) {
      sortedIndices.add(k);
    }
  }

  function* bubbleSort(arr, stats) {
    const n = arr.length;
    const sortedIndices = new Set();

    for (let i = 0; i < n; i++) {
      let swappedInThisPass = false;

      for (let j = 0; j < n - i - 1; j++) {
        stats.comparisons++;

        yield {
          highlights: {
            comparing: [j, j + 1],
            sorted: sortedIndices
          },
          explanation: `Comparing adjacent items: index <code>${j}</code> (value <strong>${arr[j]}</strong>) and index <code>${j + 1}</code> (value <strong>${arr[j + 1]}</strong>).`,
          sound: { type: 'compare', value: Math.max(arr[j], arr[j + 1]) }
        };

        if (arr[j] > arr[j + 1]) {
          const temp = arr[j];
          arr[j] = arr[j + 1];
          arr[j + 1] = temp;
          stats.swaps++;
          swappedInThisPass = true;

          yield {
            highlights: {
              swapping: [j, j + 1],
              sorted: sortedIndices
            },
            explanation: `Since <strong>${temp} &gt; ${arr[j]}</strong>, they are out of order! 🔀 Swapping index <code>${j}</code> and <code>${j + 1}</code>.`,
            sound: { type: 'swap', value: arr[j] }
          };
        }
      }

      const sortedIdx = n - i - 1;
      sortedIndices.add(sortedIdx);

      yield {
        highlights: { sorted: sortedIndices },
        explanation: `Pass <strong>${i + 1}</strong> complete: <strong>${arr[sortedIdx]}</strong> has bubbled up to its final sorted position at index <code>${sortedIdx}</code>.`
      };

      if (!swappedInThisPass) {
        markAllSorted(sortedIndices, n);
        yield {
          highlights: { sorted: sortedIndices },
          explanation: `🎯 <strong>Early Exit:</strong> No swaps occurred during this entire pass! The array is completely sorted.`
        };
        break;
      }
    }

    markAllSorted(sortedIndices, n);
    return {
      highlights: { sorted: sortedIndices },
      explanation: `Bubble Sort finished! Total comparisons: <strong>${stats.comparisons}</strong>, total swaps: <strong>${stats.swaps}</strong>.`
    };
  }

  function* selectionSort(arr, stats) {
    const n = arr.length;
    const sortedIndices = new Set();

    for (let i = 0; i < n; i++) {
      let minIdx = i;

      yield {
        highlights: {
          min: minIdx,
          sorted: sortedIndices
        },
        explanation: `Pass <strong>${i + 1}</strong>: Setting initial minimum candidate as index <code>${i}</code> (value: <strong>${arr[i]}</strong>). Scanning rest of list...`
      };

      for (let j = i + 1; j < n; j++) {
        stats.comparisons++;

        yield {
          highlights: {
            comparing: [j],
            min: minIdx,
            sorted: sortedIndices
          },
          explanation: `Checking index <code>${j}</code> (value <strong>${arr[j]}</strong>) against current minimum <strong>${arr[minIdx]}</strong> at index <code>${minIdx}</code>.`,
          sound: { type: 'compare', value: arr[j] }
        };

        if (arr[j] < arr[minIdx]) {
          minIdx = j;
          yield {
            highlights: {
              min: minIdx,
              sorted: sortedIndices
            },
            explanation: `✨ New minimum discovered! Found smaller value <strong>${arr[minIdx]}</strong> at index <code>${minIdx}</code>.`
          };
        }
      }

      if (minIdx !== i) {
        stats.swaps++;
        const oldVal = arr[i];
        const minVal = arr[minIdx];

        arr[minIdx] = oldVal;
        arr[i] = minVal;

        yield {
          highlights: {
            swapping: [i, minIdx],
            sorted: sortedIndices
          },
          explanation: `🔀 Swapping minimum element <strong>${minVal}</strong> from index <code>${minIdx}</code> into sorted position at index <code>${i}</code>.`,
          sound: { type: 'swap', value: minVal }
        };
      } else {
        yield {
          highlights: {
            min: i,
            sorted: sortedIndices
          },
          explanation: `Element <strong>${arr[i]}</strong> at index <code>${i}</code> is already the smallest remaining. No swap needed!`
        };
      }

      sortedIndices.add(i);
      yield {
        highlights: { sorted: sortedIndices },
        explanation: `Position <code>${i}</code> is now permanently locked into sorted order.`
      };
    }

    markAllSorted(sortedIndices, n);
    return {
      highlights: { sorted: sortedIndices },
      explanation: `Selection Sort finished! Total comparisons: <strong>${stats.comparisons}</strong>, total swaps: <strong>${stats.swaps}</strong>.`
    };
  }

  function* mergeArrays(arr, start, mid, end, sortedIndices, stats) {
    const leftPart = arr.slice(start, mid + 1);
    const rightPart = arr.slice(mid + 1, end + 1);

    yield {
      highlights: {
        range: [start, end],
        sorted: sortedIndices
      },
      explanation: `Conquer: Merging sorted halves [<code>${start}..${mid}</code>] and [<code>${mid + 1}..${end}</code>].`
    };

    let i = 0;
    let j = 0;
    const temp = [];

    while (i < leftPart.length && j < rightPart.length) {
      stats.comparisons++;

      const leftIdx = start + i;
      const rightIdx = mid + 1 + j;

      yield {
        highlights: {
          range: [start, end],
          comparing: [leftIdx, rightIdx],
          sorted: sortedIndices
        },
        explanation: `Comparing left element <strong>${leftPart[i]}</strong> (index <code>${leftIdx}</code>) with right element <strong>${rightPart[j]}</strong> (index <code>${rightIdx}</code>).`,
        sound: { type: 'compare', value: Math.max(leftPart[i], rightPart[j]) }
      };

      if (leftPart[i] <= rightPart[j]) {
        temp.push(leftPart[i]);
        i++;
      } else {
        temp.push(rightPart[j]);
        j++;
      }
    }

    while (i < leftPart.length) {
      temp.push(leftPart[i]);
      i++;
    }

    while (j < rightPart.length) {
      temp.push(rightPart[j]);
      j++;
    }

    for (let t = 0; t < temp.length; t++) {
      const targetIdx = start + t;
      arr[targetIdx] = temp[t];
      stats.swaps++;

      if (start === 0 && end === arr.length - 1) {
        sortedIndices.add(targetIdx);
      }

      yield {
        highlights: {
          range: [start, end],
          overwriting: [targetIdx],
          sorted: sortedIndices
        },
        explanation: `Writing sorted element <strong>${temp[t]}</strong> into array index <code>${targetIdx}</code>.`,
        sound: { type: 'write', value: temp[t] }
      };
    }

    yield {
      highlights: {
        range: [start, end],
        sorted: sortedIndices
      },
      explanation: `Subarray [<code>${start}..${end}</code>] is now merged in sorted sequence.`
    };
  }

  function* mergeSortRecursive(arr, start, end, sortedIndices, stats) {
    if (start >= end) return;
    const mid = Math.floor((start + end) / 2);

    yield {
      highlights: {
        range: [start, end],
        sorted: sortedIndices
      },
      explanation: `Divide: Splitting subarray [<code>${start}..${end}</code>] at midpoint <code>${mid}</code>.`
    };

    yield* mergeSortRecursive(arr, start, mid, sortedIndices, stats);
    yield* mergeSortRecursive(arr, mid + 1, end, sortedIndices, stats);
    yield* mergeArrays(arr, start, mid, end, sortedIndices, stats);
  }

  function* mergeSort(arr, stats) {
    const n = arr.length;
    const sortedIndices = new Set();

    if (n > 1) {
      yield* mergeSortRecursive(arr, 0, n - 1, sortedIndices, stats);
    }

    markAllSorted(sortedIndices, n);
    return {
      highlights: { sorted: sortedIndices },
      explanation: `Merge Sort finished! Total comparisons: <strong>${stats.comparisons}</strong>, total writes: <strong>${stats.swaps}</strong>.`
    };
  }

  function* insertionSort(arr, stats) {
    const n = arr.length;
    const sortedIndices = new Set();

    if (n > 0) {
      sortedIndices.add(0);
    }

    for (let i = 1; i < n; i++) {
      const key = arr[i];
      let j = i - 1;

      yield {
        highlights: {
          comparing: [i],
          sorted: sortedIndices
        },
        explanation: `Pass <strong>${i}</strong>: Selecting key <strong>${key}</strong> at index <code>${i}</code> to insert into the sorted left portion.`
      };

      while (j >= 0) {
        stats.comparisons++;

        yield {
          highlights: {
            comparing: [j, j + 1],
            sorted: sortedIndices
          },
          explanation: `Comparing <strong>${arr[j]}</strong> (index <code>${j}</code>) with key <strong>${key}</strong>.`,
          sound: { type: 'compare', value: arr[j] }
        };

        if (arr[j] > key) {
          arr[j + 1] = arr[j];
          stats.swaps++;

          yield {
            highlights: {
              swapping: [j, j + 1],
              sorted: sortedIndices
            },
            explanation: `Since <strong>${arr[j]} &gt; ${key}</strong>, shifting <strong>${arr[j]}</strong> right to index <code>${j + 1}</code>.`,
            sound: { type: 'swap', value: arr[j + 1] }
          };
          j--;
        } else {
          break;
        }
      }

      arr[j + 1] = key;
      sortedIndices.add(i);

      yield {
        highlights: {
          overwriting: [j + 1],
          sorted: sortedIndices
        },
        explanation: `Inserted key <strong>${key}</strong> into its sorted position at index <code>${j + 1}</code>.`,
        sound: { type: 'write', value: key }
      };
    }

    markAllSorted(sortedIndices, n);
    return {
      highlights: { sorted: sortedIndices },
      explanation: `Insertion Sort finished! Total comparisons: <strong>${stats.comparisons}</strong>, total shifts: <strong>${stats.swaps}</strong>.`
    };
  }

  function* quickSortRecursive(arr, low, high, sortedIndices, stats) {
    if (low > high) return;
    if (low === high) {
      sortedIndices.add(low);
      yield {
        highlights: { sorted: sortedIndices },
        explanation: `Single-element partition at index <code>${low}</code> (value <strong>${arr[low]}</strong>) is sorted.`
      };
      return;
    }

    const pivotVal = arr[high];
    const pivotIdx = high;

    yield {
      highlights: {
        range: [low, high],
        pivot: pivotIdx,
        sorted: sortedIndices
      },
      explanation: `Partitioning [<code>${low}..${high}</code>] using pivot <strong>${pivotVal}</strong> at index <code>${pivotIdx}</code>.`
    };

    let i = low - 1;
    for (let j = low; j < high; j++) {
      stats.comparisons++;

      yield {
        highlights: {
          range: [low, high],
          comparing: [j],
          pivot: pivotIdx,
          sorted: sortedIndices
        },
        explanation: `Comparing index <code>${j}</code> (value <strong>${arr[j]}</strong>) against pivot <strong>${pivotVal}</strong>.`,
        sound: { type: 'compare', value: arr[j] }
      };

      if (arr[j] < pivotVal) {
        i++;
        if (i !== j) {
          const temp = arr[i];
          arr[i] = arr[j];
          arr[j] = temp;
          stats.swaps++;

          yield {
            highlights: {
              range: [low, high],
              swapping: [i, j],
              pivot: pivotIdx,
              sorted: sortedIndices
            },
            explanation: `<strong>${arr[i]} &lt; ${pivotVal}</strong>: Swapping index <code>${i}</code> and index <code>${j}</code> into the left partition.`,
            sound: { type: 'swap', value: arr[i] }
          };
        }
      }
    }

    const finalPivotIdx = i + 1;
    if (finalPivotIdx !== high) {
      const temp = arr[finalPivotIdx];
      arr[finalPivotIdx] = arr[high];
      arr[high] = temp;
      stats.swaps++;

      yield {
        highlights: {
          range: [low, high],
          swapping: [finalPivotIdx, high],
          pivot: finalPivotIdx,
          sorted: sortedIndices
        },
        explanation: `🔀 Placing pivot <strong>${pivotVal}</strong> into its final sorted slot at index <code>${finalPivotIdx}</code>.`,
        sound: { type: 'swap', value: pivotVal }
      };
    }

    sortedIndices.add(finalPivotIdx);
    yield {
      highlights: {
        range: [low, high],
        pivot: finalPivotIdx,
        sorted: sortedIndices
      },
      explanation: `Pivot <strong>${pivotVal}</strong> is now locked at index <code>${finalPivotIdx}</code>. Recursing on left and right partitions.`
    };

    yield* quickSortRecursive(arr, low, finalPivotIdx - 1, sortedIndices, stats);
    yield* quickSortRecursive(arr, finalPivotIdx + 1, high, sortedIndices, stats);
  }

  function* quickSort(arr, stats) {
    const n = arr.length;
    const sortedIndices = new Set();

    if (n > 0) {
      yield* quickSortRecursive(arr, 0, n - 1, sortedIndices, stats);
    }

    markAllSorted(sortedIndices, n);
    return {
      highlights: { sorted: sortedIndices },
      explanation: `Quick Sort finished! Total comparisons: <strong>${stats.comparisons}</strong>, total swaps: <strong>${stats.swaps}</strong>.`
    };
  }

  const ALGORITHMS = {
    bubble: bubbleSort,
    selection: selectionSort,
    merge: mergeSort,
    insertion: insertionSort,
    quick: quickSort
  };

  function createGenerator(algoType, array, stats) {
    const fn = ALGORITHMS[algoType];
    if (!fn) {
      throw new Error(`Unknown sorting algorithm: ${algoType}`);
    }
    const sharedStats = stats || { comparisons: 0, swaps: 0 };
    return fn(array, sharedStats);
  }

  return {
    ALGORITHMS: Object.keys(ALGORITHMS),
    createGenerator,
    bubble: bubbleSort,
    selection: selectionSort,
    merge: mergeSort,
    insertion: insertionSort,
    quick: quickSort
  };
}));
