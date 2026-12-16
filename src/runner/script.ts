import { spriteSize, type SpriteKind } from './sprites';

export const WORLD_W = 960;
export const WORLD_H = 540;
export const GROUND = 448;
export const FINALE_AT = 50;

export type RunnerLayout = 'poster' | 'split' | 'inventory' | 'finale';

export interface Actor {
  kind: SpriteKind;
  x: number;
  y: number;
  scale: number;
  alpha?: number;
  labelKey?: string;
  labelText?: string;
}

export interface Point {
  textKey: string;
  mark: string;
  markKey: string;
}

export interface RunnerFrame {
  layout: RunnerLayout;
  night: number;
  hudYear: string;
  yearKey: string;
  titleKey: string;
  roleKey: string;
  captionKey: string;
  points: Point[];
  shownPoints: number;
  pulseFirst: boolean;
  inventory: number;
  speed: boolean;
  scroll: number;
  actors: Actor[];
}

const SPEEDS: Array<[number, number, number]> = [
  [0, 7, 110],
  [7, 13, 120],
  [13, 21, 80],
  [21, 29, 120],
  [29, 37, 90],
  [37, 46, 170],
  [46, 50, 24],
  [50, 56, 0],
];

function scrollAt(elapsed: number): number {
  let scrolled = 0;
  for (const [from, to, speed] of SPEEDS) {
    if (elapsed <= from) break;
    scrolled += speed * (Math.min(elapsed, to) - from);
  }
  return scrolled;
}

function grounded(kind: SpriteKind, x: number, scale: number, lift = 0): Actor {
  const height = spriteSize(kind).h * scale;
  return { kind, x, y: GROUND - height - lift, scale };
}

function hop(
  t: number,
  t0: number,
  dur: number,
  x0: number,
  x1: number,
  height: number,
): { x: number; lift: number; air: boolean } {
  if (t < t0) return { x: x0, lift: 0, air: false };
  if (t > t0 + dur) return { x: x1, lift: 0, air: false };
  const u = (t - t0) / dur;
  return { x: x0 + (x1 - x0) * u, lift: Math.sin(u * Math.PI) * height, air: true };
}

function drift(base: number, scroll: number, factor: number): number {
  const period = 1200;
  const x = base - scroll * factor;
  return ((x % period) + period) % period - 120;
}

function clouds(scroll: number, night: number): Actor[] {
  if (night > 0.85) return [];
  const alpha = 0.4 * (1 - night);
  return [
    { kind: 'cloud', x: drift(640, scroll, 0.15), y: 72, scale: 4, alpha },
    { kind: 'cloud', x: drift(200, scroll, 0.1), y: 40, scale: 3, alpha },
  ];
}

function shown(t: number): number {
  if (t >= 1.45) return 3;
  if (t >= 0.9) return 2;
  if (t >= 0.35) return 1;
  return 0;
}

function hudYear(id: string, t: number): string {
  if (id === 'microsoft') return '1996';
  if (id === 'imho') return String(Math.round(1996 + 4 * Math.min(1, t / 1.5)));
  if (id === 'subscribe') return '2003';
  if (id === 'martech') return '2012';
  if (id === 'fintech') return '2018';
  if (id === 'adv') return String(Math.round(2019 + 7 * Math.min(1, t / 9)));
  return '2026';
}

function nightAt(elapsed: number): number {
  if (elapsed < 29) return 0;
  if (elapsed < 29.2) return (elapsed - 29) / 0.2;
  if (elapsed < 37) return 1;
  if (elapsed < 37.2) return 1 - (elapsed - 37) / 0.2;
  return 0;
}

function point(textKey: string, mark: string, markKey = ''): Point {
  return { textKey, mark, markKey };
}

function actorsFor(id: string, t: number, scroll: number, night: number): Actor[] {
  const sky = clouds(scroll, night);
  if (id === 'microsoft') {
    const flag = grounded('flag', 80 - t * 48, 5);
    flag.labelKey = 'runnerS2flag';
    const cactus = grounded('cactus', 860 - t * 36, 6);
    cactus.labelKey = 'runnerS2obs';
    return [...sky, flag, cactus, grounded('dino_run', 150, 6)];
  }
  if (id === 'imho') {
    const jump = hop(t, 1.1, 0.9, 150, 660, 140);
    const dino = grounded(jump.air ? 'dino_jump' : 'dino_run', jump.x, 6, jump.lift);
    const market = grounded('cactus', 430, 6);
    market.labelKey = 'runnerMarket';
    const fade = t < 3.2 ? 1 : Math.max(0, 1 - (t - 3.2));
    const rise = t < 3.2 ? 0 : (t - 3.2) * 36;
    return [
      ...sky,
      market,
      grounded('cactus_small', 512, 6),
      { ...grounded('coin', 760, 5, 70 + rise), alpha: fade },
      { ...grounded('coin', 824, 5, 70 + rise), alpha: fade },
      dino,
    ];
  }
  if (id === 'subscribe') {
    const hops = [
      hop(t, 1, 0.7, 170, 280, 80),
      hop(t, 2.1, 0.7, 280, 410, 120),
      hop(t, 3.2, 0.7, 410, 520, 70),
    ];
    const step = hops.filter((_, index) => t >= [1, 2.1, 3.2][index]).at(-1) ?? {
      x: 170,
      lift: 0,
      air: false,
    };
    const flag = grounded('flag', 36, 5);
    flag.labelKey = 'runnerOffice';
    return [
      ...sky,
      flag,
      { ...grounded('coin', 300, 5, 90), labelText: 'ATL' },
      { ...grounded('coin', 430, 5, 140), labelText: 'BTL' },
      { ...grounded('coin', 560, 5, 80), labelText: 'TTL' },
      grounded('cactus_small', 820, 6),
      grounded(step.air ? 'dino_jump' : 'dino_run', step.x, 6, step.lift),
    ];
  }
  if (id === 'martech') {
    const jump = hop(t, 4, 0.8, 150, 280, 110);
    const duck = t > 0.4 && t < 3.9;
    const kind: SpriteKind = jump.air ? 'dino_jump' : duck ? 'dino_duck' : 'dino_run';
    const x = jump.air || t > 4.8 ? jump.x : 150;
    const cac = { kind: 'bird' as const, x: 860 - t * 110, y: 292, scale: 5, labelText: 'CAC' };
    const cpa = { kind: 'bird' as const, x: 1120 - t * 110, y: 308, scale: 5, labelText: 'CPA' };
    const roas = grounded('cactus', 800, 6);
    roas.labelText = 'ROAS';
    return [...sky, cac, cpa, roas, grounded(kind, x, 6, jump.lift)];
  }
  if (id === 'fintech') {
    const jump = hop(t, 1.6, 0.8, 200, 380, 120);
    const churn = grounded('cactus', 560, 6);
    churn.labelKey = 'runnerChurn';
    return [
      ...sky,
      churn,
      grounded(jump.air ? 'dino_jump' : 'dino_run', jump.x, 6, jump.lift),
    ];
  }
  if (id === 'adv') {
    const hadi = grounded('cactus_small', 360, 6);
    hadi.labelText = 'HADI';
    const cvm = { kind: 'bird' as const, x: 640, y: 300, scale: 5, labelText: 'CVM' };
    return [
      ...sky,
      hadi,
      grounded('cactus_small', 430, 6),
      cvm,
      grounded('coin', 790, 5, 50),
      grounded('coin', 850, 5, 50),
      grounded('dino_run', 110, 6),
    ];
  }
  if (id === 'inventory') {
    const first = hop(t, 0.35, 0.55, 120, 200, 70);
    const second = t >= 1.15 ? hop(t, 1.15, 0.55, 200, 270, 70) : first;
    const alpha = t < 2 ? 1 : Math.max(0, 1 - (t - 2));
    const train = grounded('coin', 540, 5, 70);
    train.labelKey = 'runnerTrain';
    train.alpha = alpha;
    return [
      ...sky,
      { ...grounded('coin', 360, 5, 70), alpha },
      { ...grounded('coin', 450, 5, 70), alpha },
      train,
      grounded(second.air ? 'dino_jump' : 'dino_run', second.x, 6, second.lift),
    ];
  }
  return [...sky, grounded('cactus_small', 820, 6), grounded('dino_run', 120, 6)];
}

const SCENES: Array<{ id: string; start: number; end: number }> = [
  { id: 'microsoft', start: 0, end: 7 },
  { id: 'imho', start: 7, end: 13 },
  { id: 'subscribe', start: 13, end: 21 },
  { id: 'martech', start: 21, end: 29 },
  { id: 'fintech', start: 29, end: 37 },
  { id: 'adv', start: 37, end: 46 },
  { id: 'inventory', start: 46, end: 50 },
  { id: 'finale', start: 50, end: 56 },
];

function scenePoints(id: string, t: number): Point[] {
  if (id === 'microsoft') {
    return [
      point('runnerS2b1', '▸'),
      point('runnerS2b2', '▸'),
      point('runnerS2b3', '▸'),
    ];
  }
  if (id === 'imho') {
    return [
      point('runnerS3b1', '◉'),
      point('runnerS3b2', '◉'),
      point('runnerS3b3', '◉'),
    ];
  }
  if (id === 'subscribe') {
    return [
      point('runnerS4b1', '×N'),
      point('runnerS4b2', '▸'),
      point('runnerS4b3', '▸'),
    ];
  }
  if (id === 'martech') {
    const n = 2 + Math.round(Math.min(1, t / 4) * 13);
    return [
      point('runnerS5b1', `2→${n}`),
      point('runnerS5b2', '▸'),
      point('runnerS5b3', '▸'),
    ];
  }
  if (id === 'fintech') {
    return [
      point('runnerS6b1', '+20%'),
      point('runnerS6b2', '−10'),
      point('runnerS6b3', '+15%'),
    ];
  }
  if (id === 'adv') {
    return [
      point('runnerS7b1', '30+'),
      point('runnerS7b2', '300–400%'),
      point('runnerS7b3', '', 'runnerS7m3'),
    ];
  }
  return [];
}

export function posterFrame(): RunnerFrame {
  return {
    layout: 'poster',
    night: 0,
    hudYear: '1996',
    yearKey: '',
    titleKey: 'name',
    roleKey: '',
    captionKey: '',
    points: [],
    shownPoints: 0,
    pulseFirst: false,
    inventory: 0,
    speed: false,
    scroll: 0,
    actors: [...clouds(0, 0), grounded('dino_run', 120, 6)],
  };
}

export function frameAt(elapsed: number): RunnerFrame {
  const time = Math.min(Math.max(elapsed, 0), 56);
  let scene = SCENES[SCENES.length - 1];
  for (const item of SCENES) {
    if (time < item.end) {
      scene = item;
      break;
    }
  }
  const t = time - scene.start;
  const night = nightAt(time);
  const layout: RunnerLayout =
    scene.id === 'finale' ? 'finale' : scene.id === 'inventory' ? 'inventory' : 'split';
  const prefix = {
    microsoft: 'runnerS2',
    imho: 'runnerS3',
    subscribe: 'runnerS4',
    martech: 'runnerS5',
    fintech: 'runnerS6',
    adv: 'runnerS7',
  }[scene.id];
  return {
    layout,
    night,
    hudYear: hudYear(scene.id, t),
    yearKey: prefix ? `${prefix}year` : '',
    titleKey: prefix ? `${prefix}title` : '',
    roleKey: prefix ? `${prefix}role` : '',
    captionKey: scene.id === 'inventory' ? 'runnerS8cap' : prefix ? `${prefix}cap` : '',
    points: scenePoints(scene.id, t),
    shownPoints: layout === 'split' ? shown(t) : 0,
    pulseFirst: scene.id === 'subscribe',
    inventory: scene.id === 'inventory' ? Math.min(1, t / 1.5) : 0,
    speed: scene.id === 'adv',
    scroll: scrollAt(time),
    actors: actorsFor(scene.id, t, scrollAt(time), night),
  };
}
