import { mount } from 'svelte';
import App from './Workspace.svelte';
import { loadWorkspace } from './config-loader.js';
import demo from '../examples/engineering.json';

async function main() {
  let catalogs;
  let source = demo;
  let error;
  try {
    const response = await fetch('/config.json', { cache: 'no-store' });
    if (response.status === 404) catalogs = loadWorkspace(demo);
    else {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const json = await response.json();
      catalogs = loadWorkspace(json);
      source = json;
    }
  } catch (reason) {
    error = reason.message;
    catalogs = loadWorkspace(demo);
  }
  mount(App, {
    target: document.getElementById('app'),
    props: { catalogs, error, source, isDemo: source === demo },
  });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/custom.css';
  document.head.appendChild(link);
}
main();
