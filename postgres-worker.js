import { PGlite, types } from 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.3.14/dist/index.js';

const numericTypes = new Set([
  types.INT2, types.INT4, types.INT8, types.FLOAT4, types.FLOAT8, types.NUMERIC
]);
const queryOptions = { rowMode: 'array', parsers: { [types.DATE]: value => value } };

async function runQuery(data, query, first) {
  const db = await PGlite.create();
  try {
    if (first) self.postMessage({ ready: true });
    await db.exec(`CREATE TABLE orders (
      order_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL,
      order_date DATE NOT NULL, status TEXT NOT NULL
    )`);
    for (const row of data) {
      await db.query('INSERT INTO orders VALUES ($1, $2, $3, $4)', row);
    }
    const { fields, rows } = await db.transaction(async tx => {
      await tx.exec("SET TRANSACTION READ ONLY; SET LOCAL statement_timeout = '4s'");
      return tx.query(query, [], queryOptions);
    });
    if (!fields.length) throw new Error('Enter a query that returns results.');
    return {
      columns: fields.map(field => field.name),
      numericColumns: fields.map(field => numericTypes.has(Number(field.dataTypeID))),
      values: rows.slice(0, 100),
      truncated: rows.length > 100
    };
  } finally {
    await db.close();
  }
}

self.onmessage = async ({ data: { query, datasets } }) => {
  try {
    const results = [];
    for (const [index, data] of datasets.entries()) {
      results.push(await runQuery(data, query, index === 0));
    }
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: error.message || 'PostgreSQL could not complete the query.' });
  }
};
