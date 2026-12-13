<script>
  import { filterCatalog } from './filter.js';
  let {
    catalog,
    error,
    source,
    isDemo,
    storage,
    catalogs,
    current,
    switchTo,
    edit,
    preview = false,
  } = $props();
  import Icon from './Icon.svelte';
  import Palette from './Palette.svelte';
  import Health from './Health.svelte';
  let palette = $state();
  let dialog;
  let editor;
  let json = $state('');
  let healthRun = $state(0);
  let checked = $derived(
    result.sections.some((section) => section.services.some((service) => service.health))
  );
  let words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
  function accentText(hex) {
    if (!hex) return 'white';
    const linear = hex
      .slice(1)
      .match(/../g)
      .map((pair) => {
        const c = parseInt(pair, 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722 > 0.179 ? 'black' : 'white';
  }
  let message = $state('');

  function showConfig() {
    json = JSON.stringify(source, null, 2);
    message = '';
    dialog.showModal();
    editor.scrollTop = 0;
  }

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(json);
      message = 'JSON copied';
    } catch {
      editor.focus();
      editor.select();
      message = 'JSON selected. Use your device’s Copy command.';
    }
  }
  let { dashboard, environments, views, services } = $derived(catalog);
  let label = $derived(dashboard.serviceLabel || 'Services');
  let groupLabel = $derived(dashboard.groupLabel || 'Groups');
  let envLabel = $derived(dashboard.environmentLabel || 'Environment');
  const shortcut = /mac|iphone|ipad|ipod/i.test(navigator.platform) ? '⌘K' : 'Ctrl K';
  let environment = $state('all');
  let group = $state('all');
  let query = $state('');
  let input;
  const narrow = window.matchMedia('(max-width: 800px)');
  let sidebarOpen = $state(false);
  $effect(() => {
    const resize = () => (sidebarOpen = !preview && !narrow.matches);
    resize();
    narrow.addEventListener('change', resize);
    return () => narrow.removeEventListener('change', resize);
  });
  let result = $derived(filterCatalog(catalog, environment, group, query));
  let active = $derived(environment !== 'all' || group !== 'all' || !!query);
  let copied = $state.raw(null);
  let failed = $state.raw(null);
  let timer;
  let attempt = 0;

  function apply(view = {}) {
    environment = view.environment ?? 'all';
    group = view.group ?? 'all';
    query = view.query ?? '';
    failed = null;
  }

  function selected(view) {
    return (
      environment === (view.environment ?? 'all') &&
      group === (view.group ?? 'all') &&
      query === (view.query ?? '')
    );
  }

  function shortcutKey(event) {
    if (preview || dialog.open || palette.open) return;
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      palette.showModal();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      input.focus();
      input.select();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (query) query = '';
      else apply();
    }
  }

  async function copy(service) {
    const current = ++attempt;
    clearTimeout(timer);
    failed = copied = null;
    try {
      await navigator.clipboard.writeText(new URL(service.url, document.baseURI).href);
      if (current !== attempt) return;
      copied = service;
      timer = setTimeout(() => (copied = null), 2000);
    } catch {
      if (current === attempt) failed = service;
    }
  }
</script>

<svelte:head><title>{dashboard.title}</title></svelte:head>
<svelte:window onkeydown={shortcutKey} />

<div
  class="app"
  class:compact={dashboard.density === 'compact'}
  data-theme={dashboard.theme}
  data-layout={dashboard.layout}
  style:--accent={dashboard.accent}
  style:--ink={accentText(dashboard.accent)}
  style:--columns={dashboard.columns || 3}
>
  {#if !preview}<Palette
      bind:dialog={palette}
      {services}
      {catalogs}
      {switchTo}
      {views}
      {apply}
      {showConfig}
      {edit}
    />{/if}
  <header class="app-bar">
    <div class="brand">
      <svg width="30" height="30" viewBox="0 0 30 30" fill="currentColor" aria-hidden="true">
        <rect width="13" height="18" rx="4" /><rect x="17" width="13" height="9" rx="4" />
        <rect y="22" width="13" height="8" rx="4" /><rect
          x="17"
          y="13"
          width="13"
          height="17"
          rx="4"
        />
      </svg>
      <div class="switcher">
        <h1>{dashboard.title}</h1>
        {#if catalogs.length > 1}
          <Icon name="down" />
          <select
            aria-label="Dashboard"
            value={current}
            onchange={(event) => switchTo(Number(event.currentTarget.value))}
          >
            {#each catalogs as item, i}<option value={i}>{item.dashboard.title}</option>{/each}
          </select>
        {/if}
      </div>
      {#if dashboard.badge}<span class="badge">{dashboard.badge}</span>{/if}
    </div>
    <div class="search-box">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg
      >
      <input
        type="search"
        bind:this={input}
        bind:value={query}
        aria-label="Search {label}"
        placeholder="Search {label.toLowerCase()}…"
      />
      <kbd>{shortcut}</kbd>
    </div>
    {#if !preview}
      <div class="tools">
        <button
          class="commands"
          aria-label="Commands"
          aria-haspopup="dialog"
          title="Commands (Ctrl or Cmd + Shift + K)"
          onclick={() => palette.showModal()}><Icon name="commands" /><span>Commands</span></button
        >
        <button
          class="config-open"
          aria-label="View config"
          title="View config"
          aria-haspopup="dialog"
          onclick={showConfig}><Icon name="code" /><span>View config</span></button
        >
      </div>
    {/if}
  </header>
  <dialog bind:this={dialog} aria-labelledby="config-heading" onclose={() => (json = '')}>
    <div class="config-head">
      <div>
        <h2 id="config-heading">{isDemo ? 'Built-in demo' : storage ? 'SQLite' : 'config.json'}</h2>
        <p>
          {catalogs.length}
          {catalogs.length === 1 ? 'dashboard' : 'dashboards'} · {catalogs.reduce(
            (sum, c) => sum + c.services.length,
            0
          )} links · Read only{storage?.edited ? ' · Differs from seed' : ''}
        </p>
      </div>
      <button class="close" aria-label="Close configuration" onclick={() => dialog.close()}
        ><Icon name="close" /></button
      >
    </div>
    <textarea bind:this={editor} readonly aria-label="Configuration JSON" value={json}></textarea>
    <div class="config-actions">
      <span role="status">{message}</span>
      <button class="copy" onclick={copyConfig}>Copy JSON</button>
      <button class="primary" onclick={edit}><Icon name="edit" size={16} /> Edit config</button>
    </div>
  </dialog>
  {#if error}<div class="error" role="alert">
      Couldn’t load config.json. {error} Showing the demo.
      <button onclick={() => location.reload()}>Retry</button>
    </div>{/if}
  <div class="workspace">
    <button
      class="toggle"
      aria-controls="filters"
      aria-expanded={sidebarOpen}
      aria-label="Toggle filters"
      onclick={() => (sidebarOpen = !sidebarOpen)}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        stroke="currentColor"
        fill="none"
        stroke-width="1.5"
        aria-hidden="true"
        ><rect x="1" y="2" width="16" height="14" rx="2" /><path d="M6 2v14" /></svg
      >
      <span>{sidebarOpen ? 'Hide filters' : 'Filters'}</span
      >{#if !sidebarOpen && group !== 'all'}<small
          >{result.choices.find((g) => g.id === group)?.name}</small
        >{/if}</button
    >

    <aside class="sidebar" id="filters" hidden={!sidebarOpen}>
      {#if views.length}
        <nav aria-label="Saved views">
          <h2>Saved views</h2>
          {#each views as view}
            <button aria-pressed={selected(view)} onclick={() => apply(selected(view) ? {} : view)}>
              <svg
                width="16"
                height="18"
                viewBox="0 0 16 18"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                aria-hidden="true"><path d="M3 2h10v14l-5-3-5 3Z" /></svg
              >
              {view.name}
            </button>
          {/each}
        </nav>
      {/if}
      <nav aria-label={groupLabel}>
        <h2>{groupLabel}</h2>
        <button aria-pressed={group === 'all'} onclick={() => (group = 'all')}
          ><span class="dot"></span>All {label.toLowerCase()} <small>{result.total}</small></button
        >
        {#each result.choices as item}
          <button
            aria-pressed={group === item.id}
            onclick={() => (group = group === item.id ? 'all' : item.id)}
          >
            <span class="dot" style:background-color={item.color}></span>{item.icon || ''}
            {item.name}
            <small>{result.counts.get(item.id) || 0}</small>
          </button>
        {/each}
      </nav>
    </aside>
    <svelte:element this={preview ? 'div' : 'main'} class="content">
      {#if dashboard.subtitle}<p class="subtitle">{dashboard.subtitle}</p>{/if}
      <div class="toolbar">
        <nav class="env-tabs" aria-label={envLabel}>
          {#each [{ id: 'all', name: 'All' }, ...environments] as env}
            <button
              aria-pressed={environment === env.id}
              onclick={() => (environment = environment === env.id ? 'all' : env.id)}
              >{env.name}
              <span class="env-count"
                >{env.id === 'all'
                  ? services.length
                  : result.environmentCounts.get(env.id) || 0}</span
              ></button
            >
          {/each}
        </nav>
        {#if checked && !preview}<button
            class="refresh"
            title="Recheck visible health endpoints"
            aria-label="Refresh health checks"
            onclick={() => healthRun++}><Icon name="refresh" size={16} /></button
          >{/if}
        <span class="count" role="status"
          >{result.visible} of {services.length} {label.toLowerCase()}</span
        >
        {#if active}<button class="clear" onclick={() => apply()}>Clear filters</button>{/if}
      </div>
      {#each result.sections as section}
        <section style:--group-color={section.color || 'var(--accent)'}>
          <h2>
            <span class="dot"></span>{section.icon || ''}
            {section.name} <small>{section.services.length}</small>
            {#if section.domain}<span class="domain">{section.domain}</span>{/if}
          </h2>
          <div class="services-grid">
            {#each section.services as service}
              {@const matches = words.length
                ? service.tags.filter((tag) => words.some((w) => tag.toLowerCase().includes(w)))
                : []}
              <article class="service-card">
                <a class="card-link" href={service.url} target="_blank" rel="noopener noreferrer">
                  <span class="card-icon" aria-hidden="true"
                    >{service.icon ||
                      service.name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => Array.from(w)[0])
                        .join('')
                        .toUpperCase()}</span
                  >
                  <span class="card-title"
                    >{service.name}{#if service.health && !preview}{#key healthRun}<Health
                          url={service.health}
                        />{/key}{/if}</span
                  >

                  {#if service.description || matches.length}<span class="card-desc"
                      >{service.description || ''}{#each matches as tag}<small class="tag"
                          >#{tag}</small
                        >{/each}</span
                    >{/if}
                  <span class="card-meta"
                    ><span>{service.environment.name}</span><span
                      class="card-url"
                      title={service.url}>{service.url.replace(/^https?:\/\//, '')}</span
                    ></span
                  >
                </a>
                <button
                  class="card-copy"
                  title={copied === service ? 'Copied' : 'Copy URL'}
                  aria-label="Copy URL for {service.name} ({service.environment.name})"
                  onclick={() => copy(service)}
                >
                  {#if copied === service}<span class="copied">Copied</span>{:else}<svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      stroke="currentColor"
                      stroke-width="1.4"
                      fill="none"
                      aria-hidden="true"
                      ><rect x="5" y="5" width="10" height="10" rx="2" /><path
                        d="M3 11H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1"
                      /></svg
                    >{/if}
                </button>
                {#if failed === service}<label role="alert"
                    >Copy manually<input
                      readonly
                      value={new URL(service.url, document.baseURI).href}
                      onfocus={(e) => e.target.select()}
                    /></label
                  >{/if}
              </article>
            {/each}
          </div>
        </section>
      {:else}
        <div class="empty-state">
          {#if services.length}
            <Icon name="search" size={26} />
            <h2>No matches{query ? ' for “' + query + '”' : ''}</h2>
            <p>Try a shorter search or broaden your filters.</p>
            {#if query}<button
                onclick={() => {
                  query = '';
                  input.focus();
                }}>Clear search</button
              >{/if}
            <button class="clear" onclick={() => apply()}>Clear all filters</button>
          {:else}<h2>No {label.toLowerCase()} yet</h2>
            Add entries to services in config.json.{/if}
        </div>
      {/each}
      <div class="sr" role="status">{copied ? 'Copied ' + copied.name : ''}</div>
      {#if dashboard.footer}<footer>{dashboard.footer}</footer>{/if}
    </svelte:element>
  </div>
</div>

<style>
  :global(body) {
    --bg: #f5f7fb;
    --surface: #fff;
    --text: #172439;
    --text-muted: #53637a;
    --accent: #245ad1;
    --border: #dce3ed;
    font:
      15px/1.45 system-ui,
      sans-serif;
    color: var(--text);
    background: var(--bg);
  }
  * {
    box-sizing: border-box;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .app {
    background: var(--bg);
    color: var(--text);
    min-height: 100vh;
    container-type: inline-size;
    max-width: 1600px;
    margin: auto;
  }
  .app-bar,
  .brand,
  .search-box,
  button,
  .toolbar,
  .env-tabs,
  h2,
  .card-meta {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .app-bar {
    padding: 16px 2%;
    justify-content: space-between;
    flex-wrap: wrap;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
  }
  .brand {
    gap: 14px;
    flex-wrap: wrap;
  }
  svg {
    flex: none;
  }
  .brand svg,
  .clear {
    color: var(--accent);
  }
  .clear {
    color: var(--text);
  }
  h1,
  h2,
  p {
    margin: 0;
  }
  h1 {
    font-size: 24px;
    letter-spacing: -0.04em;
  }
  .badge,
  small,
  .card-meta span:first-child,
  kbd {
    font: 600 12px/1.5 system-ui;
    border-radius: 6px;
    padding: 2px 7px;
    background: #e9eef6;
    color: #435470;
  }
  .badge {
    color: #184eb8;
    background: #e7efff;
  }
  .config-open {
    border: 1px solid var(--border);
    background: var(--surface);
    flex: none;
  }
  .config-open :global(svg) {
    font: bold 16px monospace;
    color: var(--accent);
  }
  dialog {
    width: min(800px, 94vw);
    max-width: 94vw;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 20px 70px #11224140;
  }
  dialog::backdrop {
    background: #0b1c3880;
  }
  .config-head,
  .config-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 20px;
    font-size: 14px;
    color: var(--text-muted);
  }
  .config-actions {
    flex-wrap: wrap;
  }
  .config-actions span {
    margin-right: auto;
  }
  .config-actions {
    justify-content: flex-end;
  }
  .config-head h2 {
    margin: 0;
    color: var(--text);
  }
  textarea {
    display: block;
    width: 100%;
    height: 58vh;
    resize: none;
    border: none;
    outline-offset: -4px;
    margin: 0;
    padding: 20px;
    max-height: 58dvh;
    overflow: auto;
    background: #122137;
    color: #e0edff;
    font:
      14px/1.6 ui-monospace,
      monospace;
    white-space: pre-wrap;
    tab-size: 2;
  }
  .primary {
    background: var(--accent);
    color: var(--ink);
    flex: none;
  }
  .primary:hover {
    background: #18449e;
    color: white;
  }
  .search-box {
    margin-left: auto;
    width: min(440px, 35%);
    flex: none;
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0 12px;
    background: var(--bg);
    color: var(--text-muted);
  }
  input,
  button {
    font: inherit;
    color: inherit;
    background: transparent;
    border: none;
  }
  input {
    width: 100%;
    height: 44px;
  }
  .search-box input:focus {
    outline: none;
  }
  kbd {
    color: var(--text-muted);
    white-space: nowrap;
    flex: none;
    border: 1px solid var(--border);
    background: var(--surface);
  }
  .workspace {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }
  .toggle {
    grid-column: 1;
    grid-row: 1;
    margin: 24px 18px 0;
    justify-self: start;
  }
  aside {
    grid-column: 1;
    grid-row: 2;
  }
  .content {
    grid-column: 2;
    grid-row: 1/3;
  }
  aside {
    width: 245px;
    flex: none;
    padding: 20px 18px;
  }
  aside nav {
    margin-bottom: 32px;
  }
  aside h2 {
    color: var(--text-muted);
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    margin: 0 12px 10px;
  }
  button {
    font-size: 14px;
    font-weight: 550;
    min-height: 40px;
    cursor: pointer;
    border-radius: 8px;
    padding: 8px 12px;
    text-align: left;
  }
  button:hover,
  .card-copy:hover {
    background: #e8eef8;
    color: #194da9;
  }
  aside button {
    width: 100%;
    margin-bottom: 3px;
  }
  aside button[aria-pressed='true'] {
    color: #1549af;
    background: #dfeaff;
  }
  aside small {
    margin-left: auto;
    background: none;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--group-color, var(--accent));
    flex: none;
  }
  .content {
    flex: 1;
    padding: 24px 2.5% 30px 1.5%;
  }
  .subtitle,
  footer,
  .count,
  .domain,
  .card-desc,
  .card-meta {
    font-size: 14px;
    font-weight: 400;
    color: var(--text-muted);
  }
  .subtitle {
    margin-bottom: 18px;
  }
  .toolbar,
  .env-tabs,
  h2 {
    flex-wrap: wrap;
  }
  .toggle,
  .env-tabs {
    border-radius: 10px;
    background: var(--surface);
    border: 1px solid var(--border);
    padding: 4px;
    gap: 3px;
  }
  .toggle {
    padding: 8px 12px;
  }
  .env-count {
    font-size: 12px;
    font-weight: 400;
  }
  .env-tabs button {
    min-height: 34px;
    padding: 6px 16px;
  }
  .env-tabs button[aria-pressed='true'] {
    background: var(--accent);
    color: var(--ink);
  }
  .count {
    margin-left: auto;
  }
  section {
    margin: 24px 0;
  }
  h2 {
    font-size: 18px;
    letter-spacing: -0.025em;
    margin-bottom: 14px;
  }
  .services-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
    gap: 16px;
  }
  .service-card {
    position: relative;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    box-shadow: 0 2px 4px #12294b06;
    display: flex;
    flex-direction: column;
  }
  .service-card:hover {
    border-color: var(--group-color);
    box-shadow: 0 4px 14px #12294b10;
  }
  .card-link {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: auto 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 18px;
    flex: 1;
    text-decoration: none;
    color: inherit;
    border-radius: inherit;
  }
  .card-icon {
    display: grid;
    place-items: center;
    width: 38px;
    min-height: 38px;
    border-radius: 11px;
    font-weight: 700;
    background: color-mix(in srgb, var(--group-color) 12%, white);
    color: color-mix(in srgb, var(--group-color) 65%, black);
  }
  .card-title {
    font-size: 16px;
    font-weight: 650;
    padding-right: 28px;
    letter-spacing: -0.02em;
  }
  .card-desc,
  .card-meta {
    grid-column: 1/-1;
  }
  .tag {
    display: inline-block;
    margin-left: 6px;
    color: #234991;
    background: #e6eeff;
  }
  .card-desc {
    align-self: start;
  }
  .card-meta {
    grid-row: 3;
    border-top: 1px solid var(--border);
    padding-top: 12px;
    margin-top: 6px;
  }
  .card-meta span:first-child {
    max-width: 55%;
    flex: none;
  }
  .card-url {
    font:
      12px ui-monospace,
      monospace;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .card-copy {
    position: absolute;
    right: 6px;
    top: 16px;
    color: var(--text-muted);
  }
  label,
  .error,
  .empty-state {
    padding: 16px;
    background: #fff2df;
    color: #643900;
  }
  label input {
    background: white;
  }
  .empty-state {
    background: var(--surface);
    color: inherit;
    margin-top: 28px;
  }
  :focus-visible,
  .search-box:focus-within {
    outline: 3px solid #2557c4;
    outline-offset: 2px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .switcher {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    border-radius: 6px;
  }
  .switcher:focus-within {
    outline: 3px solid #477cf2;
    outline-offset: 3px;
  }
  .switcher select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
  .tools {
    display: flex;
    gap: 6px;
  }
  .refresh {
    padding: 10px;
    color: var(--text-muted);
    border: 1px solid var(--border);
    background: var(--surface);
  }
  .copied {
    background: #d6faea;
    color: #07523b;
    padding: 4px 8px;
    border-radius: 6px;
    box-shadow: 0 0 0 4px var(--surface);
  }
  .empty-state {
    text-align: center;
    border-radius: 14px;
    padding: 36px 12px;
    border: 1px dashed var(--border);
  }
  .empty-state h2 {
    justify-content: center;
    margin: 10px;
  }
  .empty-state p {
    color: var(--text-muted);
  }
  .empty-state button {
    display: inline-flex;
    margin-top: 12px;
  }
  select {
    font: inherit;
    background: var(--surface);
    color: inherit;
    padding: 9px;
    border: 1px solid var(--border);
    border-radius: 8px;
    max-width: 100%;
  }
  .commands {
    color: var(--text-muted);
  }
  .app[data-theme='dark'] {
    --bg: #101827;
    --surface: #1c293c;
    --text: #f2f6ff;
    --text-muted: #c1cee0;
    --border: #394965;
    --accent: #355fce;
    color-scheme: dark;
  }
  @media (prefers-color-scheme: dark) {
    .app[data-theme='system'] {
      --bg: #101827;
      --surface: #1c293c;
      --text: #f2f6ff;
      --text-muted: #c1cee0;
      --border: #394965;
      --accent: #355fce;
      color-scheme: dark;
    }
  }
  .app[data-layout='list'] .services-grid {
    grid-template-columns: 1fr;
  }
  .app[data-layout='columns'] .services-grid {
    grid-template-columns: repeat(
      auto-fill,
      minmax(
        max(220px, calc((100% - (var(--columns) - 1) * var(--gap, 16px)) / var(--columns))),
        1fr
      )
    );
  }
  .compact .card-link {
    padding: 10px;
    gap: 7px;
  }
  .compact .card-copy {
    top: 8px;
  }
  .compact .card-meta {
    margin: 0;
    padding-top: 6px;
  }
  .compact .services-grid {
    --gap: 8px;
    gap: 8px;
  }
  @container (min-width:860px) {
    .app[data-layout='list'] .card-link {
      display: flex;
      padding-right: 50px;
    }
    .app[data-layout='list'] .card-meta {
      margin: 0 0 0 auto;
      padding: 0;
      border: 0;
      max-width: 45%;
    }
    .app[data-layout='list'] .card-title {
      padding: 0;
    }
    .app[data-layout='list'] .card-icon {
      flex: none;
    }
  }
  @container (max-width:1050px) {
    .tools span {
      display: none;
    }
    .tools button {
      padding: 10px;
      border: 1px solid var(--border);
    }
    .brand {
      gap: 8px;
      max-width: calc(100% - 104px);
    }
    .brand h1 {
      font-size: 20px;
    }
  }
  @container (max-width:530px) {
    .badge,
    kbd {
      display: none;
    }
    .brand > svg {
      width: 24px;
    }
    .brand {
      flex-wrap: nowrap;
    }
    .toolbar {
      gap: 6px;
    }
    .env-tabs button {
      font-size: 13px;
    }
    .config-actions span {
      width: 100%;
    }
  }
  @container (max-width: 800px) {
    .app[data-layout='columns'] .services-grid {
      grid-template-columns: 1fr;
    }
    .app-bar {
      flex-wrap: wrap;
    }
    .search-box {
      order: 3;
      margin-left: 0;
    }
    .workspace {
      display: block;
    }
    .app-bar,
    .content,
    aside {
      padding: 16px;
    }
    .search-box {
      width: 100%;
      margin-top: 0;
    }
    aside {
      width: 100%;
      padding-bottom: 0;
    }
    aside nav {
      display: flex;
      flex-wrap: wrap;
      margin-bottom: 8px;
      gap: 4px;
    }
    aside h2 {
      width: 100%;
      margin: 4px;
    }
    aside button {
      width: auto;
      margin: 0;
      padding: 7px;
    }
    .toggle {
      display: flex;
      margin: 12px 16px 0;
    }
    .count {
      margin-left: 0;
    }
    .env-tabs button {
      padding: 6px 10px;
    }
    section {
      margin: 22px 0;
    }
  }
</style>
