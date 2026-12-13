<script>
  import { onMount } from 'svelte';
  import Editor from './Editor.svelte';
  import App from './App.svelte';
  let { catalogs, source, error, isDemo, storage, fallback } = $props();
  let review = $state(false);
  let editing = $state(false);
  let current = $state(0);
  let receipt = $state(false);
  onMount(() => {
    try {
      const revision = sessionStorage.getItem('dashly-saved');
      sessionStorage.removeItem('dashly-saved');
      receipt = !!revision && revision === String(storage?.revision);
    } catch {
      /* Session storage is optional. */
    }
    if (receipt) {
      const timer = setTimeout(() => (receipt = false), 5000);
      return () => clearTimeout(timer);
    }
  });
</script>

{#if editing}
  <Editor {review} {fallback} {storage} {source} {current} close={() => (editing = false)} />
{:else}
  {#if fallback}<div role="alert">
      SQLite unavailable. Using config.json in read-only mode. <button
        onclick={() => location.reload()}>Retry</button
      >
    </div>
  {:else if storage?.drift === 'changed'}<div role="alert">
      The JSON seed changed. SQLite {storage.edited
        ? 'has independent edits'
        : 'is unchanged since import'}.
      <button
        onclick={() => {
          review = true;
          editing = true;
        }}>Review changes</button
      >
    </div>
  {:else if storage?.drift === 'invalid'}<div role="alert">
      The seed is missing or invalid. Showing SQLite data. Saving is paused.
    </div>{/if}
  {#if receipt}<div role="status">
      Saved to SQLite · Revision {storage.revision}<button onclick={() => (receipt = false)}
        >Dismiss</button
      >
    </div>{/if}
  {#key current}
    <App
      {storage}
      {source}
      edit={() => {
        review = false;
        editing = true;
      }}
      {error}
      {isDemo}
      {catalogs}
      catalog={catalogs[current]}
      {current}
      switchTo={(i) => (current = i)}
    />
  {/key}
{/if}

<style>
  div {
    background: #fff0cd;
    color: #613a06;
    padding: 12px 4%;
    font-size: 15px;
  }
  div[role='status'] {
    background: #d6faea;
    color: #07523b;
  }
  button {
    color: inherit;
    background: none;
    border: none;
    text-decoration: underline;
    font: inherit;
    cursor: pointer;
  }
</style>
