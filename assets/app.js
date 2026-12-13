(function () {
  'use strict';

  const Logic = window.PayloadDiffLogic;

  const beforeEl = document.getElementById('before');
  const afterEl = document.getElementById('after');
  const diffBtn = document.getElementById('diffBtn');
  const sampleBtn = document.getElementById('sampleBtn');
  const clearBtn = document.getElementById('clearBtn');
  const breakingOnlyEl = document.getElementById('breakingOnly');
  const errorEl = document.getElementById('error');
  const resultsEl = document.getElementById('results');
  const summaryBarEl = document.getElementById('summaryBar');
  const structuralEl = document.getElementById('structural');
  const leavesEl = document.getElementById('leaves');
  const changelogEl = document.getElementById('changelog');
  const copyBtn = document.getElementById('copyBtn');

  let lastChanges = [];

  const SAMPLE_BEFORE = {
    id: 'evt_1001',
    type: 'payment.succeeded',
    created: 1700000000,
    data: {
      amount: 4200,
      currency: 'usd',
      customer: { id: 'cus_1', email: 'a@example.com' },
      items: [
        { sku: 'A-1', qty: 1 },
        { sku: 'B-2', qty: 2 }
      ]
    }
  };

  const SAMPLE_AFTER = {
    id: 'evt_1001',
    type: 'payment.succeeded',
    created: 1700000120,
    data: {
      amount: 4200,
      currency: 'usd',
      customer: { id: 'cus_1', email: 'a@example.com', name: 'Ada' },
      items: [
        { sku: 'A-1', qty: 1 },
        { sku: 'B-2', qty: 3 },
        { sku: 'C-3', qty: 1 }
      ],
      livemode: true
    }
  };

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
    resultsEl.hidden = true;
  }

  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = '';
  }

  function parseInput(text, label) {
    const trimmed = text.trim();
    if (trimmed === '') {
      throw new Error(label + ' is empty. Paste a JSON payload.');
    }
    try {
      return JSON.parse(trimmed);
    } catch (e) {
      throw new Error(label + ' is not valid JSON: ' + e.message);
    }
  }

  function tagFor(kind) {
    const map = { added: 'add', removed: 'del', 'type-changed': 'type', changed: 'chg' };
    return map[kind] || 'chg';
  }

  function labelFor(kind) {
    const map = { added: 'added', removed: 'removed', 'type-changed': 'type', changed: 'changed' };
    return map[kind] || kind;
  }

  function renderStructural(changes) {
    structuralEl.innerHTML = '';
    if (changes.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No structural changes.';
      structuralEl.appendChild(li);
      return;
    }
    for (const c of changes) {
      const li = document.createElement('li');
      const tag = document.createElement('span');
      tag.className = 'tag ' + tagFor(c.kind);
      tag.textContent = labelFor(c.kind);
      li.appendChild(tag);
      const path = document.createElement('span');
      path.className = 'path';
      path.textContent = c.path === '' ? '(root)' : c.path;
      li.appendChild(path);
      if (c.kind === 'type-changed') {
        const val = document.createElement('span');
        val.className = 'val';
        val.textContent = '  ' + c.beforeType + ' -> ' + c.afterType;
        li.appendChild(val);
      } else if (c.kind === 'added') {
        const val = document.createElement('span');
        val.className = 'val';
        val.textContent = '  = ' + Logic.formatValue(c.after);
        li.appendChild(val);
      } else if (c.kind === 'removed') {
        const val = document.createElement('span');
        val.className = 'val';
        val.textContent = '  (was ' + Logic.formatValue(c.before) + ')';
        li.appendChild(val);
      }
      structuralEl.appendChild(li);
    }
  }

  function renderLeaves(changes) {
    leavesEl.innerHTML = '';
    const leaves = changes.filter(function (c) { return c.kind === 'changed'; });
    if (leaves.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No changed leaf values.';
      leavesEl.appendChild(li);
      return;
    }
    for (const c of leaves) {
      const li = document.createElement('li');
      const tag = document.createElement('span');
      tag.className = 'tag chg';
      tag.textContent = 'changed';
      li.appendChild(tag);
      const path = document.createElement('span');
      path.className = 'path';
      path.textContent = c.path;
      li.appendChild(path);
      const val = document.createElement('span');
      val.className = 'val';
      val.textContent = '  ' + Logic.formatValue(c.before) + ' -> ' + Logic.formatValue(c.after);
      li.appendChild(val);
      leavesEl.appendChild(li);
    }
  }

  function renderSummary(changes) {
    const s = Logic.summarize(changes);
    summaryBarEl.innerHTML = '';
    const items = [
      ['Total', s.total],
      ['Added', s.added],
      ['Removed', s.removed],
      ['Type changed', s.typeChanged],
      ['Value changed', s.changed]
    ];
    for (const [label, n] of items) {
      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.innerHTML = label + ': <b>' + n + '</b>';
      summaryBarEl.appendChild(pill);
    }
  }

  function render() {
    const breakingOnly = breakingOnlyEl.checked;
    const shown = breakingOnly ? Logic.filterBreaking(lastChanges) : lastChanges;
    renderSummary(shown);
    renderStructural(shown);
    renderLeaves(shown);
    changelogEl.textContent = Logic.toChangelog(shown);
    resultsEl.hidden = false;
  }

  function runDiff() {
    clearError();
    let before, after;
    try {
      before = parseInput(beforeEl.value, 'Before payload');
      after = parseInput(afterEl.value, 'After payload');
    } catch (e) {
      showError(e.message);
      return;
    }
    lastChanges = Logic.diff(before, after);
    render();
  }

  diffBtn.addEventListener('click', runDiff);

  breakingOnlyEl.addEventListener('change', function () {
    if (!resultsEl.hidden) render();
  });

  sampleBtn.addEventListener('click', function () {
    beforeEl.value = JSON.stringify(SAMPLE_BEFORE, null, 2);
    afterEl.value = JSON.stringify(SAMPLE_AFTER, null, 2);
    runDiff();
  });

  clearBtn.addEventListener('click', function () {
    beforeEl.value = '';
    afterEl.value = '';
    lastChanges = [];
    clearError();
    resultsEl.hidden = true;
  });

  copyBtn.addEventListener('click', function () {
    const text = changelogEl.textContent || '';
    function done() {
      copyBtn.textContent = 'Copied';
      setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  });

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
    done();
  }
})();
