export type SpriteKind =
  | 'dino_run'
  | 'dino_jump'
  | 'dino_duck'
  | 'cactus'
  | 'cactus_small'
  | 'bird'
  | 'cloud'
  | 'flag'
  | 'coin';

export const DAY = { bg: '#F7F7F7', ink: '#535353', accent: '#C2410C' };
export const NIGHT = { bg: '#202124', ink: '#E8EAED', accent: '#FB923C' };

const MAPS: Record<SpriteKind, string[]> = {
  dino_run: [
    '...........XXXXXXX..',
    '..........XXXXXXXXX.',
    '.........XXXXXXXXXXX',
    '.........XXwwwXwwwXX',
    '.........XXwkwXwkwXX',
    '..X......XXwwwXwwwXX',
    '.XX......XXXXXXXXXXX',
    '.XXX.....XXXXXXXXXXX',
    'XXX.....XXXXXwXwXwX.',
    'XX.....XXXXXXXXXXX..',
    'XX....XXXXXXooXX....',
    'XXX..XXXXXXXooXX.X..',
    '.XXXXXXXXXXXoooXXX..',
    '.XXXXXXXXXXXoooXX....',
    '..XXXXXXXXXXXoXX....',
    '...XXXXXXXXXXXX.....',
    '....XXXXXXXXXX......',
    '.....XXX...XXX......',
    '.....XX......XX.....',
    '....XXX......XXX....',
  ],
  dino_jump: [
    '...........XXXXXXX..',
    '..........XXXXXXXXX.',
    '.........XXXXXXXXXXX',
    '.........XXwwwXwwwXX',
    '.........XXwkwXwkwXX',
    '..X......XXwwwXwwwXX',
    '.XX......XXXXXXXXXXX',
    '.XXX.....XXXXXXXXXXX',
    'XXX.....XXXXXwXwXwX.',
    'XX.....XXXXXXXXXXX..',
    'XX....XXXXXXooXX....',
    'XXX..XXXXXXXooXX.X..',
    '.XXXXXXXXXXXoooXXX..',
    '.XXXXXXXXXXXoooXX....',
    '..XXXXXXXXXXXoXX....',
    '...XXXXXXXXXXXX.....',
    '....XXXXXXXXXX......',
    '.....XXX..XXX.......',
    '.....XXX..XXX.......',
    '....................',
  ],
  dino_duck: [
    '....................XXXXXX..',
    '..X................XXXXXXXX.',
    '.XXX...XXXXXXXXXX.XXwwXwwXXX',
    'XXX..XXXXXXXXXXXXXXXwkXwkXXX',
    'XX..XXXXXXXXXXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXooXXXXXXXwXwXX.',
    '.XXXXXXXXXXXXoooXXXXXXXXX...',
    '..XXXXXXXXXXXXoXXX..........',
    '....XXX...XXX...............',
    '....XX.....XX...............',
  ],
  cactus: [
    '.....XXX.....',
    '....XXXXX....',
    '....XXXXX....',
    '.X..XXXXX....',
    'XXX.XXXXX..X.',
    'XXX.XXXXX.XXX',
    'XXX.XXXXX.XXX',
    'XXXXXXXXX.XXX',
    '.XXXXXXXXXXXX',
    '....XXXXXXXX.',
    '....XXXXX....',
    '....XXXXX....',
    '....XXXXX....',
    '....XXXXX....',
    '....XXXXX....',
  ],
  cactus_small: [
    '..XXX..',
    '.XXXXX.',
    '.XXXXX.X',
    'XXXXXXXX',
    'XXXXXXX.',
    '.XXXXX..',
    '..XXX...',
    '..XXX...',
    '..XXX...',
  ],
  bird: [
    '....XX.............',
    '....XXX............',
    '..X.XXXX...........',
    '.XXXXXXXX..........',
    'XXXXwXXXXXX.....XXX',
    '....XXXXXXXXXXXXXX.',
    '.....XXXXXXXXXXX...',
    '......XXXXXXX......',
    '..........XXX......',
    '..........XX.......',
  ],
  cloud: [
    '..........XXXXX.........',
    '........XX.....XX.......',
    '...XXXXX.........XXX....',
    '..X..................X..',
    'XX....................XX',
    'XXXXXXXXXXXXXXXXXXXXXXXX',
  ],
  flag: [
    'XXooooooo',
    'XXoooooo.',
    'XXooooooo',
    'XXoooooo.',
    'XX.......',
    'XX.......',
    'XX.......',
    'XX.......',
    'XX.......',
    'XX.......',
    'XX.......',
    'XX.......',
    'XXXX.....',
  ],
  coin: ['..oooo..', '.oooooo.', 'oooXXooo', 'ooXooooo', 'ooXooooo', 'oooXXooo', '.oooooo.', '..oooo..'],
};

type Ink = 'X' | 'w' | 'k' | 'o';

interface Cell {
  x: number;
  y: number;
  w: number;
  ink: Ink;
}

interface Compiled {
  w: number;
  h: number;
  cells: Cell[];
}

function compile(rows: string[]): Compiled {
  const w = Math.max(...rows.map((row) => row.length));
  const cells: Cell[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || (ch !== 'X' && ch !== 'w' && ch !== 'k' && ch !== 'o')) {
        x += 1;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === ch) end += 1;
      cells.push({ x, y, w: end - x, ink: ch });
      x = end;
    }
  });
  return { w, h: rows.length, cells };
}

const COMPILED = Object.fromEntries(
  (Object.keys(MAPS) as SpriteKind[]).map((kind) => [kind, compile(MAPS[kind])]),
) as Record<SpriteKind, Compiled>;

export function spriteSize(kind: SpriteKind): { w: number; h: number } {
  const sprite = COMPILED[kind];
  return { w: sprite.w, h: sprite.h };
}

function hexChannels(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

export function mixHex(from: string, to: string, t: number): string {
  const u = Math.min(1, Math.max(0, t));
  const a = hexChannels(from);
  const b = hexChannels(to);
  const channels = a.map((value, index) => Math.round(value + (b[index] - value) * u));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

const DAY_INK: Record<Ink, string> = { X: DAY.ink, w: DAY.bg, k: '#202124', o: DAY.accent };
const NIGHT_INK: Record<Ink, string> = { X: NIGHT.ink, w: NIGHT.bg, k: NIGHT.ink, o: NIGHT.accent };

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  kind: SpriteKind,
  x: number,
  y: number,
  scale: number,
  night: number,
): void {
  const sprite = COMPILED[kind];
  for (const cell of sprite.cells) {
    ctx.fillStyle = mixHex(DAY_INK[cell.ink], NIGHT_INK[cell.ink], night);
    ctx.fillRect(x + cell.x * scale, y + cell.y * scale, cell.w * scale, scale);
  }
}
