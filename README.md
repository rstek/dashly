# Dashly

Lightweight, JSON-configurable link organizer with environment and group filtering. Built for non-production use.

Note: I did not google the name "Dashly", so I did not realise that there are other services with the same name.

## Features

- Environment + group filters
- Full-text search (`Ctrl+K` / `Cmd+K`)
- Saved views, searchable tags and labels defined in JSON
- Runtime `custom.css` override (no rebuild)
- Docker-ready

![Dashly](./screenshot.png)


## Configuration

Configuration is loaded from `config.json` at runtime (no rebuild needed).

Start with [engineering](examples/engineering.json), [education](examples/education.json) or [personal bookmarks](examples/personal.json). Copy one to `config.json` in the project root for development, or mount it with Docker. All three use the same build. A missing file shows the engineering demo. Invalid files show an error and a retry button above the demo.

### View the active configuration

Choose **View config** in the header to inspect the full JSON used on this page load. **Copy JSON** copies a formatted version, including entries hidden by filters. If clipboard access is blocked, use your device’s Copy command on the selected text. Press Escape to return to the same search and filters.

The dialog is read-only. It shows **Built-in demo** when the file is missing or invalid. To change the dashboard, edit the mounted `config.json` and refresh. Anyone who can open the dashboard can read its configuration. Keep credentials and private tokens out of it.

### Example

```json
{
  "dashboard": {
    "title": "Dashboard Title",
    "subtitle": "Subtitle text",
    "badge": "Badge",
    "footer": "Footer text",
    "groupLabel": "Group"
  },
  "environments": [
    { "id": "prod", "name": "Production" }
  ],
  "groups": [
    {
      "id": "group1",
      "name": "Group Name",
      "domain": "group.example.com",
      "color": "#3498db",
      "icon": "📊",
      "environment": "prod"
    }
  ],
  "services": [
    {
      "name": "Service Name",
      "url": "https://service.example.com",
      "description": "Service description",
      "icon": "🚦",
      "group": "group1",
      "environment": "prod",
      "tags": ["on-call"]
    }
  ],
  "views": [
    { "name": "On call", "environment": "prod", "query": "on-call" }
  ]
}
```

### How configuration works

- Only `title` is required inside `dashboard`. Use `serviceLabel` (plural), `groupLabel` and `environmentLabel` to change the vocabulary. The environment label names the filter for assistive technology.
- Provide at least one environment with an ID and name. Include both `groups` and `services` arrays, even when empty. The ID `all` is reserved for filters.
- Groups require `id`, `name` and `environment`. A single definition can be shared across environments. Repeat an ID in different environments to vary names, domains, colors or icons. With multiple variants, each service needs a matching variant. The combined filter uses the first variant's label.
- Services require `name`, `environment`, `group` and `url`. Use HTTP(S) or relative links. Other schemes and duplicate IDs within an environment now trigger a configuration error. Missing service icons use initials. Keep secrets out of the public JSON file.
- Optional `views` specify a name and any combination of `environment`, `group` and `query`. Selecting a view replaces the current filters. Each query word must occur somewhere in the name, description, URL, group, domain, environment or tags. Press Escape to clear the query and again to reset filters.
- Environment counts show catalog totals. Group counts respond to search and environment selection.

## Custom CSS

Mount a `custom.css` file to override styles at runtime (no rebuild). Loaded
after the app mounts, so it wins the cascade over the built-in Svelte styles.
If the file is absent it 404s harmlessly.

```css
/* custom.css */
body {
  background: #0b1021;
}
```

Mount it alongside `config.json` — see Docker examples below.

## Docker

### Pull from Docker Hub

```bash
docker pull rstek/dashly:latest
```

View available versions on [Docker Hub](https://hub.docker.com/r/rstek/dashly).

### Run

```bash
docker run -p 8080:80 \
  -v /path/to/config.json:/usr/share/caddy/html/config.json:ro \
  -v /path/to/custom.css:/usr/share/caddy/html/custom.css:ro \
  rstek/dashly:latest
```

### Docker Compose

```yaml
services:
  dashly:
    image: rstek/dashly:latest
    ports:
      - "8080:80"
    volumes:
      - ./config.json:/usr/share/caddy/html/config.json:ro
      - ./custom.css:/usr/share/caddy/html/custom.css:ro
```

## Development

```bash
bun install
bun run dev       # Dev server
bun run build     # Build
```

Config changes are picked up on page refresh (no cache headers on config.json).

### Verification

Run the catalog tests, lint and build with Node 22.12+ and npm. The optional browser check uses a local Chromium executable and intercepts requests to serve the built files and each example. Browser tooling stays outside the app dependencies.

```bash
npm ci
npm test
npm run lint
npm run build
npm install --prefix checks --no-save --ignore-scripts playwright@1.58.2 axe-core@4.11.1
CHROMIUM=/usr/bin/chromium node checks/browser.mjs
```

Each example earns one point per passing check. A full score covers this regression suite only.

| Area | Checks | Points |
| --- | --- | --- |
| Configuration | Configured title and card count, runtime CSS override | 2 |
| Discovery | Environment, group, saved view, multiword tag search | 4 |
| Recovery | Keyboard search and reset, manual copy when clipboard is unavailable | 2 |
| Display | No horizontal overflow and no automated axe violations at 320, 390, 820 and 1366 pixels | 2 |

## Acknowledgments

Developed with assistance from Claude AI.
