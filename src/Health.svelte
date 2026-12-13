<script>
  let { url } = $props();
  let status = $state('Checking');
  $effect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    status = 'Checking';
    fetch(url, {
      method: 'HEAD',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    })
      .then((response) => active && (status = response.ok ? 'Online' : 'HTTP ' + response.status))
      .catch(() => active && (status = 'Unknown'))
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  });
</script>

<span
  title={url +
    ' · ' +
    (status === 'Unknown'
      ? 'No response available. Check connectivity and cross-origin permissions.'
      : 'Browser HEAD check')}
  class:failed={status.startsWith('HTTP')}
  class:ok={status === 'Online'}>{status}</span
>

<style>
  span {
    display: inline-block;
    font: 600 11px system-ui;
    margin-left: 6px;
    color: #764200;
    background: #fff0ca;
    padding: 3px 6px;
    border-radius: 6px;
  }
  span::before {
    content: '';
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    margin-right: 4px;
  }
  .failed {
    background: #ffe5e5;
    color: #992527;
  }
  .ok {
    color: #106041;
    background: #d3f9e9;
  }
</style>
