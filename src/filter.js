export function filterCatalog({ groups, services }, environment, group, query) {
  const tokens = query.toLowerCase().trim().split(/\s+/);
  const environmentCounts = new Map();
  const counts = new Map();
  const buckets = new Map();
  const choices = new Map();
  let total = 0;
  let visible = 0;
  for (const service of services) {
    const id = service.environment.id;
    environmentCounts.set(id, (environmentCounts.get(id) || 0) + 1);
    if (!tokens.every((token) => service.index.includes(token))) continue;
    if (environment !== 'all' && service.environment.id !== environment) continue;
    total++;
    const key = service.group.id;
    counts.set(key, (counts.get(key) || 0) + 1);
    if (group !== 'all' && key !== group) continue;
    visible++;
    if (!buckets.has(service.group)) buckets.set(service.group, []);
    buckets.get(service.group).push(service);
  }
  const sections = [];
  for (const item of groups) {
    if (!choices.has(item.id) || item.environment === environment) choices.set(item.id, item);
    if (buckets.has(item)) sections.push({ ...item, services: buckets.get(item) });
  }
  return { environmentCounts, total, visible, counts, choices: [...choices.values()], sections };
}
