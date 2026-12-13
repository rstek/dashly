<script>
  import { onMount } from 'svelte';
  import App from './App.svelte';
  import { loadWorkspace } from './config-loader.js';
  let { source, current, close, storage } = $props();
  const format = (value) => JSON.stringify(value, null, 2);
  let draft = $state('');
  let catalogs = $state.raw([]);
  let selected = $state(0);
  let issue = $state('');
  let notice = $state('');
  let fileInput;
  let token = $state('');
  let reviewed = $state(false);
  let busy = $state(false);
  let saved = $state(false);
  async function save() {
    if (!window.confirm('Replace the shared SQLite configuration with this draft?')) return;
    busy = true;
    try {
      const response = await fetch('/storage.json', {
        method: 'PUT',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
          'If-Match': storage.etag,
          'X-Accept-Seed': reviewed ? 'reviewed' : 'no',
        },
        body: draft,
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error(await response.json());
      saved = true;
      location.reload();
    } catch (error) {
      notice = 'Save failed. ' + error.message;
    } finally {
      busy = false;
      token = '';
    }
  }
  let dirty = $derived(draft !== format(source));

  function update(text) {
    draft = text;
    notice = '';
    try {
      catalogs = loadWorkspace(JSON.parse(text));
      if (selected >= catalogs.length) selected = 0;
      issue = '';
    } catch (error) {
      issue = error.message;
    }
  }
  function reset() {
    selected = current;
    update(format(source));
  }
  onMount(reset);
  function leave() {
    if (!dirty || window.confirm('Discard the changes in this draft?')) close();
  }
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([draft], { type: 'application/json' }));
    link.download = 'config.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function importFile() {
    const file = fileInput.files[0];
    if (!file) return;
    fileInput.value = '';
    try {
      const text = await file.text();
      if (!/\.html?$/i.test(file.name)) {
        const data = JSON.parse(text);
        loadWorkspace(data);
        update(format(data));
        selected = 0;
        return;
      }
      const template = document.createElement('template');
      template.innerHTML = text;
      const services = [];
      for (const link of template.content.querySelectorAll('a[href]')) {
        const url = link.getAttribute('href');
        if (!URL.canParse(url) || !['https:', 'http:'].includes(new URL(url).protocol)) continue;
        services.push({
          name: link.textContent.trim() || url,
          url,
          environment: 'web',
          group: 'imports',
        });
      }
      if (!services.length) throw new Error('No HTTP(S) bookmarks found');
      update(
        format({
          dashboard: { title: 'Bookmarks' },
          environments: [{ id: 'web', name: 'Web' }],
          groups: [{ id: 'imports', name: 'Imported', environment: 'web' }],
          services,
        })
      );
      selected = 0;
    } catch (error) {
      notice = 'Import failed. ' + error.message;
    }
  }
</script>

<svelte:window
  onbeforeunload={(e) => {
    if (dirty && !saved) e.preventDefault();
  }}
/>
<div class="studio">
  <header>
    <strong>Configuration editor</strong>
    <button onclick={() => fileInput.click()}>Import</button>
    <input
      hidden
      type="file"
      accept=".json,.html,.htm"
      bind:this={fileInput}
      onchange={importFile}
    />
    <button onclick={reset}>Reset</button>
    <button class="primary" disabled={!!issue} onclick={download}>Download JSON</button>
    <button onclick={leave}>Close</button>
  </header>
  {#if storage && storage.drift !== 'invalid'}
    <div class="save" role="region" aria-label="SQLite storage">
      {#if storage.drift === 'changed'}
        <details>
          <summary>Review changed JSON seed</summary>
          <pre>{format(storage.seedConfig)}</pre>
          <button onclick={() => update(format(storage.seedConfig))}>Load seed into draft</button>
          <label
            ><input type="checkbox" bind:checked={reviewed} /> Accept this seed as the new baseline on
            save</label
          >
        </details>
      {/if}
      <input
        type="password"
        aria-label="Write token"
        placeholder="Write token"
        autocomplete="off"
        bind:value={token}
      />
      <button
        class="primary"
        disabled={!token || busy || !!issue || (storage.drift === 'changed' && !reviewed)}
        onclick={save}>Save to SQLite</button
      >
    </div>
  {/if}
  <main class="split">
    <section aria-label="JSON draft">
      <div class="row">
        <label for="draft">config.json</label><span class:invalid={issue} role="status"
          >{issue ? 'Invalid draft' : 'Valid JSON'}</span
        >
      </div>
      <textarea
        id="draft"
        spellcheck="false"
        value={draft}
        oninput={(e) => update(e.currentTarget.value)}
      ></textarea>
      {#if issue}<p role="alert">{issue}. Preview shows the last valid configuration.</p>{/if}
      {#if notice}<p role="alert">{notice}</p>{/if}
      <p>
        Changes stay in this tab{storage ? ' until saved' : ''}. Import Dashly JSON or an HTML
        bookmark export to replace this draft.
      </p>
    </section>
    <section class="preview" aria-label="Live preview">
      <div class="row"><strong>Live preview</strong><span>Health checks paused</span></div>
      {#if catalogs[selected]}
        {#key selected}
          <App
            catalog={catalogs[selected]}
            {catalogs}
            current={selected}
            switchTo={(i) => (selected = i)}
            preview
          />
        {/key}
      {/if}
    </section>
  </main>
</div>

<style>
  .save {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
    padding: 10px 18px;
    background: #edf3ff;
  }
  details {
    flex: 1;
    min-width: 220px;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  pre {
    overflow: auto;
    max-height: 23vh;
    background: white;
    padding: 10px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  input[type='password'] {
    border: 1px solid #cbd6e6;
    border-radius: 8px;
    padding: 10px;
  }
  .studio {
    height: 100dvh;
    display: flex;
    flex-direction: column;
    background: #fff;
    color: #152239;
  }
  header,
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 20px;
    flex-wrap: wrap;
    border-bottom: 1px solid #d5deeb;
  }
  header strong {
    margin-right: auto;
    font-size: 18px;
  }
  button {
    border: 1px solid #cbd6e6;
    background: white;
    padding: 10px 14px;
    border-radius: 8px;
    color: #213553;
    font: 600 14px system-ui;
    cursor: pointer;
  }
  button:hover {
    background: #edf3ff;
  }
  button.primary {
    background: #245ad1;
    color: white;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .split {
    min-height: 0;
    flex: 1;
    display: grid;
    grid-template-columns: 37% 63%;
  }
  section:not(.preview) {
    display: flex;
    flex-direction: column;
    background: #112137;
    color: #e3edff;
    min-height: 0;
  }
  .row {
    font-size: 13px;
    font-weight: 600;
    justify-content: space-between;
  }
  section:not(.preview) .row {
    border-color: #314766;
  }
  section:not(.preview) span {
    color: #82ebca;
  }
  p[role='alert'],
  .invalid {
    color: #ffb79b;
  }
  textarea {
    background: transparent;
    color: inherit;
    font:
      14px/1.6 ui-monospace,
      monospace;
    resize: none;
    flex: 1;
    border: 0;
    padding: 16px;
    outline-offset: -3px;
  }
  p {
    margin: 0;
    padding: 12px 18px;
    font-size: 13px;
    color: #b8cce6;
    overflow-wrap: anywhere;
    max-height: 120px;
    overflow: auto;
  }
  .preview {
    overflow: auto;
  }
  .preview span {
    color: #52617a;
  }
  @media (max-width: 850px) {
    .studio {
      height: auto;
    }
    .split {
      display: block;
    }
    textarea {
      min-height: 42vh;
    }
    header {
      padding: 10px;
      gap: 6px;
    }
    header strong {
      width: 100%;
    }
    button {
      padding: 8px;
    }
  }
</style>
