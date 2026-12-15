import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const bundledCatalog = fileURLToPath(new URL('../config/models.json', import.meta.url));
export function validateCatalog(catalog) {
  if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.models) || !catalog.models.length) throw new Error('Invalid model catalog schema.');
  const date = Date.parse(catalog.verifiedAt);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(catalog.verifiedAt) || !Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== catalog.verifiedAt || date > Date.now() + 86400000) throw new Error('Catalog needs a valid, non-future verifiedAt date.');
  if (!Number.isInteger(catalog.reviewAfterDays) || catalog.reviewAfterDays < 1 || catalog.reviewAfterDays > 90) throw new Error('reviewAfterDays must be 1–90.');
  for (const m of catalog.models) {
    if (!['codex', 'claude', 'local'].includes(m.host) || !['small', 'standard', 'complex'].includes(m.complexity) || typeof m.name !== 'string' || !m.name.trim() || typeof m.reason !== 'string' || !m.reason.trim() || !/^https:\/\//.test(m.source)) throw new Error('Each model needs a host, name, complexity, reason, and HTTPS source.');
  }
  return catalog;
}
export function readCatalog(filename = bundledCatalog) { return validateCatalog(JSON.parse(fs.readFileSync(filename, 'utf8'))); }
export function recommend(catalog, host, complexity, date = Date.now()) {
  if (!['codex', 'claude', 'local'].includes(host) || !['small', 'standard', 'complex'].includes(complexity)) throw new Error('Choose --host codex|claude|local and --complexity small|standard|complex.');
  const ageDays = Math.floor((date - Date.parse(catalog.verifiedAt)) / 86400000);
  const stale = ageDays >= catalog.reviewAfterDays;
  return { verifiedAt: catalog.verifiedAt, ageDays, stale, status: stale ? 'refresh-required' : 'reviewed-snapshot', recommendations: stale ? [] : catalog.models.filter(m => m.host === host && m.complexity === complexity), note: stale ? 'The catalog has expired. Recheck official sources and import a reviewed catalog; do not just change its date.' : catalog.note, fallback: 'Use an available model that passes representative project tasks. No automatic model switching or model download occurs.' };
}
