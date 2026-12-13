<script>
  import App from './App.svelte';
  let { catalogs, source, error, isDemo } = $props();
  let current = $state(0);
</script>

{#key current}
  <App
    {source}
    {error}
    {isDemo}
    {catalogs}
    catalog={catalogs[current]}
    {current}
    switchTo={(i) => (current = i)}
  />
{/key}
