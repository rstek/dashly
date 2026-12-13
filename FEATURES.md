# Dashly feature inventory and UX review

Review scope is the 0.1.3 branch, starting at 8294829. This is a task walkthrough and automated browser review, without participant testing. The original ten checks in the README measure regressions. They do not measure usability.

| Area | Features | What to verify |
| --- | --- | --- |
| Dashboards | Single file, multi-dashboard selector, shared and local variables, custom vocabulary and branding | Switch between the two dashboards in examples/workspace.json. Check that the host placeholder resolves on the Dashly card. |
| Presentation | Light, dark, system preference, accent, grid, columns, list and density | Change the draft appearance and verify both the JSON and the preview. Narrow the window and inspect a long URL. |
| Navigation | Saved views, environment and group filters, live counts, combined search, tags, Escape and clear | Select Essentials, narrow the results, search for a missing term and recover. |
| Commands | Search actions, views, dashboards and destinations, arrow keys and Enter | Verify that a service result shows the right URL before opening it. |
| Links | New tabs, copy URL, clipboard fallback, status checks | Inspect the target, block clipboard permission, and compare healthy, HTTP error and unavailable endpoints. |
| Configuration | Runtime JSON, custom.css, demo, validation failure and retry, read-only viewer, copy | Compare the loaded document with the displayed source, including hidden services. |
| Editor | Live JSON validation, last valid preview, formatting, reset, undo replacement, download | Introduce an error. Verify that invalid data cannot be saved or exported. |
| Imports | Dashly JSON and HTML bookmarks | Import a file, check the result, undo, then download. HTTP(S) bookmarks are flattened. |
| Persistence | Optional SQLite, first seed, open and protected saves, revision checks, seed comparison and explicit resolution | Compare changed values, choose a draft, verify that only protected mode requests a write token and test a stale save. |
| Recovery | Invalid seed, unavailable database, JSON fallback and retry | Stop the storage service. Verify that the fallback is identified and there is no database write action. |
| Delivery | Static Docker, optional Compose service, mounted JSON and CSS | See README for the two deployment paths. Both use the same frontend. |

## Findings

| Task | Friction observed | What changed | Remaining limitation |
| --- | --- | --- | --- |
| Open a destination | The old palette hid URLs. The mobile header repeated the dashboard title and wrapped over four rows at 390 px. | Grouped commands show the destination. A single title doubles as the switcher. Search matches reveal tags. | On small screens the command and config buttons rely on icons. Link search is scoped to the current dashboard. |
| Change presentation | Theme, density and layout required JSON knowledge. Mobile preview was below the editor. | Appearance controls edit the underlying JSON. Mobile has a dedicated preview and return action. | Editing service definitions still requires JSON. Custom colors and styles need visual checks. |
| Recover a draft | Imports and reset replaced unsaved changes without a way back. | Replacement undo, import results and validation feedback make recovery easier. | Only one replacement can be undone. Drafts are not persisted across reloads. |
| Publish safely | A user had to compare two full documents and confirm a generic prompt. | Source comparisons, a second comparison before saving, a protected-mode token prompt, and stale-write guidance separate review from publication. | Arrays compare by index. There is no three-way merge, revision history or per-user authorization. |
| Interpret availability | Unknown and HTTP errors looked alike. | Status labels distinguish failure from missing evidence. A refresh control reruns visible checks. | A browser HEAD check cannot prove the service works. CORS and endpoint support affect results. |

## Evidence and bounds

Run the verification commands in the README. Browser checks use Chromium at desktop and mobile viewport sizes. The SQLite tests use temporary databases. Clipboard restrictions, failing checks and stale writes are deliberate fixtures. Results do not establish usability on physical phones, screen readers or other browsers. A useful next test would ask a first-time user to resolve a seed conflict without losing local edits, then verify the saved result.
