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

function drift(base: number, scroll: number, factor: number): number {
  const period = 1200;
  const x = base - scroll * factor;
  return ((x % period) + period) % period - 120;
}

function clouds(scroll: number, night: number): Actor[] {
  if (night > 0.85) return [];
  const alpha = 0.4 * (1 - night);
  return [
    { kind: 'cloud', x: drift(640, scroll, 0.15), y: 22, scale: 4, alpha },
    { kind: 'cloud', x: drift(200, scroll, 0.1), y: 36, scale: 3, alpha },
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

const DINO_X = 156;
const BODY_R = DINO_X + 108;
const LEAD = 132;

interface Hazard {
  kind: 'cactus' | 'cactus_small' | 'bird';
  worldX: number;
  labelKey?: string;
  labelText?: string;
}

function buildTrack(): Hazard[] {
  const list: Hazard[] = [];
  let x = 680;
  let index = 0;
  while (x < 7000) {
    const progress = Math.min(1, index / 18);
    const gap = Math.round(520 - progress * 230);
    const bird = index >= 4 && index % 5 === 4;
    const small = !bird && index % 4 === 3;
    list.push({ kind: bird ? 'bird' : small ? 'cactus_small' : 'cactus', worldX: x });
    if (!bird && progress > 0.5 && index % 8 === 7) {
      list.push({ kind: 'cactus_small', worldX: x + 84 });
      x += 84;
    }
    x += gap;
    index += 1;
  }
  return list;
}

const TRACK = buildTrack();

function stamp(worldX: number, kind: Hazard['kind'], patch: Pick<Hazard, 'labelKey' | 'labelText'>): void {
  const pool = TRACK.filter((item) => item.kind === kind);
  if (!pool.length) return;
  const host = pool.reduce((best, item) =>
    Math.abs(item.worldX - worldX) < Math.abs(best.worldX - worldX) ? item : best,
  );
  if (Math.abs(host.worldX - worldX) > 280) return;
  if (patch.labelKey) host.labelKey = patch.labelKey;
  if (patch.labelText) host.labelText = patch.labelText;
}

stamp(980, 'cactus', { labelKey: 'runnerS2obs' });
stamp(1680, 'cactus', { labelKey: 'runnerMarket' });
stamp(2500, 'bird', { labelText: 'CAC' });
stamp(2850, 'bird', { labelText: 'CPA' });
stamp(3250, 'cactus', { labelText: 'ROAS' });
stamp(3900, 'cactus', { labelKey: 'runnerChurn' });
stamp(4550, 'cactus', { labelText: 'HADI' });
stamp(5050, 'bird', { labelText: 'CVM' });

interface Placed extends Hazard {
  x: number;
  left: number;
  right: number;
  scale: number;
}

function placeHazards(scroll: number): Placed[] {
  return TRACK.map((hazard) => {
    const scale = hazard.kind === 'bird' ? 5 : 6;
    const width = spriteSize(hazard.kind).w * scale;
    const x = hazard.worldX - scroll;
    return { ...hazard, x, left: x, right: x + width, scale };
  }).filter((hazard) => hazard.right > -40 && hazard.left < WORLD_W + 40);
}

function dinoPose(hazards: Placed[]): { kind: SpriteKind; lift: number } {
  const tail = DINO_X - 8;
  const close = hazards.filter((hazard) => hazard.right > tail && hazard.left < BODY_R + LEAD);
  const birds = close.filter((hazard) => hazard.kind === 'bird').sort((a, b) => a.left - b.left);
  const grounds = close.filter((hazard) => hazard.kind !== 'bird').sort((a, b) => a.left - b.left);
  const bird = birds[0];
  const ground = grounds[0];
  if (bird && (!ground || bird.left <= ground.left)) return { kind: 'dino_duck', lift: 0 };
  if (!ground) return { kind: 'dino_run', lift: 0 };
  const cluster = grounds.filter((hazard) => hazard.left < ground.left + 150);
  const last = cluster[cluster.length - 1];
  const width = last.right - ground.left;
  let lift = 128;
  if (ground.left > BODY_R) {
    const rise = (BODY_R + LEAD - ground.left) / LEAD;
    lift = Math.sin(Math.min(1, Math.max(0, rise)) * (Math.PI / 2)) * 128;
  } else if (ground.left < tail - width) {
    lift = 0;
  }
  return { kind: lift > 8 ? 'dino_jump' : 'dino_run', lift };
}

function point(textKey: string, mark: string, markKey = ''): Point {
  return { textKey, mark, markKey };
}

function coinAt(worldX: number, scroll: number, lift: number, labelText?: string, labelKey?: string): Actor | null {
  const actor = grounded('coin', worldX - scroll, 5, lift);
  if (actor.x < -50 || actor.x > WORLD_W + 20) return null;
  if (labelText) actor.labelText = labelText;
  if (labelKey) actor.labelKey = labelKey;
  return actor;
}

function actorsFor(id: string, t: number, scroll: number): Actor[] {
  if (id === 'finale') {
    return [...clouds(0, 0), grounded('cactus_small', 820, 6), grounded('dino_run', DINO_X, 6)];
  }
  const sky = clouds(scroll, 0);
  const hazards = placeHazards(scroll);
  const actors: Actor[] = [...sky];
  const flagX = 70 - scroll;
  if (flagX > -60 && flagX < WORLD_W) {
    const flag = grounded('flag', flagX, 5);
    flag.labelKey = 'runnerS2flag';
    actors.push(flag);
  }
  for (const hazard of hazards) {
    const actor =
      hazard.kind === 'bird'
        ? { kind: hazard.kind, x: hazard.x, y: 318, scale: hazard.scale }
        : grounded(hazard.kind, hazard.x, hazard.scale);
    if (hazard.labelKey) actor.labelKey = hazard.labelKey;
    if (hazard.labelText) actor.labelText = hazard.labelText;
    actors.push(actor);
  }
  const coins =
    id === 'subscribe'
      ? [
          coinAt(1760, scroll, 96, 'ATL'),
          coinAt(1960, scroll, 132, 'BTL'),
          coinAt(2160, scroll, 84, 'TTL'),
        ]
      : id === 'inventory'
        ? [
            coinAt(5480, scroll, 78),
            coinAt(5560, scroll, 78),
            coinAt(5640, scroll, 78, undefined, 'runnerTrain'),
          ].map((coin) => {
            if (!coin) return null;
            coin.alpha = t < 2 ? 1 : Math.max(0, 1 - (t - 2));
            return coin;
          })
        : [];
  for (const coin of coins) if (coin) actors.push(coin);
  const pose = dinoPose(hazards);
  actors.push(grounded(pose.kind, DINO_X, 6, pose.lift));
  return actors;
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
    night: 0,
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
    actors: actorsFor(scene.id, t, scrollAt(time)),
  };
}
