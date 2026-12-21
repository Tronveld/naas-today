const { test } = require('node:test');
const assert = require('node:assert/strict');

const { createClient } = require('../scripts/lib');

// Serves `total` rows the way PostgREST does: never more than `cap` per
// response, whatever limit was asked for.
async function readAll(total, cap) {
  const real = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(url);
    const q = new URL(url).searchParams;
    const from = Number(q.get('offset') || 0);
    const size = Math.min(cap, Number(q.get('limit') || cap));
    const rows = [];
    for (let i = from; i < Math.min(total, from + size); i++) rows.push({ id: i });
    return { ok: true, json: async () => rows };
  };
  try {
    const rows = await createClient('https://db.test', 'k').getAll('/events?select=id&order=date,id');
    return { rows, urls };
  } finally {
    globalThis.fetch = real;
  }
}

const ids = n => Array.from({ length: n }, (_, i) => i);

test('reads past the 1000-row cap, each row once', async () => {
  const { rows } = await readAll(2350, 1000);
  assert.deepEqual(rows.map(r => r.id), ids(2350));
});

test('a table of exactly one full page is complete', async () => {
  const { rows } = await readAll(1000, 1000);
  assert.deepEqual(rows.map(r => r.id), ids(1000));
});

// A project can set its cap lower; a short page must not read as the last one.
test('a lower server cap does not cut the result short', async () => {
  const { rows } = await readAll(1200, 500);
  assert.deepEqual(rows.map(r => r.id), ids(1200));
});

test('an empty table gives no rows', async () => {
  const { rows, urls } = await readAll(0, 1000);
  assert.deepEqual(rows, []);
  assert.equal(urls.length, 1);
});
