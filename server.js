import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './lib/app.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT) || 4000;
const host = process.env.HOST || (isProd ? '0.0.0.0' : '127.0.0.1');

const app = createApp({
  root,
  dataDir: process.env.DATA_DIR || path.join(root, 'data'),
  env: process.env,
});

http.createServer(app.handle).listen(port, host, () => {
  console.log(`Store:  http://localhost:${port}`);
  console.log(`Admin:  http://localhost:${port}/admin`);
  console.log(`Payments: ${app.gateway.name}${app.gateway.ready ? '' : ' (not connected yet)'}`);
  if (app.setupCode) console.log(`First-time admin setup code: ${app.setupCode}`);
});
