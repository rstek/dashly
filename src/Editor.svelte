<script>
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import Compare from './Compare.svelte';
  import App from './App.svelte';
  import { loadWorkspace } from './config-loader.js';
  let { source, current, close, storage, review = false, fallback } = $props();
  const format = (value) => JSON.stringify(value, null, 2);
  let draft = $state('');
  let catalogs = $state.raw([]);
  let selected = $state(0);
  let issue = $state('');
  let notice = $state('');
  let fileInput;
  let needsToken = $derived(storage?.mode === 'protected');
  let token = $state('');
  let reviewed = $state(false);
  let page = $state('JSON');
  let dialog;
  let mode = $state('review');
  let backup = $state(null);
  let status = $state('');
  let fault = $state('');
  let draftInput = $state();
  let appearance = $derived(catalogs[selected]?.dashboard);
  const fields = {
    theme: ['light', 'system', 'dark'],
    layout: ['grid', 'columns', 'list'],
    density: ['comfortable', 'compact'],
  };

  function open(action) {
    mode = action;
    token = '';
    fault = '';
    dialog.showModal();
  }
  function replace(text, info, index = 0) {
    backup = { draft, selected };
    selected = index;
    update(text);
    status = info;
    if (draftInput) draftInput.scrollTop = 0;
    page = 'JSON';
  }
  function undo() {
    selected = backup.selected;
    update(backup.draft);
    backup = null;
    status = 'Previous draft restored.';
  }
  function customize(key, value) {
    const config = JSON.parse(draft);
    const target = (config.dashboards?.[selected] || config).dashboard;
    if (value === undefined) delete target[key];
    else target[key] = value;
    update(format(config));
  }
  function resolve(useSeed) {
    if (useSeed)
      replace(format(storage.seedConfig), 'Seed loaded into draft. Review before saving.');
    reviewed = true;
    dialog.close();
  }
  function goToIssue() {
    const match = issue.match(/position (\d+)/);
    let offset = match ? Number(match[1]) : draft.length;
    draftInput.focus();
    draftInput.setSelectionRange(offset, Math.min(offset + 1, draft.length));
    draftInput.scrollTop = Math.max(0, (draft.slice(0, offset).split('\n').length - 4) * 22);
  }
  let busy = $state(false);
  let saved = $state(false);
  async function save() {
    if (busy || (needsToken && !token) || issue) return;
    busy = true;
    try {
      const response = await fetch('/storage.json', {
        method: 'PUT',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          ...(needsToken ? { Authorization: 'Bearer ' + token } : {}),
          'If-Match': storage.etag,
          'X-Accept-Seed': reviewed ? 'reviewed' : 'no',
        },
        body: draft,
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        if (response.status === 412)
          throw new Error(
            'Another edit or seed change arrived. Download your draft, then reload to compare.'
          );
        if (response.status === 403)
          throw new Error('The write token was rejected. Check it and try again.');
        throw new Error(
          'Storage could not accept this save. Check the service and seed, then retry.'
        );
      }
      saved = true;
      try {
        sessionStorage.setItem('dashly-saved', String((await response.json()).revision));
      } catch {
        /* Storage can be disabled. */
      }
      location.reload();
    } catch (error) {
      fault = error.message;
    } finally {
      busy = false;
      token = '';
    }
  }
  let dirty = $derived(draft !== format(source));

  function update(text) {
    draft = text;
    status = '';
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
  onMount(() => {
    reset();
    if (review && storage?.drift === 'changed') open('review');
  });
  function leave() {
    if (!dirty || window.confirm('Discard the changes in this draft?')) close();
  }
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([draft], { type: 'application/json' }));
    link.download = 'config.json';
    link.click();
    status = 'Download requested. The active dashboard is unchanged.';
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
        replace(format(data), 'Imported ' + file.name + ' into the draft.');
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
      replace(
        format({
          dashboard: { title: 'Bookmarks' },
          environments: [{ id: 'web', name: 'Web' }],
          groups: [{ id: 'imports', name: 'Imported', environment: 'web' }],
          services,
        }),
        'Imported ' +
          services.length +
          ' bookmarks. Skipped ' +
          (template.content.querySelectorAll('a[href]').length - services.length) +
          ' unsupported links.'
      );
    } catch (error) {
      page = 'JSON';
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
    <div class="identity">
      <Icon name="code" size={23} />
      <h1>Configuration editor</h1>
      <small>{dirty ? 'Unsaved draft' : 'Original'}</small>
    </div>
    <button onclick={() => fileInput.click()}><Icon name="upload" size={16} /> Import</button>
    <input
      hidden
      type="file"
      accept=".json,.html,.htm"
      bind:this={fileInput}
      onchange={importFile}
    />
    <button
      disabled={!dirty}
      onclick={() => replace(format(source), 'Reset to the active configuration.', current)}
      >Reset</button
    >
    <button class:primary={!storage} disabled={!!issue} onclick={download}
      ><Icon name="download" size={16} /> Download JSON</button
    >
    {#if storage}
      <button
        class="primary"
        disabled={!!issue || storage.drift === 'invalid'}
        onclick={() => open(storage.drift === 'changed' && !reviewed ? 'review' : 'save')}
      >
        <Icon name="database" size={16} />{storage.drift === 'changed' && !reviewed
          ? 'Review changes'
          : 'Save to SQLite'}</button
      >
    {/if}
    <button class="exit" onclick={leave} aria-label="Close editor" title="Close editor"
      ><Icon name="close" /></button
    >
  </header>
  {#if storage?.drift === 'invalid' || fallback}
    <div class="warning" role="status">
      {fallback ? 'Storage offline. Editing the JSON fallback.' : 'The seed is missing or invalid.'} Saving
      is paused. You can still download your draft.
    </div>
  {:else if storage?.drift === 'changed'}
    <div class="warning">
      Seed changed. {reviewed
        ? 'Saving will acknowledge this seed.'
        : 'Compare the mounted file with SQLite before saving.'}
      <button onclick={() => open('review')}>Compare</button>
    </div>
  {/if}
  <main class="split">
    <section class="source" aria-label="Configuration draft" class:concealed={page === 'Preview'}>
      <div class="row">
        <div class="tabs">
          {#each ['JSON', 'Appearance', 'Preview'] as name}
            <button
              class:mobile={name === 'Preview'}
              aria-pressed={page === name}
              disabled={name === 'Appearance' && !!issue}
              onclick={() => (page = name)}>{name}</button
            >
          {/each}
        </div>
        <span class:invalid={issue} role="status">{issue ? 'Invalid draft' : '✓ Valid'}</span>
      </div>
      {#if page === 'Appearance' && appearance}
        <div class="appearance">
          <h2>{appearance.title}</h2>
          <p>Changes update the selected dashboard in config.json.</p>
          {#if catalogs.length > 1}<label
              >Dashboard<select
                value={selected}
                onchange={(event) => (selected = Number(event.currentTarget.value))}
                >{#each catalogs as c, i}<option value={i}>{c.dashboard.title}</option
                  >{/each}</select
              ></label
            >{/if}
          {#each Object.entries(fields) as [key, options]}
            <fieldset>
              <legend>{key}</legend>
              {#each options as option}<button
                  aria-pressed={(appearance[key] || options[0]) === option}
                  onclick={() => customize(key, option)}>{option}</button
                >{/each}
            </fieldset>
            {#if key === 'layout' && appearance.layout === 'columns'}
              <label
                >Maximum columns <select
                  value={appearance.columns || 3}
                  onchange={(e) => customize('columns', Number(e.currentTarget.value))}
                  >{#each [1, 2, 3, 4, 5, 6] as n}<option value={n}>{n}</option>{/each}</select
                ></label
              >
            {/if}
          {/each}
          <label
            >Accent color <input
              type="color"
              value={appearance.accent || '#245ad1'}
              onchange={(e) => customize('accent', e.currentTarget.value)}
            />{appearance.accent || 'Theme default'}</label
          >
          {#if appearance.accent}<button onclick={() => customize('accent', undefined)}
              >Use theme accent</button
            >{/if}
        </div>
      {:else}
        <div class="file">
          <label for="draft">config.json</label><button
            disabled={!!issue}
            onclick={() => replace(format(JSON.parse(draft)), 'JSON formatted.', selected)}
            >Format</button
          >
        </div>
        <textarea
          id="draft"
          bind:this={draftInput}
          spellcheck="false"
          aria-invalid={!!issue}
          value={draft}
          oninput={(e) => update(e.currentTarget.value)}
        ></textarea>
        {#if issue}<p role="alert">
            {issue}. Preview shows the last valid configuration. {#if issue.includes('position ')}<button
                onclick={goToIssue}>Go to error</button
              >{/if}
          </p>{/if}
      {/if}
      {#if notice}<p role="alert">{notice}</p>{/if}
      <p class="hint" role="status">
        {status ||
          (storage
            ? needsToken
              ? 'Protected workspace · Write token required on save.'
              : 'Open workspace · Anyone with access can save.'
            : 'Local draft · Import Dashly JSON or HTML bookmarks. Download to keep your changes.')}{#if backup}<button
            onclick={undo}>Undo replacement</button
          >{/if}
      </p>
    </section>
    <section class="preview" aria-label="Live preview" class:concealed={page !== 'Preview'}>
      <div class="row">
        <button class="mobile" onclick={() => (page = 'JSON')}>← Edit</button><strong
          >Live preview</strong
        ><span>{issue ? 'Last valid draft' : 'Health checks paused'}</span>
      </div>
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
  <dialog
    bind:this={dialog}
    aria-labelledby="modal-heading"
    oncancel={(e) => {
      if (busy) e.preventDefault();
    }}
    onclose={() => (token = '')}
  >
    {#if mode === 'review' && storage?.seedConfig}
      <h2 id="modal-heading">Review seed changes</h2>
      <p>
        The mounted file changed. Compare it with the saved workspace. Neither choice writes to
        SQLite until you save.
      </p>
      <Compare left={source} right={storage.seedConfig} from="SQLite" to="JSON seed" />
      <footer>
        <button onclick={() => dialog.close()}>Cancel</button><button onclick={() => resolve(false)}
          >Keep draft</button
        ><button class="primary" onclick={() => resolve(true)}>Load seed into draft</button>
      </footer>
    {:else if mode === 'save' && storage && draft && !issue}
      <h2 id="modal-heading">Save shared workspace</h2>
      <p>
        Everyone will see this draft on refresh. The mounted JSON file stays unchanged.{reviewed
          ? ' This also accepts the new seed baseline.'
          : ''}
      </p>
      <Compare left={source} right={JSON.parse(draft)} from="SQLite" to="Draft" />
      <form
        onsubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {#if needsToken}<label
            >Write token<input
              type="password"
              placeholder="Enter your write token"
              autocomplete="off"
              bind:value={token}
            /></label
          >
        {:else}<p>Open mode · Anyone with access can save changes.</p>{/if}
        {#if fault}<p role="alert">{fault}</p>{/if}
        <footer>
          <button type="button" disabled={busy} onclick={() => dialog.close()}>Cancel</button>
          <button type="submit" class="primary" disabled={(needsToken && !token) || busy}
            >{busy ? 'Saving…' : 'Confirm save'}</button
          >
        </footer>
      </form>
    {/if}
  </dialog>
</div>

<style>
  .studio {
    height: 100dvh;
    display: flex;
    flex-direction: column;
    background: #fff;
    color: #152239;
  }
  header,
  .identity,
  .row,
  .file,
  footer,
  .appearance label,
  .tabs {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  header,
  .row {
    padding: 12px 18px;
    border-bottom: 1px solid #d9e3ed;
  }
  h1 {
    font-size: inherit;
    margin: 0;
  }
  .identity {
    margin-right: auto;
    gap: 12px;
    font-size: 17px;
  }
  .identity :global(svg) {
    color: #245ad1;
  }
  small {
    font: 600 12px system-ui;
    background: #ecf2ff;
    color: #254fa4;
    padding: 4px 8px;
    border-radius: 6px;
  }
  button,
  select {
    border: 1px solid #ced8e7;
    background: white;
    padding: 10px 12px;
    border-radius: 8px;
    color: #213553;
    font: 600 14px system-ui;
    cursor: pointer;
  }
  button :global(svg) {
    margin-right: 3px;
  }
  button:hover {
    background: #edf3ff;
  }
  button.primary {
    background: #2258cd;
    color: white;
    border-color: #2258cd;
  }
  button.primary:hover {
    background: #1642a0;
  }
  button:disabled {
    opacity: 0.55;
    cursor: default;
  }
  .split {
    min-height: 0;
    flex: 1;
    display: grid;
    grid-template-columns: 38% 62%;
  }
  .source {
    display: flex;
    flex-direction: column;
    background: #101d31;
    color: #f1f6ff;
    min-height: 0;
    overflow: auto;
  }
  .row,
  .file {
    justify-content: space-between;
    font-size: 13px;
    font-weight: 600;
  }
  .row {
    min-height: 56px;
    box-sizing: border-box;
  }
  .source .row {
    padding: 9px 14px;
    border-color: #32465f;
  }
  .source button,
  .source select {
    color: #d2e0fa;
    background: #1e314c;
    border: 1px solid #344d6c;
    padding: 8px 10px;
    font-size: 13px;
  }
  .source button:hover {
    background: #334b71;
  }
  .source button[aria-pressed='true'] {
    color: white;
    background: #235bcb;
    border-color: #477ee8;
  }
  .source .row span {
    color: #82ebca;
  }
  .source .row .invalid,
  .source p[role='alert'] {
    color: #ffbca4;
  }
  .file {
    padding: 6px 18px;
    color: #bbcae2;
  }
  .file button,
  .hint button {
    background: none;
    border: 0;
    text-decoration: underline;
  }
  textarea {
    background: #0d192b;
    color: #e3edff;
    font:
      14px/1.6 ui-monospace,
      monospace;
    resize: none;
    flex: 1;
    min-height: 100px;
    border: 0;
    padding: 16px 18px;
    outline-offset: -3px;
  }
  p {
    margin: 0;
    color: #52617a;
    font-size: 14px;
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  .source p {
    padding: 12px 18px;
    color: #c5d5ef;
    font-size: 13px;
  }
  .source p[role='alert'] {
    background: #432c34;
  }
  .preview {
    overflow: auto;
    background: #f6f8fb;
  }
  .preview .row {
    background: white;
  }
  .preview span {
    color: #52617a;
    font-weight: 400;
  }
  .appearance {
    padding: 24px;
    flex: 1;
    overflow: auto;
  }
  .appearance p {
    padding: 0;
  }
  .appearance label,
  fieldset {
    margin: 22px 0;
    font-size: 14px;
    font-weight: 600;
  }
  fieldset {
    padding: 0;
    border: 0;
  }
  legend,
  fieldset button {
    text-transform: capitalize;
  }
  fieldset button {
    margin: 9px 6px 0 0;
  }
  input[type='color'] {
    background: transparent;
    border: none;
    height: 36px;
  }
  dialog {
    border: none;
    border-radius: 16px;
    padding: 24px;
    box-sizing: border-box;
    width: min(680px, 95vw);
    max-width: 95vw;
    color: #182538;
  }
  dialog::backdrop {
    background: #11213b99;
  }
  h2 {
    font-size: 20px;
    margin: 0 0 8px;
  }
  footer {
    justify-content: flex-end;
    margin-top: 22px;
  }
  form label {
    display: block;
    margin: 18px 0 10px;
    font-weight: 600;
  }
  form input {
    width: 100%;
    margin-top: 8px;
    box-sizing: border-box;
    border: 1px solid #c1ccde;
    border-radius: 8px;
    padding: 12px;
    font: inherit;
  }
  form p {
    color: #982315;
  }
  .warning {
    padding: 8px 18px;
    background: #fff2cd;
    color: #653d08;
    font-size: 14px;
  }
  .warning button {
    background: none;
    color: inherit;
    text-decoration: underline;
    border: 0;
    padding: 6px;
  }
  .mobile {
    display: none;
  }
  @media (max-width: 900px) {
    .split {
      display: block;
      overflow: auto;
    }
    .source,
    .preview {
      height: 100%;
    }
    .concealed {
      display: none;
    }
    .mobile {
      display: inline-block;
    }
    header {
      gap: 5px;
      padding: 10px;
    }
    .identity {
      width: 100%;
      padding-right: 34px;
      font-size: 15px;
      gap: 6px;
    }
    .identity :global(svg),
    header button :global(svg) {
      display: none;
    }
    .exit {
      position: absolute;
      top: 3px;
      right: 4px;
      border: none;
    }
    .exit :global(svg) {
      display: inline-block;
    }
    button,
    .source button {
      padding: 9px 7px;
      font-size: 12px;
    }
    .source .row {
      padding: 8px;
      gap: 4px;
    }
    .tabs {
      gap: 4px;
    }
    .preview .row {
      position: sticky;
      top: 0;
      z-index: 2;
    }
    .preview .row span {
      display: none;
    }
    .appearance {
      padding: 12px;
      flex: none;
    }
    dialog {
      padding: 16px;
    }
  }
</style>
