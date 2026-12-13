<script>
  let { dialog = $bindable(), services, catalogs, switchTo, views, apply, showConfig } = $props();
  let query = $state('');
  let position = $state(0);
  let choices = $derived(
    [
      ...catalogs.map((c, i) => ({
        name: c.dashboard.title,
        type: 'Dashboard',
        run: () => switchTo(i),
      })),
      ...views.map((v) => ({ name: v.name, type: 'View', run: () => apply(v) })),
      { name: 'View config', type: 'Action', run: showConfig },
      { name: 'Clear filters', type: 'Action', run: () => apply() },
      ...services.map((s) => ({
        name: s.name,
        type: s.environment.name,
        index: s.index,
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
    if (e.key === 'Enter') {
      e.preventDefault();
      run(choices[position]);
      return;
    }
    if (!choices.length || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    position = (position + choices.length + (e.key === 'ArrowDown' ? 1 : -1)) % choices.length;
    dialog.querySelectorAll('button')[position].scrollIntoView({ block: 'nearest' });
  }
</script>

<dialog
  bind:this={dialog}
  aria-label="Commands"
  onclose={() => {
    query = '';
    position = 0;
  }}
>
  <input
    aria-label="Find a command"
    placeholder="Find a link, dashboard or action…"
    bind:value={query}
    oninput={() => (position = 0)}
    onkeydown={keys}
  />
  <div>
    {#each choices as item, i}
      <button class:active={position === i} onclick={() => run(item)}
        >{item.name}<small>{item.type}</small></button
      >
    {:else}<p>No matches</p>{/each}
  </div>
  <footer>
    ↑ ↓ Navigate · Enter Open · Esc Close <button onclick={() => dialog.close()}>Close</button>
  </footer>
</dialog>

<style>
  dialog {
    width: min(520px, 85vw);
    padding: 14px;
    background: var(--surface);
    color: var(--text);
    border: none;
    border-radius: 16px;
  }
  dialog::backdrop {
    background: #10234488;
  }
  div {
    max-height: 48vh;
    overflow: auto;
  }
  input,
  button {
    box-sizing: border-box;
    font: inherit;
    width: 100%;
    padding: 12px;
    border: 0;
    border-radius: 8px;
    color: inherit;
    background: transparent;
  }
  input {
    margin-bottom: 10px;
    background: var(--bg);
  }
  button {
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    text-align: left;
    overflow-wrap: anywhere;
    gap: 8px;
  }
  button:hover,
  .active {
    background: #e2edff;
    color: #1547ad;
  }
  small,
  footer {
    font-size: 12px;
  }
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--text-muted);
  }
  footer button {
    width: auto;
  }
</style>
