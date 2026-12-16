import { getText } from '../i18n';
import type { Lang } from '../types';
import {
  FINALE_AT,
  WORLD_H,
  WORLD_W,
  frameAt,
  posterFrame,
  type Actor,
  type RunnerFrame,
} from './script';
import { DAY, NIGHT, drawSprite, mixHex, spriteSize } from './sprites';

const STARS: Array<[number, number, number]> = [
  [80, 48, 3],
  [160, 120, 2],
  [300, 70, 3],
  [420, 150, 2],
  [540, 40, 3],
  [610, 130, 2],
  [700, 64, 3],
  [860, 110, 2],
  [240, 180, 2],
  [480, 90, 2],
];

type Phase = 'poster' | 'play' | 'paused' | 'finale';

function currentLang(): Lang {
  const lang = document.documentElement.lang;
  if (lang === 'en' || lang === 'fr' || lang === 'es' || lang === 'ru') return lang;
  return 'ru';
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function initRunner(): void {
  const root = document.getElementById('runner');
  const screen = root?.querySelector<HTMLElement>('.runner-screen');
  const stage = root?.querySelector<HTMLElement>('.runner-stage');
  const canvas = document.getElementById('runner-canvas');
  if (!root || !screen || !stage || !(canvas instanceof HTMLCanvasElement)) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const hi = document.getElementById('runner-hi');
  const year = document.getElementById('runner-year');
  const play = document.getElementById('runner-play');
  const paused = document.getElementById('runner-paused');
  const finale = document.getElementById('runner-finale');
  const overlay = document.getElementById('runner-overlay');
  const kicker = document.getElementById('runner-kicker');
  const yearBig = document.getElementById('runner-yearbig');
  const heading = document.getElementById('runner-heading');
  const role = document.getElementById('runner-role');
  const points = document.getElementById('runner-points');
  const inventory = document.getElementById('runner-inventory');
  const caption = document.getElementById('runner-caption');
  if (!hi || !year || !play || !paused || !finale || !overlay || !kicker || !yearBig || !heading || !role || !points || !inventory || !caption) {
    return;
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motion.matches;
  let phase: Phase = reduced ? 'finale' : 'poster';
  let pauseReason: 'user' | 'scroll' | null = null;
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let generation = 0;
  let lock = 0;
  let signature = '';
  let scaleX = 1;
  let scaleY = 1;

  const drawActor = (actor: Actor, frame: RunnerFrame, time: number) => {
    if ((actor.alpha ?? 1) <= 0.02) return;
    ctx.globalAlpha = actor.alpha ?? 1;
    let y = actor.y;
    const running =
      actor.kind === 'dino_run' && frame.layout !== 'poster' && frame.layout !== 'finale';
    if (running && Math.sin(time * 14) > 0) y += 2;
    drawSprite(ctx, actor.kind, actor.x, y, actor.scale, frame.night);
  };

  const labelOf = (actor: Actor, lang: Lang): string => {
    if (actor.labelText) return actor.labelText;
    if (actor.labelKey) return getText(actor.labelKey, lang);
    return '';
  };

  const paint = (time = performance.now() / 1000) => {
    const frame = phase === 'poster' ? posterFrame() : frameAt(phase === 'finale' || reduced ? FINALE_AT : elapsed);
    const lang = currentLang();
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const sky = mixHex(DAY.bg, NIGHT.bg, frame.night);
    const ink = mixHex(DAY.ink, NIGHT.ink, frame.night);
    ctx.globalAlpha = 1;
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    if (frame.night > 0.02) {
      ctx.fillStyle = ink;
      STARS.forEach((star, index) => {
        const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3 + index));
        ctx.globalAlpha = frame.night * twinkle;
        ctx.fillRect(star[0], star[1], star[2], star[2]);
      });
      ctx.globalAlpha = frame.night;
      ctx.beginPath();
      ctx.arc(820, 86, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = sky;
      ctx.beginPath();
      ctx.arc(828, 80, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    const clouds = frame.actors.filter((actor) => actor.kind === 'cloud');
    const rest = frame.actors.filter((actor) => actor.kind !== 'cloud');
    for (const actor of clouds) drawActor(actor, frame, time);

    if (frame.speed) {
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.35;
      for (let index = 0; index < 4; index += 1) {
        const x = ((index * 250 - time * 280) % 1100 + 1100) % 1100 - 60;
        ctx.fillRect(x, 300 + index * 16, 46 + index * 12, 3);
      }
      ctx.globalAlpha = 1;
    }

    for (const actor of rest) drawActor(actor, frame, time);
    ctx.globalAlpha = 1;
    ctx.fillStyle = ink;
    ctx.fillRect(0, 448, WORLD_W, 2);
    for (let index = 0; index < 14; index += 1) {
      const x = ((index * 97 - frame.scroll) % 1040 + 1040) % 1040 - 20;
      ctx.fillRect(x, 458 + (index % 4) * 7, 3 + (index % 4), 2);
    }

    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = ink;
    const dino = frame.actors.find((actor) => actor.kind.startsWith('dino'));
    const dinoMid = dino ? dino.x + (spriteSize(dino.kind).w * dino.scale) / 2 : -999;
    for (const actor of frame.actors) {
      const text = labelOf(actor, lang);
      if (!text || (actor.alpha ?? 1) < 0.25) continue;
      const width = spriteSize(actor.kind).w * actor.scale;
      const mid = actor.x + width / 2;
      if (Math.abs(mid - dinoMid) < 130) continue;
      ctx.fillText(text, mid, actor.y - 10);
    }

    syncDom(frame, lang);
  };

  const syncDom = (frame: RunnerFrame, lang: Lang) => {
    const markSig = frame.points.map((item) => item.mark || item.markKey).join('|');
    const next = [
      lang,
      phase,
      frame.layout,
      frame.hudYear,
      frame.shownPoints,
      markSig,
      Math.floor(frame.inventory * 6),
      frame.night > 0.5 ? 'night' : 'day',
    ].join('~');
    screen.classList.toggle('is-night', frame.night > 0.5);
    screen.dataset.layout = frame.layout;
    if (next === signature) return;
    signature = next;

    if (frame.layout === 'finale') {
      hi.textContent = getText('runnerHiFinale', lang);
      year.textContent = '2026';
    } else if (frame.layout === 'poster') {
      hi.textContent = '2026';
      year.textContent = '1996';
    } else {
      hi.textContent = 'HI 2026';
      year.textContent = frame.hudYear;
    }

    play.hidden = phase !== 'poster';
    paused.hidden = phase !== 'paused' || pauseReason !== 'user';
    finale.hidden = frame.layout !== 'finale';
    caption.hidden = frame.layout === 'poster' || frame.layout === 'finale';
    overlay.dataset.layout = frame.layout;
    overlay.hidden = frame.layout === 'finale';

    kicker.textContent = getText('runnerKicker', lang);
    yearBig.textContent = frame.yearKey ? getText(frame.yearKey, lang) : '';
    heading.textContent = getText(frame.layout === 'poster' ? 'name' : frame.titleKey, lang);
    role.innerHTML = frame.roleKey ? getText(frame.roleKey, lang) : '';
    caption.textContent = frame.captionKey ? getText(frame.captionKey, lang) : '';

    points.replaceChildren();
    frame.points.slice(0, frame.shownPoints).forEach((item, index) => {
      const li = document.createElement('li');
      if (frame.pulseFirst && index === 0) li.classList.add('is-pulse');
      const mark = document.createElement('span');
      mark.className = 'runner-mark';
      mark.textContent = item.mark || getText(item.markKey, lang);
      const text = document.createElement('span');
      text.textContent = getText(item.textKey, lang);
      li.append(mark, text);
      points.append(li);
    });

    inventory.querySelectorAll('li').forEach((item, index) => {
      item.classList.toggle('is-in', frame.inventory > index / 6);
    });
  };

  const stop = () => {
    generation += 1;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const start = () => {
    stop();
    const gen = generation;
    last = performance.now();
    const tick = (now: number) => {
      if (gen !== generation) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      if (elapsed >= FINALE_AT) {
        elapsed = FINALE_AT;
        phase = 'finale';
        paint();
        return;
      }
      paint(now / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const onAction = () => {
    if (reduced) return;
    const now = performance.now();
    if (now - lock < 280) return;
    lock = now;
    signature = '';
    if (phase === 'poster' || phase === 'finale') {
      phase = 'play';
      pauseReason = null;
      elapsed = 0;
      start();
      return;
    }
    if (phase === 'play') {
      phase = 'paused';
      pauseReason = 'user';
      stop();
      paint();
      return;
    }
    phase = 'play';
    pauseReason = null;
    start();
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (width < 2 || height < 2) return;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    scaleX = canvas.width / WORLD_W;
    scaleY = canvas.height / WORLD_H;
    signature = '';
    paint();
  };

  play.addEventListener('click', (event) => {
    event.stopPropagation();
    onAction();
  });
  screen.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest('a, button')) return;
    onAction();
  });
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Space') return;
    if (isTyping(event.target)) return;
    if (reduced) return;
    if (event.target instanceof HTMLElement && event.target.closest('a')) return;
    const rect = root.getBoundingClientRect();
    const seen = rect.bottom > 80 && rect.top < window.innerHeight - 80;
    if (!seen) return;
    event.preventDefault();
    onAction();
  });

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry) return;
      if (!entry.isIntersecting && phase === 'play') {
        phase = 'paused';
        pauseReason = 'scroll';
        stop();
        signature = '';
        paint();
      } else if (entry.isIntersecting && phase === 'paused' && pauseReason === 'scroll') {
        phase = 'play';
        pauseReason = null;
        start();
      }
    },
    { threshold: 0.2 },
  );
  observer.observe(root);

  motion.addEventListener('change', () => {
    reduced = motion.matches;
    signature = '';
    if (reduced) {
      phase = 'finale';
      stop();
      paint();
    }
  });
  document.addEventListener('langchange', () => {
    signature = '';
    paint();
  });

  const box = new ResizeObserver(() => resize());
  box.observe(stage);
  resize();
}
