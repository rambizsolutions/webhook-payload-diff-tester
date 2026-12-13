# Webhook Payload Diff Tester

Paste two JSON webhook payloads (before/after, or two providers' versions of the same event) and get a structural diff:

- **Added / removed fields** with JSON-path addresses (e.g. `data.customer.name`, `items[2]`).
- **Type-changed fields** (e.g. `amount` going from `number` to `string`).
- **Array index alignment** — arrays are compared element-by-element by index; extra elements on either side are reported at their index path.
- **Flat list of every changed leaf value** with before/after values.
- **Breaking changes only** filter — hides cosmetic reordering and whitespace, and hides additive/value-only changes, leaving only removals and type changes.
- **Copyable changelog** of the current diff view.

All parsing and diffing happens in the browser. Nothing is uploaded, and the page works offline from the file system.

## What counts as a breaking change

A change is treated as breaking when a consumer that relied on the previous shape could break:

- a field or array element was **removed**;
- a field **changed type** (including `null` vs non-null).

Added fields and changed leaf values are reported but are not breaking by themselves. Pure reordering of object keys produces no diff records at all, so it is inherently cosmetic; whitespace differences disappear after `JSON.parse`.

## How to run

Open `index.html` directly in a browser (double-click it, or `open index.html` on macOS / `start index.html` on Windows). No server, no build step, no network access required.

## How to test

```
node tests/logic.test.js
```

The test file uses only Node's built-in `assert`, requires `../assets/logic.js`, and exits non-zero on failure.

Actual output:

```
ok - typeOf distinguishes primitives and containers
ok - joinPath formats identifiers and indices
ok - deepEqual ignores object key order
ok - diff returns empty for identical payloads
ok - diff flags pure reordering as cosmetic (zero changes)
ok - diff flags nested reordering as cosmetic
ok - diff treats whitespace-only differences as cosmetic
ok - diff reports added and removed fields with paths
ok - diff reports nested added field
ok - diff reports type-changed fields
ok - diff reports object-to-array type change
ok - diff reports changed leaf values
ok - diff aligns arrays by index and reports extra elements
ok - diff reports removed array element at its index
ok - diff reports changed element inside array
ok - filterBreaking keeps removed and type-changed only
ok - filterBreaking hides added fields and value changes
ok - filterBreaking on pure reordering yields zero
ok - summarize counts each kind
ok - toChangelog renders a readable line per change
ok - toChangelog reports no changes for identical payloads
ok - diff handles root-level type change
ok - diff treats null vs value as type change
ok - 23 checks passed
```

## Limits

- **Arrays are aligned by index only.** There is no key-based matching (e.g. by `id`), so inserting an element at the front of an array will report every subsequent element as changed. This is deliberate: index alignment is predictable and does not guess at identity.
- **Object key order is ignored.** Reordering keys is never reported, even without the breaking-only filter.
- **Numbers are compared with `===`.** `1` and `1.0` are equal after parsing; very large integers beyond `Number.MAX_SAFE_INTEGER` may lose precision during `JSON.parse`.
- **No JSON Patch / RFC 6902 output.** The changelog is human-readable text, not a machine-applicable patch.
- **No schema inference.** The tool diffs two concrete payloads; it does not validate against a schema or infer one.
- **Root-level type changes** are reported at the empty path, shown as `(root)`.
- **Input must be valid JSON.** Comments, trailing commas, and single quotes are rejected with an error message.
