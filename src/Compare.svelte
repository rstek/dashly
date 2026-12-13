<script>
  import { changes } from './changes.js';
  let { left, right, from, to } = $props();
  let rows = $derived(changes(left, right));
  const display = (value) => (value === undefined ? 'Absent' : JSON.stringify(value));
</script>

<p>{rows.length} {rows.length === 1 ? 'difference' : 'differences'} · {from} → {to}</p>
<div>
  {#each rows as row}
    <article>
      <code>{row.path}</code>
      <div class="pair">
        <span><b>{from}</b>{display(row.previous)}</span><span><b>{to}</b>{display(row.next)}</span>
      </div>
    </article>
  {:else}Values are identical.{/each}
</div>

<style>
  p {
    font-size: 13px;
    font-weight: 600;
    color: #435470;
  }
  div {
    max-height: 36dvh;
    overflow: auto;
  }
  article {
    border: 1px solid #d5deeb;
    border-radius: 10px;
    margin-bottom: 10px;
    overflow-wrap: anywhere;
  }
  code {
    display: block;
    font:
      600 13px ui-monospace,
      monospace;
    padding: 10px 12px;
    background: #f3f6fa;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    max-height: none;
  }
  span {
    padding: 10px 12px;
    white-space: pre-wrap;
    font:
      14px/1.5 ui-monospace,
      monospace;
  }
  span + span {
    background: #e8f8f3;
    color: #0c5945;
  }
  b {
    display: block;
    font: 600 11px system-ui;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-bottom: 4px;
  }
  @media (max-width: 500px) {
    .pair {
      grid-template-columns: 1fr;
    }
  }
</style>
