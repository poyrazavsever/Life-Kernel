interface Route { folder?: string; type?: string; fields?: string[] }

/** The routes each layout needs in a personal vault's config. */
const NEW_ROUTES: Record<number, string[]> = { 4: ["companion", "course", "book", "idea", "finance"], 5: ["mentorship", "lesson"] };
const NEW_FIELDS: Record<string, string[]> = { method: ["purposes"], goal: ["area"], project: ["area"] };

/**
 * Add the routes and writable fields that the layouts after `from` introduced, taken from the example config. Nothing else changes:
 * a type the vault already routes under another name is left alone, and so are fields the owner had left out before.
 */
export function addLayoutRoutes(vault: { routes?: Record<string, unknown> }, example: Record<string, unknown>, from = 3): { routes: string[]; fields: string[] } {
  const routes = (vault.routes ??= {}) as Record<string, Route>;
  const added = { routes: [] as string[], fields: [] as string[] };
  for (const name of Object.entries(NEW_ROUTES).flatMap(([layout, names]) => Number(layout) > from ? names : [])) {
    const wanted = example[name] as Route;
    if (routes[name] || Object.values(routes).some((route) => route.type === wanted.type)) continue;
    routes[name] = structuredClone(wanted);
    added.routes.push(name);
  }
  for (const [name, fields] of from < 4 ? Object.entries(NEW_FIELDS) : []) {
    const route = routes[name];
    if (!route || route.type !== name) continue;
    for (const field of fields.filter((candidate) => !route.fields?.includes(candidate))) {
      route.fields = [...route.fields ?? [], field];
      added.fields.push(`${name}.${field}`);
    }
  }
  return added;
}
