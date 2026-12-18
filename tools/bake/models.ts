// Loads every m_*.ts model file in this directory (each calls reg()).
import { readdirSync } from 'node:fs';
import { MODELS } from './registry';
for (const f of readdirSync(import.meta.dir).sort()) {
  if (!/^m_.*\.ts$/.test(f)) continue;
  try { await import('./' + f); } catch (e) { console.error(`[bake] model file ${f} failed to load:`, e); if (!process.env.BAKE_LENIENT) throw e; }
}
export { MODELS };
