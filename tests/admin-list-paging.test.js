const { test } = require('node:test');
const assert = require('node:assert/strict');

const { handleGet } = require('../netlify/functions/admin-events');

// 1160 events behind a database that answers at most 1000 rows per request, as
// on 2026-12-21, when the panel could not show anything after May 2027.
async function list(params, total = 1160) {
  const real = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(new URL(url));
    if (url.includes('/submission_contacts')) {
      return { ok: true, json: async () => [{ event_id: total - 1, email: 'a@example.test' }] };
    }
    const from = Number(new URL(url).searchParams.get('offset') || 0);
    const rows = [];
    for (let i = from; i < Math.min(total, from + 1000); i++) rows.push({ id: i });
    return { ok: true, json: async () => rows };
  };
  try {
    const res = await handleGet({ queryStringParameters: params }, 'https://db.test', 'k');
    return { status: res.statusCode, rows: JSON.parse(res.body), urls };
  } finally {
    globalThis.fetch = real;
  }
}

test('the panel lists every event, each once', async () => {
  const { status, rows } = await list({});
  assert.equal(status, 200);
  assert.equal(rows.length, 1160);
  assert.equal(new Set(rows.map(r => r.id)).size, 1160);
});

test('the filters apply to every page', async () => {
  const { rows, urls } = await list({ status: 'approved', recurring: 'true' });
  assert.equal(rows.length, 1160);
  for (const u of urls) {
    assert.equal(u.searchParams.get('status'), 'eq.approved');
    assert.equal(u.searchParams.get('recurring_group_id'), 'not.is.null');
  }
});

// Many events share a date and time; without a unique last column the database
// may order them differently per page, repeating some rows and losing others.
test('pages are ordered by a unique column last', async () => {
  const { urls } = await list({ status: 'approved' });
  assert.match(urls[0].searchParams.get('order'), /,id$/);
});

test('a contact is attached to an event past the first page', async () => {
  const { rows } = await list({});
  assert.equal(rows.at(-1).contact_email, 'a@example.test');
});
