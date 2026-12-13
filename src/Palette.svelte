<script>
  import Icon from './Icon.svelte';
  let {
    dialog = $bindable(),
    services,
    catalogs,
    switchTo,
    views,
    apply,
    showConfig,
    edit,
  } = $props();
  let query = $state('');
  let position = $state(0);
  let results;
  const shortcut = /mac|iphone|ipad|ipod/i.test(navigator.platform) ? '⌘ ⇧ K' : 'Ctrl Shift K';
  let choices = $derived(
    [
      ...catalogs.map((c, i) => ({
        name: c.dashboard.title,
        type: 'Dashboards',
        icon: 'grid',
        detail: c.services.length + ' links',
        run: () => switchTo(i),
      })),
      ...views.map((v) => ({
        name: v.name,
        type: 'Saved views',
        icon: 'view',
        detail: [v.environment, v.group, v.query].filter(Boolean).join(' · '),
        run: () => apply(v),
      })),
      { name: 'View config', type: 'Actions', icon: 'code', run: showConfig },
      { name: 'Edit dashboard', type: 'Actions', icon: 'edit', run: edit },
      { name: 'Clear filters', type: 'Actions', icon: 'refresh', run: () => apply() },
      ...services.map((s) => ({
        name: s.name,
        type: 'Links',
        icon: 'arrow',
        index: s.index,
        detail: s.environment.name + ' · ' + s.url,
        run: () => window.open(s.url, '_blank', 'noopener,noreferrer'),
      })),
    ].filter((item) =>
      query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((word) => (item.index || item.name.toLowerCase()).includes(word))
    )
  );
  function run(item) {
    if (item) {
      dialog.close();
      item.run();
    }
  }
  function keys(e) {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      run(choices[position]);
      return;
    }
    if (!choices.length || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    position = (position + choices.length + (e.key === 'ArrowDown' ? 1 : -1)) % choices.length;
    results.querySelectorAll('button')[position].scrollIntoView({ block: 'nearest' });
  }
  function reset() {
    position = 0;
    if (results) results.scrollTop = 0;
  }
</script>

<dialog
  bind:this={dialog}
  aria-label="Commands"
  onclose={() => {
    query = '';
    reset();
  }}
>
  <header>
    <Icon name="search" size={21} /><input
      aria-label="Find a command"
      placeholder="Find a link, dashboard or action…"
      bind:value={query}
      oninput={reset}
      onkeydown={keys}
    />
    <button aria-label="Close commands" onclick={() => dialog.close()}><Icon name="close" /></button
    >
  </header>
  <div bind:this={results}>
    {#each choices as item, i}
      {#if choices[i - 1]?.type !== item.type}<h3>{item.type}</h3>{/if}
      <button class:active={position === i} onclick={() => run(item)}
        ><Icon name={item.icon} /><span
          >{item.name}{#if item.detail}<small>{item.detail}</small>{/if}</span
        >{#if position === i}<b aria-hidden="true">↵</b>{/if}</button
      >
    {:else}<p>No matches. Try a dashboard name or part of a URL.</p>{/each}
  </div>
  <footer><span>↑ ↓ Navigate · Enter Open · Esc Close</span><kbd>{shortcut}</kbd></footer>
  <span role="status" class="sr"
    >{choices.length} results. {choices[position]?.name || ''}
    {choices[position]?.detail || ''}</span
  >
</dialog>

<style>
  dialog {
    width: min(570px, 92vw);
    max-width: 92vw;
    padding: 0;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 16px;
    box-shadow: 0 25px 90px #071a3950;
  }
  dialog::backdrop {
    background: #10234488;
  }
  div {
    max-height: 54dvh;
    overflow: auto;
    padding: 0 10px 12px;
  }
  header,
  footer,
  button {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  header {
    padding: 10px 16px;
    border-bottom: 1px solid var(--border);
  }
  input,
  button {
    font: inherit;
    color: inherit;
    border: 0;
    background: none;
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 10px 0;
  }
  input:focus {
    outline: none;
  }
  header:focus-within {
    box-shadow: inset 0 -2px #477cf2;
  }
  button {
    border-radius: 9px;
    min-height: 40px;
    padding: 10px;
    cursor: pointer;
  }
  div button {
    font-size: 15px;
    font-weight: 600;
    width: 100%;
    text-align: left;
  }
  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    color: var(--text-muted);
    font: 13px system-ui;
    margin-top: 3px;
  }
  h3 {
    margin: 18px 10px 5px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    font-size: 11px;
    color: var(--text-muted);
  }
  button:hover {
    background: var(--bg);
  }
  button.active {
    background: #e2edff;
    color: #1547ad;
  }
  .active small {
    color: #345184;
  }
  b {
    margin-left: auto;
  }
  footer {
    padding: 14px 18px;
    font-size: 12px;
    color: var(--text-muted);
    border-top: 1px solid var(--border);
    justify-content: space-between;
  }
  kbd {
    white-space: nowrap;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  @media (max-width: 450px) {
    kbd {
      display: none;
    }
  }
</style>
