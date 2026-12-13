(function (root) {
  'use strict';

  // ---- Type helpers -------------------------------------------------------

  function typeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v;
  }

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function isContainer(v) {
    return Array.isArray(v) || isPlainObject(v);
  }

  // ---- JSON path formatting ----------------------------------------------

  function joinPath(base, key) {
    if (typeof key === 'number') return base + '[' + key + ']';
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
      return base ? base + '.' + key : key;
    }
    return base + '[' + JSON.stringify(key) + ']';
  }

  // ---- Value formatting ---------------------------------------------------

  function formatValue(v) {
    const t = typeOf(v);
    if (t === 'string') return JSON.stringify(v);
    if (t === 'null') return 'null';
    if (t === 'array') return 'array(' + v.length + ')';
    if (t === 'object') return 'object(' + Object.keys(v).length + ')';
    return String(v);
  }

  // ---- Deep equality (structural, order-insensitive for object keys) ------

  function deepEqual(a, b) {
    const ta = typeOf(a);
    const tb = typeOf(b);
    if (ta !== tb) return false;
    if (ta === 'array') {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!deepEqual(a[i], b[i])) return false;
      }
      return true;
    }
    if (ta === 'object') {
      const ka = Object.keys(a);
      const kb = Object.keys(b);
      if (ka.length !== kb.length) return false;
      for (const k of ka) {
        if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
        if (!deepEqual(a[k], b[k])) return false;
      }
      return true;
    }
    return a === b;
  }

  // ---- Diff engine --------------------------------------------------------
  //
  // Produces a flat list of change records. Each record:
  //   { kind: 'added'|'removed'|'type-changed'|'changed', path, before, after }
  //
  // 'changed' records are only emitted for leaf values (primitives).
  // Container additions/removals are emitted once at the container path.
  //
  // Array alignment: index-by-index. Extra indices on either side are
  // reported as added/removed at that index path.

  function diffValues(before, after, path, out) {
    const tb = typeOf(before);
    const ta = typeOf(after);

    if (tb !== ta) {
      out.push({ kind: 'type-changed', path: path, before: before, after: after, beforeType: tb, afterType: ta });
      return;
    }

    if (tb === 'array') {
      const len = Math.max(before.length, after.length);
      for (let i = 0; i < len; i++) {
        const p = joinPath(path, i);
        if (i >= before.length) {
          out.push({ kind: 'added', path: p, before: undefined, after: after[i] });
        } else if (i >= after.length) {
          out.push({ kind: 'removed', path: p, before: before[i], after: undefined });
        } else {
          diffValues(before[i], after[i], p, out);
        }
      }
      return;
    }

    if (tb === 'object') {
      const keys = new Set(Object.keys(before).concat(Object.keys(after)));
      for (const k of keys) {
        const p = joinPath(path, k);
        const inB = Object.prototype.hasOwnProperty.call(before, k);
        const inA = Object.prototype.hasOwnProperty.call(after, k);
        if (inB && !inA) {
          out.push({ kind: 'removed', path: p, before: before[k], after: undefined });
        } else if (!inB && inA) {
          out.push({ kind: 'added', path: p, before: undefined, after: after[k] });
        } else {
          diffValues(before[k], after[k], p, out);
        }
      }
      return;
    }

    // primitives
    if (before !== after) {
      out.push({ kind: 'changed', path: path, before: before, after: after });
    }
  }

  function diff(before, after) {
    const out = [];
    diffValues(before, after, '', out);
    return out;
  }

  // ---- Breaking-change classification ------------------------------------
  //
  // A change is "breaking" when it can break a consumer that relied on the
  // previous shape:
  //   - removed field / array element
  //   - type-changed field
  //   - added field is NOT breaking (consumers ignore unknown fields)
  //   - value change on a leaf is NOT breaking by itself (cosmetic)
  //
  // Pure reordering of object keys produces no records at all, so it is
  // inherently cosmetic. Whitespace differences vanish after JSON.parse.

  function isBreaking(change) {
    return change.kind === 'removed' || change.kind === 'type-changed';
  }

  function filterBreaking(changes) {
    return changes.filter(isBreaking);
  }

  // ---- Changelog rendering ------------------------------------------------

  function describeChange(c) {
    const p = c.path === '' ? '(root)' : c.path;
    switch (c.kind) {
      case 'added':
        return 'ADDED    ' + p + ' = ' + formatValue(c.after);
      case 'removed':
        return 'REMOVED  ' + p + ' (was ' + formatValue(c.before) + ')';
      case 'type-changed':
        return 'TYPE     ' + p + ': ' + c.beforeType + ' -> ' + c.afterType;
      case 'changed':
        return 'CHANGED  ' + p + ': ' + formatValue(c.before) + ' -> ' + formatValue(c.after);
      default:
        return c.kind + ' ' + p;
    }
  }

  function toChangelog(changes) {
    if (changes.length === 0) return 'No changes.';
    return changes.map(describeChange).join('\n');
  }

  // ---- Summary ------------------------------------------------------------

  function summarize(changes) {
    const s = { added: 0, removed: 0, typeChanged: 0, changed: 0, total: changes.length };
    for (const c of changes) {
      if (c.kind === 'added') s.added++;
      else if (c.kind === 'removed') s.removed++;
      else if (c.kind === 'type-changed') s.typeChanged++;
      else if (c.kind === 'changed') s.changed++;
    }
    return s;
  }

  // ---- Public API ---------------------------------------------------------

  const api = {
    typeOf: typeOf,
    deepEqual: deepEqual,
    joinPath: joinPath,
    formatValue: formatValue,
    diff: diff,
    isBreaking: isBreaking,
    filterBreaking: filterBreaking,
    describeChange: describeChange,
    toChangelog: toChangelog,
    summarize: summarize
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PayloadDiffLogic = api;
  }
})(typeof window !== 'undefined' ? window : null);
