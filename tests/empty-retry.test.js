const { test } = require('node:test');
const assert = require('node:assert/strict');

const { retryWhileEmpty } = require('../scripts/lib');

// Runs retryWhileEmpty over a list of results, one per attempt.
function run(results, attempts = 3) {
  const calls = { n: 0 };
  const extract = async () => {
    const r = results[calls.n++];
    if (r instanceof Error) throw r;
    return r;
  };
  return { calls, done: retryWhileEmpty(extract, attempts, 0) };
}

const EMPTY = { events: [], warning: 'Listing parsed no events' };
const FULL  = { events: [{ title: 'Kids Pop Concert' }], warning: null };

// whatsontonight.ie on 2026-12-14 and 2026-12-17: HTTP 200, no listings, and a
// normal page again by the next good run.
test('a source that is empty once and then lists events is read', async () => {
  const { calls, done } = run([EMPTY, FULL]);
  assert.equal(await done, FULL);
  assert.equal(calls.n, 2);
});

test('a source with events is fetched once', async () => {
  const { calls, done } = run([FULL]);
  assert.equal(await done, FULL);
  assert.equal(calls.n, 1);
});

test('a source that stays empty keeps its warning, so the run still goes red', async () => {
  const { calls, done } = run([EMPTY, EMPTY, EMPTY]);
  assert.equal((await done).warning, 'Listing parsed no events');
  assert.equal(calls.n, 3);
});

// Only past or out-of-town events: the parser worked, so there is no warning.
test('no upcoming events without a warning is not retried', async () => {
  const { calls, done } = run([{ events: [], warning: null, offTown: 4 }]);
  await done;
  assert.equal(calls.n, 1);
});

// fetchWithRetry has already retried by the time an error gets here.
test('an error is passed on, not retried again', async () => {
  const { calls, done } = run([new Error('fetch failed'), FULL]);
  await assert.rejects(done, /fetch failed/);
  assert.equal(calls.n, 1);
});
