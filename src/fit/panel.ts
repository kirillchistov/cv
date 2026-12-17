import { catalogFor } from '../catalog/render';
import { storedLang } from '../language';
import type { Lang } from '../types';
import { pickCases } from './match';

export function initFit(): void {
  const input = document.getElementById('fit-query');
  const empty = document.getElementById('fit-empty');
  const results = document.getElementById('fit-results');
  if (!(input instanceof HTMLInputElement) || !empty || !results) return;

  let lang = storedLang();

  const paint = () => {
    const picked = pickCases(catalogFor(lang), input.value);
    results.replaceChildren();
    const asked = input.value.trim().length > 0;
    empty.hidden = !(asked && picked.length === 0);
    results.hidden = picked.length === 0;

    for (const item of picked) {
      const card = document.createElement('a');
      card.className = 'fit-card';
      card.href = '#caseCatalog';
      card.dataset.openCase = String(item.id);

      const type = document.createElement('span');
      type.className = 'fit-card-type';
      type.textContent = item.type;

      const title = document.createElement('span');
      title.className = 'fit-card-title';
      title.textContent = item.title;

      const kpi = document.createElement('span');
      kpi.className = 'fit-card-kpi';
      kpi.textContent = item.kpi;

      card.append(type, title, kpi);
      if (item.strategy) {
        const strategy = document.createElement('span');
        strategy.className = 'fit-card-strategy';
        strategy.textContent = item.strategy;
        card.append(strategy);
      }
      results.append(card);
    }
  };

  input.addEventListener('input', paint);
  document.addEventListener('langchange', (event) => {
    const next = (event as CustomEvent<Lang>).detail;
    if (next) lang = next;
    paint();
  });
}
