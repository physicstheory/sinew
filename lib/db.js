// Tiny JSON-file datastore with atomic writes. Good for a single-node deployment;
// swap for SQLite/Postgres by re-implementing this module's four methods.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function openDb(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'db.json');
  let data = { users: {}, sessions: {}, programs: {}, favorites: {} };
  try { data = { ...data, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { /* first run */ }
  let timer = null;
  const flush = () => {
    timer = null;
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, file);
  };
  const save = () => { if (!timer) timer = setTimeout(flush, 120); };

  // secret for encrypting third-party tokens at rest
  const keyFile = path.join(dir, 'secret.key');
  let key;
  // SINEW_SECRET (any long random string) keeps encrypted tokens readable across restarts on hosts with no persistent disk
  if (process.env.SINEW_SECRET) key = crypto.createHash('sha256').update(process.env.SINEW_SECRET).digest();
  else try { key = Buffer.from(fs.readFileSync(keyFile, 'utf8'), 'hex'); } catch {
    key = crypto.randomBytes(32);
    fs.writeFileSync(keyFile, key.toString('hex'), { mode: 0o600 });
  }
  const seal = (txt) => {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([c.update(txt, 'utf8'), c.final()]);
    return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
  };
  const unseal = (str) => {
    try {
      const [iv, tag, enc] = str.split('.').map((x) => Buffer.from(x, 'base64'));
      const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
      d.setAuthTag(tag);
      return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
    } catch { return null; }
  };
  return { data, save, flush, seal, unseal, id: () => crypto.randomBytes(9).toString('base64url') };
}
