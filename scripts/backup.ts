import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadConfig } from '../src/config';
import { openDatabase } from '../src/db/connection';

/** Cópia consistente do SQLite com o servidor no ar (`VACUUM INTO`). Uso: backup.ts <pasta>. */
const folder = resolve(process.argv[2] ?? 'backups');
mkdirSync(folder, { recursive: true, mode: 0o700 });
const file = join(folder, `alba-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`);
const db = openDatabase(loadConfig().databaseFile);
db.prepare('VACUUM INTO ?').run(file);
db.close();
console.info(file);
