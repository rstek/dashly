function check(condition, message) {
  if (!condition) throw new Error(message);
}

function fields(item, path, required, optional = []) {
  check(item && typeof item === 'object' && !Array.isArray(item), path + ' must be an object');
  for (const key of required) {
    check(
      typeof item[key] === 'string' && item[key].trim(),
      path + '.' + key + ' must be a non-empty string'
    );
  }
  for (const key of optional) {
    check(
      item[key] === undefined || typeof item[key] === 'string',
      path + '.' + key + ' must be a string'
    );
  }
}

function unique(map, id, path) {
  check(id !== 'all' && !map.has(id), path + '.id is reserved or duplicated: ' + id);
}

export function loadConfig(config) {
  check(config && typeof config === 'object', 'Expected a JSON object');
  fields(
    config.dashboard,
    'dashboard',
    ['title'],
    ['subtitle', 'badge', 'footer', 'groupLabel', 'serviceLabel', 'environmentLabel']
  );
  const { dashboard, environments, groups, services, views = [] } = config;
  for (const [key, list] of Object.entries({ environments, groups, services, views })) {
    check(Array.isArray(list), key + ' must be an array');
  }
  check(environments.length, 'At least one environment is required');
  const envs = new Map();
  environments.forEach((env, i) => {
    const path = 'environments[' + i + ']';
    fields(env, path, ['id', 'name']);
    unique(envs, env.id, path);
    envs.set(env.id, env);
  });

  // One group definition can be shared. An environment-specific variant takes precedence.
  const variants = new Map();
  groups.forEach((group, i) => {
    const path = 'groups[' + i + ']';
    fields(group, path, ['id', 'name', 'environment'], ['domain', 'color', 'icon']);
    check(envs.has(group.environment), path + '.environment is unknown');
    check(
      !group.color ||
        /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(group.color) ||
        (typeof CSS !== 'undefined' && CSS.supports('color', group.color)),
      path + '.color must be a CSS color'
    );
    if (!variants.has(group.id)) variants.set(group.id, new Map());
    const byEnv = variants.get(group.id);
    check(
      group.id !== 'all' && !byEnv.has(group.environment),
      path + '.id is reserved or duplicated in this environment'
    );
    byEnv.set(group.environment, group);
  });

  const links = services.map((service, i) => {
    const path = 'services[' + i + ']';
    fields(service, path, ['name', 'url', 'environment', 'group'], ['description', 'icon']);
    const environment = envs.get(service.environment);
    check(environment, path + '.environment is unknown');
    const choices = variants.get(service.group);
    const group =
      choices?.get(service.environment) ??
      (choices?.size === 1 ? choices.values().next().value : null);
    check(group, path + '.group is unknown or ambiguous for this environment');
    const { url, tags = [] } = service;
    check(
      Array.isArray(tags) && tags.every((t) => typeof t === 'string' && t.trim()),
      path + '.tags must contain non-empty strings'
    );
    const base = 'https://dashly.invalid/';
    check(
      URL.canParse(url, base) && ['http:', 'https:'].includes(new URL(url, base).protocol),
      path + '.url must use HTTP(S) or a relative path'
    );
    const index = [
      service.name,
      service.description,
      url,
      environment.id,
      environment.name,
      group.id,
      group.name,
      group.domain,
      ...tags,
    ]
      .join(' ')
      .toLowerCase();
    return { ...service, environment, group, tags, index };
  });

  views.forEach((view, i) => {
    const path = 'views[' + i + ']';
    fields(view, path, ['name'], ['environment', 'group', 'query']);
    check(
      view.environment === undefined || envs.has(view.environment),
      path + '.environment is unknown'
    );
    check(view.group === undefined || variants.has(view.group), path + '.group is unknown');
  });
  return { dashboard, environments, groups, services: links, views };
}
