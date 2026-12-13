'use strict';

const assert = require('assert');
const Logic = require('../assets/logic.js');

let checks = 0;
function check(name, fn) {
  try {
    fn();
    checks++;
    console.log('ok - ' + name);
  } catch (e) {
    console.error('not ok - ' + name);
    console.error(e && e.stack ? e.stack : e);
    process.exit(1);
  }
}

// ---- typeOf -------------------------------------------------------------

check('typeOf distinguishes primitives and containers', function () {
  assert.strictEqual(Logic.typeOf(null), 'null');
  assert.strictEqual(Logic.typeOf([]), 'array');
  assert.strictEqual(Logic.typeOf({}), 'object');
  assert.strictEqual(Logic.typeOf('x'), 'string');
  assert.strictEqual(Logic.typeOf(1), 'number');
  assert.strictEqual(Logic.typeOf(true), 'boolean');
});

// ---- joinPath -----------------------------------------------------------

check('joinPath formats identifiers and indices', function () {
  assert.strictEqual(Logic.joinPath('', 'id'), 'id');
  assert.strictEqual(Logic.joinPath('data', 'amount'), 'data.amount');
  assert.strictEqual(Logic.joinPath('items', 0), 'items[0]');
  assert.strictEqual(Logic.joinPath('', 2), '[2]');
  assert.strictEqual(Logic.joinPath('a', 'weird key'), 'a["weird key"]');
});

// ---- deepEqual ----------------------------------------------------------

check('deepEqual ignores object key order', function () {
  assert.strictEqual(Logic.deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 }), true);
  assert.strictEqual(Logic.deepEqual({ a: 1 }, { a: 2 }), false);
  assert.strictEqual(Logic.deepEqual([1, 2], [1, 2]), true);
  assert.strictEqual(Logic.deepEqual([1, 2], [2, 1]), false);
});

// ---- diff: no changes ---------------------------------------------------

check('diff returns empty for identical payloads', function () {
  const a = { id: 1, tags: ['x', 'y'], meta: { ok: true } };
  const b = { id: 1, tags: ['x', 'y'], meta: { ok: true } };
  assert.deepStrictEqual(Logic.diff(a, b), []);
});

// ---- diff: pure reordering is cosmetic ----------------------------------

check('diff flags pure reordering as cosmetic (zero changes)', function () {
  const before = { a: 1, b: 2, c: 3 };
  const after = { c: 3, a: 1, b: 2 };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 0);
  assert.strictEqual(Logic.filterBreaking(changes).length, 0);
});

check('diff flags nested reordering as cosmetic', function () {
  const before = { outer: { x: 1, y: 2 }, list: [{ p: 1, q: 2 }] };
  const after = { list: [{ q: 2, p: 1 }], outer: { y: 2, x: 1 } };
  assert.strictEqual(Logic.diff(before, after).length, 0);
});

// ---- diff: whitespace is cosmetic ---------------------------------------

check('diff treats whitespace-only differences as cosmetic', function () {
  const before = JSON.parse('{"a":1,"b":[1,2]}');
  const after = JSON.parse('{ "a" : 1 ,\n "b" : [ 1 , 2 ] }');
  assert.strictEqual(Logic.diff(before, after).length, 0);
});

// ---- diff: added / removed ----------------------------------------------

check('diff reports added and removed fields with paths', function () {
  const before = { id: 1, old: 'x' };
  const after = { id: 1, fresh: 'y' };
  const changes = Logic.diff(before, after);
  const byKind = {};
  for (const c of changes) byKind[c.kind + ':' + c.path] = c;
  assert.ok(byKind['removed:old'], 'removed old');
  assert.ok(byKind['added:fresh'], 'added fresh');
  assert.strictEqual(changes.length, 2);
});

check('diff reports nested added field', function () {
  const before = { data: { a: 1 } };
  const after = { data: { a: 1, b: 2 } };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'added');
  assert.strictEqual(changes[0].path, 'data.b');
});

// ---- diff: type changes -------------------------------------------------

check('diff reports type-changed fields', function () {
  const before = { amount: 4200 };
  const after = { amount: '4200' };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'type-changed');
  assert.strictEqual(changes[0].path, 'amount');
  assert.strictEqual(changes[0].beforeType, 'number');
  assert.strictEqual(changes[0].afterType, 'string');
});

check('diff reports object-to-array type change', function () {
  const before = { items: { a: 1 } };
  const after = { items: [1] };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'type-changed');
  assert.strictEqual(changes[0].beforeType, 'object');
  assert.strictEqual(changes[0].afterType, 'array');
});

// ---- diff: leaf value changes -------------------------------------------

check('diff reports changed leaf values', function () {
  const before = { status: 'ok', count: 1 };
  const after = { status: 'failed', count: 1 };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'changed');
  assert.strictEqual(changes[0].path, 'status');
  assert.strictEqual(changes[0].before, 'ok');
  assert.strictEqual(changes[0].after, 'failed');
});

// ---- diff: array index alignment ----------------------------------------

check('diff aligns arrays by index and reports extra elements', function () {
  const before = { items: [{ sku: 'A' }, { sku: 'B' }] };
  const after = { items: [{ sku: 'A' }, { sku: 'B' }, { sku: 'C' }] };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'added');
  assert.strictEqual(changes[0].path, 'items[2]');
});

check('diff reports removed array element at its index', function () {
  const before = { items: [1, 2, 3] };
  const after = { items: [1, 2] };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'removed');
  assert.strictEqual(changes[0].path, 'items[2]');
});

check('diff reports changed element inside array', function () {
  const before = { items: [{ qty: 1 }, { qty: 2 }] };
  const after = { items: [{ qty: 1 }, { qty: 5 }] };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'changed');
  assert.strictEqual(changes[0].path, 'items[1].qty');
});

// ---- breaking filter ----------------------------------------------------

check('filterBreaking keeps removed and type-changed only', function () {
  const before = { a: 1, b: 'x', c: true };
  const after = { a: 2, b: 3, d: 'new' };
  const changes = Logic.diff(before, after);
  const breaking = Logic.filterBreaking(changes);
  const kinds = breaking.map(function (c) { return c.kind + ':' + c.path; }).sort();
  assert.deepStrictEqual(kinds, ['removed:c', 'type-changed:b']);
});

check('filterBreaking hides added fields and value changes', function () {
  const before = { status: 'ok' };
  const after = { status: 'failed', extra: 1 };
  const changes = Logic.diff(before, after);
  assert.strictEqual(changes.length, 2);
  assert.strictEqual(Logic.filterBreaking(changes).length, 0);
});

check('filterBreaking on pure reordering yields zero', function () {
  const before = { a: 1, b: 2 };
  const after = { b: 2, a: 1 };
  assert.strictEqual(Logic.filterBreaking(Logic.diff(before, after)).length, 0);
});

// ---- summarize ----------------------------------------------------------

check('summarize counts each kind', function () {
  const before = { a: 1, b: 'x', c: true };
  const after = { a: 2, b: 3, d: 'new' };
  const s = Logic.summarize(Logic.diff(before, after));
  assert.strictEqual(s.added, 1);
  assert.strictEqual(s.removed, 1);
  assert.strictEqual(s.typeChanged, 1);
  assert.strictEqual(s.changed, 1);
  assert.strictEqual(s.total, 4);
});

// ---- changelog ----------------------------------------------------------

check('toChangelog renders a readable line per change', function () {
  const before = { status: 'ok' };
  const after = { status: 'failed' };
  const text = Logic.toChangelog(Logic.diff(before, after));
  assert.ok(text.indexOf('CHANGED') === 0, 'starts with CHANGED');
  assert.ok(text.indexOf('status') !== -1, 'mentions path');
  assert.ok(text.indexOf('"ok"') !== -1, 'mentions before value');
  assert.ok(text.indexOf('"failed"') !== -1, 'mentions after value');
});

check('toChangelog reports no changes for identical payloads', function () {
  assert.strictEqual(Logic.toChangelog(Logic.diff({ a: 1 }, { a: 1 })), 'No changes.');
});

// ---- root-level type change ---------------------------------------------

check('diff handles root-level type change', function () {
  const changes = Logic.diff({ a: 1 }, [1]);
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'type-changed');
  assert.strictEqual(changes[0].path, '');
});

// ---- null handling ------------------------------------------------------

check('diff treats null vs value as type change', function () {
  const changes = Logic.diff({ a: null }, { a: 1 });
  assert.strictEqual(changes.length, 1);
  assert.strictEqual(changes[0].kind, 'type-changed');
  assert.strictEqual(changes[0].beforeType, 'null');
  assert.strictEqual(changes[0].afterType, 'number');
});

console.log('ok - ' + checks + ' checks passed');
