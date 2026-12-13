import { mount } from 'svelte';
import App from './App.svelte';
import { loadConfig } from './config-loader.js';
import demo from '../examples/engineering.json';

async function main() {
  let catalog;
  let error;
  try {
    const response = await fetch('/config.json', { cache: 'no-store' });
    if (response.status === 404) catalog = loadConfig(demo);
    else {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      catalog = loadConfig(await response.json());
    }
  } catch (reason) {
    error = reason.message;
    catalog = loadConfig(demo);
  }
  mount(App, { target: document.getElementById('app'), props: { catalog, error } });
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = '/custom.css';
  document.head.appendChild(link);
}
main();
