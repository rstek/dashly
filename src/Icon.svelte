<script>
  let { name, size = 18 } = $props();
  const paths = {
    commands: 'M9 9H6a3 3 0 1 1 3-3v12a3 3 0 1 1-3-3h12a3 3 0 1 1-3 3V6a3 3 0 1 1 3 3H9',
    code: 'm7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
    arrow: 'M5 19 19 5M6 5h13v13',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    view: 'M5 3h14v18l-7-5-7 5z',
    search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-2 6 6 6',
    close: 'M6 6l12 12M6 18 18 6',
    down: 'm6 9 6 6 6-6',
    refresh: 'M21 11a9 9 0 1 0-2 7M21 4v7h-7',
    edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
    download: 'M12 3v12m-5-5 5 5 5-5M3 15v6h18v-6',
    upload: 'M12 15V3m-5 5 5-5 5 5M3 15v6h18v-6',
    check: 'm4 12 5 5L20 6',
    database: 'M3 6a9 3.5 0 1 0 18 0 9 3.5 0 1 0-18 0v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0',
  };
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"><path d={paths[name]} /></svg
>

<style>
  svg {
    flex: none;
    vertical-align: middle;
  }
</style>
