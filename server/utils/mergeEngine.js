const Diff = require('diff');

function splitLines(text) {
  if (!text) return [];
  return text.replace(/\r\n/g, '\n').split('\n');
}

/**
 * Convert Diff.diffArrays(baseLines, otherLines) into base-indexed edit operations:
 * { start: number, end: number, replacement: string[] }
 * - For deletions or replacements: start < end
 * - For pure insertions before base index `pos`: start === end === pos
 */
function extractEdits(baseLines, otherLines) {
  const parts = Diff.diffArrays(baseLines, otherLines);
  const edits = [];
  let basePos = 0;

  let i = 0;
  while (i < parts.length) {
    const part = parts[i];
    if (!part.added && !part.removed) {
      basePos += part.value.length;
      i++;
      continue;
    }

    const start = basePos;
    let end = basePos;
    let replacement = [];

    // Group adjacent removed + added hunks into a single replacement edit
    while (i < parts.length && (parts[i].added || parts[i].removed)) {
      if (parts[i].removed) {
        end += parts[i].value.length;
      } else if (parts[i].added) {
        replacement = replacement.concat(parts[i].value);
      }
      i++;
    }

    basePos = end;
    edits.push({ start, end, replacement });
  }

  return edits;
}

/**
 * Reconstruct lines produced by a single side's edits over baseLines[winStart..winEnd-1]
 */
function applyEditsToWindow(baseLines, edits, winStart, winEnd) {
  const result = [];
  let cursor = winStart;

  for (const edit of edits) {
    if (cursor < edit.start) {
      result.push(...baseLines.slice(cursor, edit.start));
    }
    result.push(...edit.replacement);
    cursor = edit.end;
  }

  if (cursor < winEnd) {
    result.push(...baseLines.slice(cursor, winEnd));
  }

  return result;
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Determine whether two edits overlap or touch in a conflicting way.
 * Two pure insertions at the same base index conflict; an edit covering [s, e)
 * conflicts with any edit whose range intersects [s, e] when insertions touch inside/edges.
 */
function editsOverlap(a, b) {
  // Both pure insertions at the exact same base gap
  if (a.start === a.end && b.start === b.end) {
    return a.start === b.start;
  }
  // A is insertion inside or on boundary of B (Wait: insertion right before start or right after end of a deleted block can collide)
  if (a.start === a.end) {
    return a.start >= b.start && a.start <= b.end;
  }
  if (b.start === b.end) {
    return b.start >= a.start && b.start <= a.end;
  }
  // Standard half-open interval overlap [a.start, a.end) vs [b.start, b.end)
  return a.start < b.end && b.start < a.end;
}

/**
 * Perform a deterministic line-based 3-way text merge:
 *   baseText   - Common ancestor text
 *   sourceText - Incoming branch HEAD text
 *   targetText - Target branch HEAD text
 *
 * Returns:
 *   {
 *     hasConflicts: boolean,
 *     mergedContent: string,
 *     conflicts: Array<{
 *       id: string,
 *       index: number,
 *       baseLines: string[],
 *       sourceLines: string[],
 *       targetLines: string[],
 *       startLineInMerged: number,
 *       endLineInMerged: number,
 *     }>,
 *     chunks: Array<
 *       | { type: 'clean', lines: string[] }
 *       | { type: 'conflict', id: string, baseLines: string[], sourceLines: string[], targetLines: string[] }
 *     >,
 *     stats: {
 *       autoMergedHunks: number,
 *       conflictCount: number,
 *       totalLines: number,
 *     }
 *   }
 */
function threeWayMerge(
  baseText = '',
  sourceText = '',
  targetText = '',
  labels = { source: 'source', target: 'target' }
) {
  const normBase = (baseText || '').replace(/\r\n/g, '\n');
  const normSource = (sourceText || '').replace(/\r\n/g, '\n');
  const normTarget = (targetText || '').replace(/\r\n/g, '\n');

  // Trivial fast-paths
  if (normSource === normTarget) {
    const lines = splitLines(normSource);
    return {
      hasConflicts: false,
      mergedContent: normSource,
      conflicts: [],
      chunks: lines.length ? [{ type: 'clean', lines }] : [],
      stats: { autoMergedHunks: 0, conflictCount: 0, totalLines: lines.length },
    };
  }
  if (normBase === normTarget) {
    const lines = splitLines(normSource);
    return {
      hasConflicts: false,
      mergedContent: normSource,
      conflicts: [],
      chunks: lines.length ? [{ type: 'clean', lines }] : [],
      stats: { autoMergedHunks: 1, conflictCount: 0, totalLines: lines.length },
    };
  }
  if (normBase === normSource) {
    const lines = splitLines(normTarget);
    return {
      hasConflicts: false,
      mergedContent: normTarget,
      conflicts: [],
      chunks: lines.length ? [{ type: 'clean', lines }] : [],
      stats: { autoMergedHunks: 1, conflictCount: 0, totalLines: lines.length },
    };
  }

  const baseLines = splitLines(normBase);
  const sourceLines = splitLines(normSource);
  const targetLines = splitLines(normTarget);

  const sourceEdits = extractEdits(baseLines, sourceLines);
  const targetEdits = extractEdits(baseLines, targetLines);

  let si = 0;
  let ti = 0;
  let baseCursor = 0;

  const mergedLines = [];
  const conflicts = [];
  const chunks = [];
  let autoMergedHunks = 0;

  const pushClean = (lines) => {
    if (!lines.length) return;
    mergedLines.push(...lines);
    if (chunks.length > 0 && chunks[chunks.length - 1].type === 'clean') {
      chunks[chunks.length - 1].lines.push(...lines);
    } else {
      chunks.push({ type: 'clean', lines: [...lines] });
    }
  };

  while (si < sourceEdits.length || ti < targetEdits.length) {
    const nextS = sourceEdits[si];
    const nextT = targetEdits[ti];

    // If only source edits remain or next source edit starts strictly before next target edit with no overlap
    if (nextS && (!nextT || (nextS.end < nextT.start && !editsOverlap(nextS, nextT)))) {
      if (baseCursor < nextS.start) {
        pushClean(baseLines.slice(baseCursor, nextS.start));
      }
      pushClean(nextS.replacement);
      autoMergedHunks++;
      baseCursor = nextS.end;
      si++;
      continue;
    }

    // If only target edits remain or next target edit starts strictly before next source edit with no overlap
    if (nextT && (!nextS || (nextT.end < nextS.start && !editsOverlap(nextS, nextT)))) {
      if (baseCursor < nextT.start) {
        pushClean(baseLines.slice(baseCursor, nextT.start));
      }
      pushClean(nextT.replacement);
      autoMergedHunks++;
      baseCursor = nextT.end;
      ti++;
      continue;
    }

    // Overlapping edits: build minimal combined conflict window [winStart, winEnd]
    let winStart = Math.min(nextS.start, nextT.start);
    let winEnd = Math.max(nextS.end, nextT.end);
    const windowS = [];
    const windowT = [];

    let expanded = true;
    while (expanded) {
      expanded = false;
      while (
        si < sourceEdits.length &&
        (sourceEdits[si].start < winEnd ||
          (sourceEdits[si].start === winEnd && sourceEdits[si].start === sourceEdits[si].end) ||
          editsOverlap(sourceEdits[si], { start: winStart, end: winEnd }))
      ) {
        const e = sourceEdits[si++];
        winStart = Math.min(winStart, e.start);
        winEnd = Math.max(winEnd, e.end);
        windowS.push(e);
        expanded = true;
      }
      while (
        ti < targetEdits.length &&
        (targetEdits[ti].start < winEnd ||
          (targetEdits[ti].start === winEnd && targetEdits[ti].start === targetEdits[ti].end) ||
          editsOverlap(targetEdits[ti], { start: winStart, end: winEnd }))
      ) {
        const e = targetEdits[ti++];
        winStart = Math.min(winStart, e.start);
        winEnd = Math.max(winEnd, e.end);
        windowT.push(e);
        expanded = true;
      }
    }

    if (baseCursor < winStart) {
      pushClean(baseLines.slice(baseCursor, winStart));
    }

    const baseSlice = baseLines.slice(winStart, winEnd);
    const sourceSlice = applyEditsToWindow(baseLines, windowS, winStart, winEnd);
    const targetSlice = applyEditsToWindow(baseLines, windowT, winStart, winEnd);

    if (arraysEqual(sourceSlice, targetSlice)) {
      // Identical concurrent edit: clean auto-merge
      pushClean(sourceSlice);
      autoMergedHunks++;
    } else {
      // Real conflict
      const conflictIdx = conflicts.length + 1;
      const conflictId = `conflict-${conflictIdx}`;
      const startLineInMerged = mergedLines.length + 1;

      const block = [
        `<<<<<<< ${labels.source || 'source'}`,
        ...sourceSlice,
        '=======',
        ...targetSlice,
        `>>>>>>> ${labels.target || 'target'}`,
      ];
      mergedLines.push(...block);

      const endLineInMerged = mergedLines.length;
      conflicts.push({
        id: conflictId,
        index: conflictIdx,
        baseLines: baseSlice,
        sourceLines: sourceSlice,
        targetLines: targetSlice,
        startLineInMerged,
        endLineInMerged,
      });
      chunks.push({
        type: 'conflict',
        id: conflictId,
        baseLines: baseSlice,
        sourceLines: sourceSlice,
        targetLines: targetSlice,
      });
    }

    baseCursor = winEnd;
  }

  // Remaining trailing base lines
  if (baseCursor < baseLines.length) {
    pushClean(baseLines.slice(baseCursor));
  }

  return {
    hasConflicts: conflicts.length > 0,
    mergedContent: mergedLines.join('\n'),
    conflicts,
    chunks,
    stats: {
      autoMergedHunks,
      conflictCount: conflicts.length,
      totalLines: mergedLines.length,
    },
  };
}

/**
 * Check whether text still contains unresolved conflict markers
 */
function hasConflictMarkers(text = '') {
  return /^(<<<<<<< |=======$|>>>>>>> )/m.test(text);
}

module.exports = {
  threeWayMerge,
  hasConflictMarkers,
};
