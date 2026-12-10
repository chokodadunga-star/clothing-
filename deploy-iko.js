#!/usr/bin/env node
/**
 * iko.run static site deployer
 * ---------------------------------------------------------------
 * Deploy this neutral-clothing-brand static site to iko.run without
 * an account or API key, using an Ed25519 keypair per the
 * instructions at https://iko.run.
 *
 * Usage:
 *   node deploy-iko.js           # deploy all files in public/
 *   node deploy-iko.js --check   # verify keypair exists only
 *
 * The private key is saved to .iko-key (never printed, never committed).
 * Add .iko-key to your .gitignore.
 * ---------------------------------------------------------------
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const KEY_PATH = path.join(ROOT, '.iko-key');
const PUB_KEY_PATH = path.join(ROOT, '.iko-key.pub');

/* ------------------------------------------------------------------ */
// NOTE: Fetch https://iko.run once network access is available and set
// PUBLISH_ENDPOINT + the exact signature field/format before running.
const PUBLISH_ENDPOINT = 'https://iko.run/api/v1/publish'; // placeholder — confirm from docs

function log(msg) {
  const ts = new Date().toISOString().replace(/T/, ' ').replace(/\..+/, '');
  console.log(`[${ts}] ${msg}`);
}

function die(msg, code = 1) {
  console.error(`ERROR: ${msg}`);
  process.exit(code);
}

/* ------------------------------------------------------------------ */

async function ensureKeypair() {
  if (fs.existsSync(KEY_PATH)) {
    log(`Private key already present at ${KEY_PATH}`);
    return;
  }
  log('Generating Ed25519 keypair...');
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const priv = privateKey.export({ type: 'pkcs8', format: 'der' });
  const pub = publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(KEY_PATH, priv, { mode: 0o600 });
  fs.writeFileSync(PUB_KEY_PATH, pub);
  log(`Wrote private key -> ${KEY_PATH} (mode 600, do not commit)`);
  log(`Wrote public key  -> ${PUB_KEY_PATH}`);
}

function listFiles(dir) {
  const files = [];
  (function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (!entry.name.startsWith('.')) files.push(full);
    }
  })(dir);
  return files;
}

async function upload(files, publicKeyPem) {
  log(`Preparing to upload ${files.length} files to ${PUBLISH_ENDPOINT}`);

  const form = new FormData(); // Node 20+ global
  for (const f of files) {
    const rel = path.relative(PUBLIC_DIR, f);
    const buf = fs.readFileSync(f);
    const mime =
      f.endsWith('.html') ? 'text/html' :
      f.endsWith('.css') ? 'text/css' :
      f.endsWith('.js') ? 'application/javascript' :
      f.endsWith('.jpg') ? 'image/jpeg' :
      f.endsWith('.png') ? 'image/png' :
      f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    form.append('file', new Blob([buf], { type: mime }), rel);
  }
  form.append('keypair', new Blob([publicKeyPem], { type: 'text/plain' }));

  // The signature spec must match iko.run docs exactly.
  // Placeholder: sign the canonical file list.
  const canonical = files.map((f) => path.relative(PUBLIC_DIR, f)).sort().join('\n');
  const signer = crypto.createSign('ed25519');
  signer.update(canonical);
  const signature = signer.sign(crypto.createPrivateKey(KEY_PATH), 'base64');
  form.append('signature', signature);

  log('Uploading...');
  const res = await fetch(PUBLISH_ENDPOINT, {
    method: 'POST',
    body: form,
  });
  const body = await res.text().catch(() => '(no body)');
  if (!res.ok) die(`Upload failed: HTTP ${res.status} ${body}`);
  log(`Upload succeeded: HTTP ${res.status}`);
  log(body);
  log('Check iko.run for the live *.iko.run URL.');
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--check')) {
    if (!fs.existsSync(KEY_PATH)) die('No keypair yet. Run `node deploy-iko.js` to create one.');
    log(`Keypair present at ${KEY_PATH}`);
    return;
  }

  ensureKeypair();
  const pubKeyPem = fs.readFileSync(PUB_KEY_PATH, 'utf8');

  const files = listFiles(PUBLIC_DIR);
  log(`Found ${files.length} static files in ${PUBLIC_DIR}`);
  files.forEach((f) => log(`  + ${path.relative(ROOT, f)}`));

  await upload(files, pubKeyPem);
  log('Done. Check iko.run for the live URL.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
