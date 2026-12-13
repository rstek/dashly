# Dashly

Dashly turns a JSON file into a searchable, self-hosted link dashboard. Run it as a static site or enable shared editing with SQLite.

[GitHub releases](https://github.com/rstek/dashly/releases) · [Docker Hub](https://hub.docker.com/r/rstek/dashly) · [Storage modes](#storage-and-write-access)

![Dashly walkthrough showing search, appearance, save modes and drift review](docs/media/dashly.gif)

## Features

- Environment + group filters
- Full-text search (`Ctrl+K` / `Cmd+K`)
- Saved views, searchable tags and labels defined in JSON
- Runtime `custom.css` override (no rebuild)
- Live JSON editor with preview, bookmark import and download
- Multiple dashboards, themes, layouts, command palette and optional health checks
- Static Docker deployment or optional SQLite with seed drift detection

[Feature inventory and UX review](FEATURES.md)

### Screenshots

[Desktop dashboard](screenshot.png) · [Mobile](docs/media/mobile.png) · [Dark list](docs/media/dark.png) · [Appearance editor](docs/media/appearance.png)

![Editing appearance alongside a live preview](docs/media/appearance.png)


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

## Storage and write access

The static image reads `config.json` directly. No token, database or extra service is required. Everyone can preview and download drafts. To share changes from the browser, use the Compose setup below.

| `DASHLY_MODE` | Active source | Who can save in Dashly? |
| --- | --- | --- |
| `readonly` (default) | Mounted JSON | Nobody. SQLite stays closed. |
| `open` | SQLite | Anyone who can reach the site. No token required. |
| `protected` | SQLite | Editors with the shared write token. |

**Use open mode only on a trusted network.** All three modes allow readers to see the entire configuration. A token only protects writes. Use HTTPS and access controls before allowing remote access.

### Quick start with Compose

Download and extract [the setup ZIP](https://github.com/rstek/dashly/releases/download/0.1.3/dashly-0.1.3.zip), or use a checkout. Run these commands in the directory containing `compose.sqlite.yaml`.

```bash
test -f config.json || cp examples/workspace.json config.json
docker compose -f compose.sqlite.yaml pull
docker compose -f compose.sqlite.yaml up -d --no-build
```

Open [localhost:8090](http://localhost:8090). The default is read-only. To enable shared saves without a token, set the following in a local `.env` file next to the Compose file.

```dotenv
DASHLY_MODE=open
```

For protected saves, set `DASHLY_MODE=protected` and supply `DASHLY_TOKEN` through your environment or a secret manager. Generate a random value with `openssl rand -hex 32`. The token must contain at least 24 characters. Keep it out of JSON, source control and screenshots. Setting a token alone does not enable writes.

After changing modes, rerun `docker compose -f compose.sqlite.yaml up -d --no-build` and refresh the browser. Switching to read-only uses the mounted file and preserves the SQLite volume. Returning to a writable mode resumes the saved workspace. Changing the mode on the static web container alone has no effect.

### Save and reconcile

Choose **View config → Edit config → Save to SQLite**. Review the differences and choose **Confirm save**. Only protected mode requests a write token. Both writable modes check the revision and the seed before saving.

[Open save](docs/media/open.png) · [Protected save](docs/media/save.png) · [Seed comparison](docs/media/compare.png)

The storage container runs as UID 1000 and needs read access to the seed. Use hex group colors for server validation. The seed and each write are limited to 2 MiB.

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

## Releases

A stable Git tag in the form `X.Y.Z` triggers the publishing workflow. First update the package version, lockfile and both pinned image tags in `compose.sqlite.yaml`. Add release notes under `docs/releases/X.Y.Z.md`. The workflow runs tests, pushes the web and storage images to Docker Hub, then publishes a GitHub Release with a setup ZIP, screenshots and GIF. Use matching versioned tags for reproducible deployments.

## Acknowledgments

Developed with assistance from Claude AI.
