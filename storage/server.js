import process from 'node:process';
import { createStorage } from './store.js';
createStorage({
  file: '/data/dashly.sqlite',
  seed: '/seed/config.json',
  token: process.env.DASHLY_TOKEN,
}).listen(3000, '0.0.0.0');
