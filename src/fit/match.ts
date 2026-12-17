import type { CatalogCase } from '../catalog/parse';
import { lexicon } from '../tailor/lexicon';
import { isStop, stem, tokenize } from '../tailor/text';

const FIELD_WEIGHT = {
  type: 8,
  category: 5,
  title: 5,
  strategy: 3,
  profile: 2,
  kpi: 2,
} as const;

// Names the catalogs use, plus the words a reader types in four languages.
// Lexicon covers banking and fintech; these cover the rest of the case list.
const FAMILIES = [
  ['pharma', 'фарма', 'pharmacie', 'farmacia', 'фармацевтика'],
  ['fashion', 'мода', 'одежда', 'mode', 'vetement'],
  ['insurance', 'страхование', 'assurance', 'seguro'],
  ['travel', 'туризм', 'путешествие', 'voyage', 'viaje'],
  ['automotive', 'автомобиль', 'voiture', 'coche'],
  ['недвижимость', 'immobilier', 'inmueble', 'real estate'],
  ['electronics', 'электроника', 'electronique'],
  ['fmcg', 'питание', 'alimentaire', 'alimentacion'],
  ['edtech', 'образование', 'formation', 'educacion'],
  ['garden', 'мебель', 'ремонт', 'meuble'],
];

function words(text: string): string[] {
  return tokenize(text)
    .flatMap((token) => stem(token).split('-'))
    .filter((token) => !isStop(token));
}

function related(left: string, right: string): boolean {
  if (left === right) return true;
  const [shorter, longer] = left.length <= right.length ? [left, right] : [right, left];
  return shorter.length >= 4 && longer.startsWith(shorter);
}

function expand(query: string, common: Set<string>): { direct: Set<string>; extra: Set<string> } {
  const direct = new Set(words(query));
  const extra = new Set<string>();
  if (direct.size === 0) return { direct, extra };

  const add = (token: string) => {
    if (!direct.has(token) && !common.has(token)) extra.add(token);
  };

  for (const entry of lexicon) {
    const aliases = [...new Set(entry.aliases.flatMap(words))];
    if (!aliases.some((token) => [...direct].some((queryToken) => related(queryToken, token)))) continue;
    aliases.forEach(add);
  }

  for (const family of FAMILIES) {
    const aliases = [...new Set(family.flatMap(words))];
    if (!aliases.some((token) => [...direct].some((queryToken) => related(queryToken, token)))) continue;
    aliases.forEach(add);
  }

  return { direct, extra };
}

function commonStems(cases: CatalogCase[]): Set<string> {
  const counts = new Map<string, number>();
  for (const item of cases) {
    const seen = new Set<string>();
    for (const field of Object.keys(FIELD_WEIGHT) as Array<keyof typeof FIELD_WEIGHT>) {
      for (const token of words(item[field])) seen.add(token);
    }
    for (const token of seen) counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  const ceiling = Math.max(8, Math.ceil(cases.length * 0.3));
  return new Set([...counts].filter(([, count]) => count > ceiling).map(([token]) => token));
}

function groupsHit(direct: Set<string>): string[][] {
  const groups: string[][] = [];
  const consider = (aliases: string[]) => {
    const tokens = [...new Set(aliases.flatMap(words))];
    if (tokens.some((token) => [...direct].some((queryToken) => related(queryToken, token)))) groups.push(tokens);
  };
  for (const entry of lexicon) {
    if (entry.cat === 'domain') consider(entry.aliases);
  }
  for (const family of FAMILIES) consider(family);
  return groups;
}

function mentions(item: CatalogCase, tokens: string[]): boolean {
  const haystack = new Set(words(`${item.type} ${item.category} ${item.title} ${item.profile}`));
  return tokens.some((token) => [...haystack].some((word) => related(word, token)));
}

function score(item: CatalogCase, direct: Set<string>, extra: Set<string>, domains: string[][]): number {
  if (domains.length > 0 && !domains.some((tokens) => mentions(item, tokens))) return 0;
  let total = 0;
  for (const field of Object.keys(FIELD_WEIGHT) as Array<keyof typeof FIELD_WEIGHT>) {
    const weight = FIELD_WEIGHT[field];
    for (const token of new Set(words(item[field]))) {
      if (direct.has(token)) total += weight;
      else if ([...extra].some((hint) => related(token, hint))) total += Math.ceil(weight / 2);
    }
  }
  return total;
}

export function pickCases(cases: CatalogCase[], query: string, limit = 3): CatalogCase[] {
  const { direct, extra } = expand(query, commonStems(cases));
  if (direct.size === 0) return [];
  const domains = groupsHit(direct);
  return cases
    .map((item) => ({ item, score: score(item, direct, extra, domains) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.item.id - b.item.id)
    .slice(0, limit)
    .map((row) => row.item);
}
