// Reads every row of a Supabase query, past the 1000 it returns per request.
// `getPage(offset)` resolves to the rows from that offset on. Its query needs an
// `order` ending in a unique column, or rows can repeat or go missing between
// pages. Reads until a page is empty: the cap is a server setting, so a short
// page does not prove it was the last.
async function readAll(getPage) {
  const rows = [];
  for (;;) {
    const page = await getPage(rows.length);
    if (page.length === 0) return rows;
    rows.push(...page);
  }
}

module.exports = { readAll };
