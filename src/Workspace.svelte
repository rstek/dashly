<script>
  import Editor from './Editor.svelte';
  import App from './App.svelte';
  let { catalogs, source, error, isDemo } = $props();
  let editing = $state(false);
  let current = $state(0);
</script>

{#if editing}
  <Editor {source} {current} close={() => (editing = false)} />
{:else}
  {#key current}
    <App
      {source}
      edit={() => (editing = true)}
      {error}
      {isDemo}
      {catalogs}
      catalog={catalogs[current]}
      {current}
      switchTo={(i) => (current = i)}
    />
  {/key}
{/if}
