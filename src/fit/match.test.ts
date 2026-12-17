import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseCases } from '../catalog/parse';
import { pickCases } from './match';

const here = dirname(fileURLToPath(import.meta.url));
const catalog = parseCases(readFileSync(resolve(here, '../../docs/all-cases.md'), 'utf8'));

describe('pickCases', () => {
  it('returns the pharma cases and their own numbers', () => {
    const picked = pickCases(catalog, 'рост в фарме');
    expect(picked.length).toBeGreaterThan(0);
    expect(picked.length).toBeLessThanOrEqual(3);
    expect(picked.every((item) => item.type === 'Pharma')).toBe(true);
    expect(picked.some((item) => item.kpi.includes('300'))).toBe(false);
    expect(picked.map((item) => item.kpi)).toEqual(
      picked.map((item) => catalog.find((entry) => entry.id === item.id)?.kpi),
    );
  });

  it('uses the fintech case metric instead of a universal ROMI', () => {
    const picked = pickCases(catalog, 'финтех');
    const fintech = picked.find((item) => item.id === 36);
    expect(fintech?.kpi).toContain('+25%');
    expect(fintech?.kpi).not.toContain('300');
  });

  it('stays empty when the name is not in the catalog', () => {
    expect(pickCases(catalog, 'галактика xyz')).toEqual([]);
    expect(pickCases(catalog, 'компания')).toEqual([]);
    expect(pickCases(catalog, '   ')).toEqual([]);
  });
});
