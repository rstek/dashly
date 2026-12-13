# Dashly

Lightweight, JSON-configurable link organizer with environment and group filtering. Built for non-production use.

Note: I did not google the name "Dashly", so I did not realise that there are other services with the same name.

## Features

- Environment + group filters
- Full-text search (`Ctrl+K` / `Cmd+K`)
- Saved views, searchable tags and labels defined in JSON
- Runtime `custom.css` override (no rebuild)
- Live JSON editor with preview, bookmark import and download
- Multiple dashboards, themes, layouts, command palette and optional health checks
- Static Docker deployment or optional SQLite with seed drift detection

[Feature inventory and UX review](FEATURES.md)

![Dashly](./screenshot.png)


## Configuration

Configuration is loaded from `config.json` at runtime (no rebuild needed).

Start with [engineering](examples/engineering.json), [education](examples/education.json) or [personal bookmarks](examples/personal.json). Copy one to `config.json` in the project root for development, or mount it with Docker. All three use the same build. A missing file shows the engineering demo. Invalid files show an error and a retry button above the demo.

### View the active configuration

Choose **View config** in the header to inspect the full JSON used on this page load. **Copy JSON** copies a formatted version, including entries hidden by filters. If clipboard access is blocked, use your device’s Copy command on the selected text. Press Escape to return to the same search and filters.

### Edit, import and export

From **View config**, choose **Edit config**. Changes appear in the live preview. If a draft becomes invalid, the preview keeps the last valid state and download and save are disabled. **Reset** restores the configuration loaded when the editor opened. **Undo replacement** restores the previous draft after a reset, import, seed load or format. It keeps one step.

**Appearance** edits presentation settings in the selected dashboard’s JSON. Use **JSON** to inspect the result or change links and groups. On a phone, choose **Preview** to check the full layout, then **Edit** to return.

**Import** replaces the draft with Dashly JSON or an HTML bookmark export. HTML folders are flattened into one collection and only HTTP(S) links are imported. **Download JSON** exports the entire workspace. With static hosting, replace the mounted file and refresh to apply the download. Anyone with dashboard access can read the configuration. Keep credentials and private tokens out of it.

### Multiple dashboards and presentation

[workspace.json](examples/workspace.json) runs two dashboards from one file. Use the existing single dashboard format or put complete configurations inside a top-level `dashboards` array. Choose the dashboard title or **Commands** (Ctrl/Cmd + Shift + K) to switch. Type to filter, use the arrow keys to navigate, and press Enter to open a service or apply a view. Ctrl/Cmd + K still focuses inline search.

| Optional dashboard field | Values | Default |
| --- | --- | --- |
| `theme` | `light`, `dark`, `system` | `light` |
| `accent` | Six-digit hex color, e.g. `#245ad1` | Theme color |
| `density` | `comfortable`, `compact` | `comfortable` |
| `layout` | `grid`, `list`, `columns` | `grid` |
| `columns` | 1–6, reduced to fit narrow screens | 3 |

Define `variables` as a map of string values alongside `dashboards`, alongside `services`, or inside an environment. The most specific value wins. Use `{{host}}` in service URLs, descriptions or health URLs. Substitution runs once before URL validation. The editor preserves the placeholders.

A service may opt into a browser health check with `"health": "/ready"`. The browser makes a HEAD request without credentials when the card appears or its endpoint changes. Success shows **Online**. Other responses show the HTTP status. Timeouts after five seconds, network errors and cross-origin restrictions show **Unknown**. Use trusted endpoints that support HEAD and allow your dashboard origin. Use the refresh button next to the environments to repeat visible checks. Checks are disabled in the editor preview.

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
  --bg: #0b1021;
  --text: #e5edfc;
  --surface: #172138;
  --text-muted: #b7c5df;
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

## Optional SQLite storage

The normal Docker image is still a static site. For shared edits, use the included Compose file from a checkout. It adds a Node 24 SQLite service behind Caddy. Only the web port is published, bound to localhost.

```bash
# Start with a readable seed if you do not already have one.
test -f config.json || cp examples/workspace.json config.json
export DASHLY_TOKEN="$(openssl rand -hex 32)"
docker compose -f compose.sqlite.yaml up -d --build
```

Open [localhost:8090](http://localhost:8090). Store the generated token in a secret manager and supply it when recreating the service. In **Edit config**, choose **Save to SQLite**, review the field changes, enter the write token and choose **Confirm save**. The token grants write access to every dashboard. Use HTTPS and access controls before exposing this service to other users. Reads are public. The storage container runs as UID 1000 and needs read access to the seed. Use hex group colors for server validation. The seed and each write are limited to 2 MiB.

| Event | Result |
| --- | --- |
| First read with an empty database | A valid `config.json` seeds the workspace in the `dashly-data` volume. |
| Normal save | SQLite becomes the active configuration. The mounted file stays untouched. |
| File changes | Dashly compares a SHA-256 digest on load and before writes. Formatting and object key order are ignored. Array order matters. |
| Both sources change | **Review changes** compares SQLite with the new seed by field path. Choose **Keep draft** or **Load seed into draft**. Edit further if needed. Confirming the next save accepts the new seed baseline. Array entries are compared by position. |
| Another editor saves first | The stale write is rejected. Download the draft before refreshing to compare edits. |
| Missing or invalid seed | Existing SQLite data remains readable. Writes pause until the seed is repaired. |
| Storage unavailable | Dashly falls back to the mounted JSON with a warning and no database saves. Retry after recovery. If neither source loads, the built-in demo appears. |

The browser checks for drift on refresh. If an editor replaces the bind-mounted file atomically, recreate the containers to pick up the new file with `docker compose -f compose.sqlite.yaml up -d --force-recreate`. Export a backup with **Download JSON** before replacing a workspace. To return to static mode, mount that export as `config.json` with the standard Docker command. Keep the volume until the export is verified.

## Development

```bash
bun install
bun run dev       # Dev server
bun run build     # Build
```

Config changes are picked up on page refresh (no cache headers on config.json).

### Verification

Run the catalog tests, lint and build with Node 24 and npm. The optional browser check uses a local Chromium executable and intercepts requests to serve the built files and each example. Browser tooling stays outside the app dependencies.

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
