import { mount } from 'svelte';
import App from './Workspace.svelte';
import { loadWorkspace } from './config-loader.js';
import demo from '../examples/engineering.json';

async function readConfig() {
  const response = await fetch('/config.json', { cache: 'no-store' });
  let fallback = false;
  if (response.headers.get('X-Dashly-Storage') === 'sqlite') {
    try {
      const result = await fetch('/storage.json', {
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (!result.ok) throw new Error('Storage unavailable');
      const { config, ...storage } = await result.json();
      if (storage.mode !== 'readonly') {
        if (!['open', 'protected'].includes(storage.mode))
          throw new Error('Unsupported storage mode');
        return { source: config, catalogs: loadWorkspace(config), storage };
      }
    } catch {
      fallback = true;
    }
  }
  if (response.status === 404 && !fallback)
    return { source: demo, catalogs: loadWorkspace(demo), isDemo: true };
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const source = await response.json();
  return { source, catalogs: loadWorkspace(source), fallback };
}

async function main() {
  let props;
  try {
    props = await readConfig();
  } catch (error) {
    props = { source: demo, catalogs: loadWorkspace(demo), isDemo: true, error: error.message };
  }
  mount(App, { target: document.getElementById('app'), props });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/custom.css';
  document.head.appendChild(link);
}
main();
