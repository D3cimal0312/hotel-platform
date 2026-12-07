// Builds the "col = $n" pairs of an UPDATE from an object of changes.
// columnMap is a fixed whitelist of allowed fields -=> column names, so client input
// can never choose a column name. Values always go through parameters
export function buildUpdate(changes, columnMap) {
  const sets = [];
  const params = [];
  for (const [key, value] of Object.entries(changes)) {
    const column = columnMap[key];
    if (!column || value === undefined) continue;
    params.push(value);
    sets.push(`${column} = $${params.length}`);
  }
  return { sets: sets.join(', '), params };
}