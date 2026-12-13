import fs from 'node:fs';
import path from 'node:path';

/**
 * Everything the store remembers lives in one folder (data/):
 * products, settings, orders, customers, reviews and your uploaded photos.
 * Back up that folder and you have backed up the shop.
 */
export function openDb(dir, seeds) {
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });
  const cache = new Map();
  const fileOf = (name) => path.join(dir, `${name}.json`);

  const write = (name, value) => {
    const file = fileOf(name);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
    cache.set(name, { value, mtime: fs.statSync(file).mtimeMs });
  };

  const get = (name) => {
    const file = fileOf(name);
    const hit = cache.get(name);
    let mtime;
    try {
      mtime = fs.statSync(file).mtimeMs;
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      const seed = seeds[name];
      write(name, structuredClone(typeof seed === 'function' ? seed() : seed));
      return cache.get(name).value;
    }
    // Re-read when someone edited the file by hand while the store was running.
    if (hit && hit.mtime === mtime) return hit.value;
    let value;
    try {
      value = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      throw new Error(`data/${name}.json could not be read: ${err.message}`);
    }
    cache.set(name, { value, mtime });
    return value;
  };

  return {
    dir,
    get,
    save: (name) => write(name, get(name)),
    set: write,
  };
}
