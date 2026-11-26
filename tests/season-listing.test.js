// Season pages that wrap showings already listed — isSeasonListing in scripts/lib.js
// Run with: node --test
//
// Found 2026-11-26: moattheatre.com had one page per panto performance (scraped
// 6 Sep), then on 12 Nov added a page for the whole run, "Jack & The Beanstalk -
// Friday 27th November 2026 - Saturday 12th December 2026", 2pm–11pm. The scraper
// stored it as a 27 Nov – 12 Dec event. isSameEvent missed it (different title,
// different start time), and the card then showed on every day of the run,
// including the days with no performance.

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const { isSeasonListing } = require('../scripts/lib.js');

const MOAT = 'https://www.moattheatre.com/shows/';

const season = {
  title: 'Jack & The Beanstalk - Friday 27th November 2026 - Saturday 12th December 2026',
  date: '2026-11-27', end_date: '2026-12-12', time: '14:00',
  url: MOAT + 'jack-the-beanstalk-show-1-9s7kx',
};

const showing = (date, title) => ({
  title, date, end_date: null, url: MOAT + 'jack-the-beanstalk-' + date,
});

describe('isSeasonListing', () => {
  test('a run page whose showings are already listed on the same site', () => {
    const rows = [
      showing('2026-11-27', 'Jack & The Beanstalk - Fri 27th Nov 2026 8pm'),
      showing('2026-11-28', 'Jack & The Beanstalk - Sat 28th Nov 2026 2pm'),
    ];
    assert.ok(isSeasonListing(season, rows));
  });

  // Panto Club's Cinderella: one row 22–23 Jan 7pm, one 23 Jan 2pm matinee.
  // Nothing else lists 22 Jan, so skipping the long row would lose opening night.
  test('showings that leave the first day uncovered do not count', () => {
    assert.equal(isSeasonListing(season, [showing('2026-12-05', 'Jack & The Beanstalk - Sat 5th Dec 2026 2pm')]), false);
  });

  test('a single-day event is never a season listing', () => {
    const one = { ...season, end_date: null };
    assert.equal(isSeasonListing(one, [showing('2026-11-27', 'Jack & The Beanstalk - Fri 27th Nov 2026 8pm')]), false);
  });

  test('showings outside the run do not count', () => {
    assert.equal(isSeasonListing(season, [showing('2026-12-13', 'Jack & The Beanstalk - Sun 13th Dec 2026 2pm')]), false);
  });

  test('another show at the same venue does not count', () => {
    assert.equal(isSeasonListing(season, [showing('2026-11-28', 'Aladdin - Sat 28th Nov 2026 2pm')]), false);
  });

  test('the same show on another site does not count', () => {
    const elsewhere = { ...showing('2026-11-28', 'Jack & The Beanstalk - Sat 28th Nov 2026 2pm'), url: 'https://whatsontonight.ie/x' };
    assert.equal(isSeasonListing(season, [elsewhere]), false);
  });

  test('another multi-day row is not a showing', () => {
    const other = { ...season, url: MOAT + 'other', date: '2026-11-28' };
    assert.equal(isSeasonListing(season, [other]), false);
  });

  test('a run page is not its own showing', () => {
    assert.equal(isSeasonListing(season, [season]), false);
  });

  test('a festival whose one-off events share a word only does not count', () => {
    const fest = { title: 'Naas Food Festival 2026', date: '2026-09-01', end_date: '2026-09-07', url: 'https://naasfood.ie/' };
    assert.equal(isSeasonListing(fest, [{ title: 'Naas Food Festival Cookery Demo', date: '2026-09-02', end_date: null, url: 'https://naasfood.ie/demo' }]), false);
  });
});
