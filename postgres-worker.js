import { PGlite, types } from 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.3.14/dist/index.js';

const numericTypes = new Set([
  types.INT2, types.INT4, types.INT8, types.FLOAT4, types.FLOAT8, types.NUMERIC
]);
const queryOptions = {
  rowMode: 'array',
  parsers: { [types.DATE]: value => value, [types.TIMESTAMP]: value => value }
};

function identifier(name) {
  return `"${name.replaceAll('"', '""')}"`;
}

export async function runQuery(tables, dataset, query, onReady = () => {}, diagram) {
  const db = await PGlite.create();
  try {
    onReady();
    for (const { name, columns, [dataset]: rows } of tables) {
      const table = identifier(name);
      const definitions = columns.map(([column, type]) => `${identifier(column)} ${type}`);
      const keys = diagram?.keys?.[name];
      if (keys?.length) definitions.push('PRIMARY KEY (' + keys.map(identifier).join(', ') + ')');
      await db.exec(`CREATE TABLE ${table} (${definitions.join(', ')})`);
      const slots = columns.map((_, index) => `$${index + 1}`).join(', ');
      for (const row of rows) {
        await db.query(`INSERT INTO ${table} VALUES (${slots})`, row);
      }
    }
    // Load all rows before linking tables, including self-references.
    for (const edge of diagram?.relationships ?? []) {
      if (edge.kind !== 'fk') continue;
      await db.exec(`ALTER TABLE ${identifier(edge.from)} ADD FOREIGN KEY (${identifier(edge.field)})
                     REFERENCES ${identifier(edge.to)} (${identifier(edge.target)})`);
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

self.onmessage = async ({ data: { query, tables, checking, diagram } }) => {
  try {
    const results = [await runQuery(tables, 'sample', query, () => self.postMessage({ ready: true }), diagram)];
    if (checking) results.push(await runQuery(tables, 'test', query, undefined, diagram));
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: error.message || 'PostgreSQL could not complete the query.' });
  }
};
