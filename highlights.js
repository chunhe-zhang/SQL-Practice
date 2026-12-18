export function syntaxText(el, pattern, classify) {
  const text = el.textContent;
  const out = document.createDocumentFragment();
  let cursor = 0;
  for (const m of text.matchAll(pattern)) {
    const kind = classify(m[0], m);
    if (!kind) continue;
    const span = document.createElement('span');
    span.className = 'syntax-' + kind;
    span.textContent = m[0];
    out.append(text.slice(cursor, m.index), span);
    cursor = m.index + m[0].length;
  }
  if (cursor) {
    out.append(text.slice(cursor));
    el.replaceChildren(out);
  }
}

export function highlightLesson(article) {

  const tokens = /--[^\n]*|'(?:''|[^'])*'|"(?:""|[^"])*"|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b|<>|>=|<=|!=|[=<>]|[()[\]{}=<>+*/%!:|&^-]/g;
  const keywords = new Set('SELECT FROM JOIN ON WHERE ORDER BY LIMIT OFFSET AS DISTINCT ASC DESC NULLS FIRST LAST INNER OUTER LEFT RIGHT FULL CROSS NATURAL LATERAL GROUP HAVING UNION INTERSECT EXCEPT ALL AND OR NOT IS IN BETWEEN LIKE ILIKE ESCAPE EXISTS ANY SOME CASE WHEN THEN ELSE END WITH RECURSIVE OVER PARTITION ROWS RANGE GROUPS PRECEDING FOLLOWING UNBOUNDED CURRENT ROW FILTER WITHIN WINDOW ROLLUP CUBE GROUPING SETS EXPLAIN ANALYZE INTERVAL DATE TIMESTAMP TIME ZONE AT USING MATERIALIZED VALUES FETCH NEXT ONLY <> >= <= != = < >'.split(' '));
  const calls = new Set('COUNT SUM MAX MIN AVG ROUND COALESCE NULLIF ROW_NUMBER RANK DENSE_RANK LAG LEAD FIRST_VALUE LAST_VALUE NTH_VALUE NTILE PERCENT_RANK CUME_DIST PERCENTILE_CONT PERCENTILE_DISC CAST TO_CHAR EXTRACT DATE_TRUNC GENERATE_SERIES LOWER UPPER TRIM LENGTH SUBSTRING CONCAT REPLACE ABS FLOOR CEIL GREATEST LEAST STRING_AGG ARRAY_AGG GROUPING'.split(' '));
  const controls = new Set('CASE WHEN THEN ELSE END OVER PARTITION FILTER WITHIN RECURSIVE UNION INTERSECT EXCEPT'.split(' '));
  const types = new Set('DATE TIMESTAMP TIME YEAR QUARTER MONTH WEEK DAY HOUR MINUTE SECOND NUMERIC INTEGER TEXT DECIMAL BOOLEAN BIGINT INT FLOAT VARCHAR'.split(' '));
  function classify(word, match) {
    if (word.startsWith('--')) return 'comment';
    if (/^['"]/.test(word)) return 'string';
    if (/^\d/.test(word)) return 'number';
    if (word === '(' || word === ')') return 'paren';
    if (word === '[' || word === ']') return 'square';
    if (word === '{' || word === '}') return 'brace';
    if (/^[^\w]/.test(word)) return 'operator';
    const token = word.toUpperCase();
    if (['TRUE', 'FALSE', 'NULL'].includes(token)) return 'value';
    if (controls.has(token)) return 'control';
    if (types.has(token)) return 'type';
    if (calls.has(token)) return 'call';
    if (keywords.has(token)) return 'key';
    if (match) {
      const prefix = match.input.slice(0, match.index);
      if (/\b(?:FROM|JOIN|WITH|INTO)\s+$/i.test(prefix) && !/\bEXTRACT\([^)]*$/i.test(prefix)) return 'relation';
      if (/\bAS\s+$/i.test(prefix)) return 'alias';
    }
    if (match) return match.input[match.index + word.length] === '(' ? 'call' : 'name';
  }
  for (const cell of article.querySelectorAll('table:not(.reference) td')) {
    highlightValue(cell);
    if (!cell.dataset.kind && /^[\d\s().+*/=×÷−-]+$/.test(cell.textContent) && /\d/.test(cell.textContent)) {
      syntaxText(cell, /[\d.]+|[()+*/=×÷−-]/g, part => /^\d/.test(part) ? 'number' : 'operator');
    }
  }
  for (const el of article.querySelectorAll('pre code, .reference td:first-child')) {
    syntaxText(el, tokens, classify);
  }
  for (const el of article.querySelectorAll('p, .reference td:last-child')) {
    syntaxText(el, /\b[A-Z][A-Z_0-9]+\b/g, word => classify(word));
  }
}

// Color whole data values only. Keep explanatory prose and raw text intact.
export function highlightValue(cell) {
  const value = cell.textContent.trim();
  if (/^(?:null|none|true|false)$/i.test(value)) cell.dataset.kind = 'value';
  else if (/^[+-]?\d+(?:\.\d+)?%?$/.test(value)) cell.dataset.kind = 'number';
  else if (/^(?:\d{4}-\d\d-\d\d(?:[T ].*)?|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4})$/.test(value)) cell.dataset.kind = 'date';
  else if (/^(?:[A-Z][a-z]{2} \d{1,2}, )?\d\d?:\d\d(?:[:. +Z-].*)?$/.test(value)) cell.dataset.kind = 'time';
  else if (/^(?:INTEGER|INT|TEXT|BIGINT|NUMERIC|DATE|TIMESTAMP|BOOLEAN|VARCHAR|DECIMAL)(?:\([\d, ]+\))?$/.test(value)) cell.dataset.kind = 'type';
}
