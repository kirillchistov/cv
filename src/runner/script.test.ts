import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import { FINALE_AT, frameAt, posterFrame } from './script';
import { spriteSize, type SpriteKind } from './sprites';

const KINDS: SpriteKind[] = [
  'dino_run',
  'dino_jump',
  'dino_duck',
  'cactus',
  'cactus_small',
  'bird',
  'cloud',
  'flag',
  'coin',
];

function keysOf(frame: ReturnType<typeof frameAt>): string[] {
  return [
    frame.yearKey,
    frame.titleKey,
    frame.roleKey,
    frame.captionKey,
    ...frame.points.flatMap((point) => [point.textKey, point.markKey]),
    ...frame.actors.map((actor) => actor.labelKey ?? ''),
  ].filter(Boolean);
}

describe('cv runner', () => {
  it('keeps a sprite for every storyboard piece', () => {
    for (const kind of KINDS) {
      const size = spriteSize(kind);
      expect(size.w).toBeGreaterThan(0);
      expect(size.h).toBeGreaterThan(0);
    }
    expect(spriteSize('coin')).toEqual({ w: 8, h: 8 });
    expect(spriteSize('dino_run').h).toBe(20);
  });

  it('walks the career reel from Microsoft to the finale', () => {
    expect(posterFrame().layout).toBe('poster');
    expect(frameAt(0).titleKey).toBe('runnerS2title');
    expect(frameAt(0).hudYear).toBe('1996');
    expect(frameAt(8).titleKey).toBe('runnerS3title');
    expect(frameAt(9).hudYear).toBe('2000');
    expect(frameAt(15).titleKey).toBe('runnerS4title');
    expect(frameAt(23).titleKey).toBe('runnerS5title');
    expect(frameAt(31).titleKey).toBe('runnerS6title');
    expect(frameAt(31).night).toBe(1);
    expect(frameAt(28).night).toBe(0);
    expect(frameAt(40).titleKey).toBe('runnerS7title');
    expect(frameAt(40).speed).toBe(true);
    expect(frameAt(38).night).toBe(0);
    expect(frameAt(47).layout).toBe('inventory');
    expect(frameAt(FINALE_AT).layout).toBe('finale');
    expect(frameAt(80).layout).toBe('finale');
  });

  it('has copy for every caption in four languages', () => {
    const frames = [posterFrame(), ...[0, 8, 15, 23, 31, 40, 47, 52].map((time) => frameAt(time))];
    for (const frame of frames) {
      for (const key of keysOf(frame)) {
        expect(i18n[key]?.ru, key).toBeTruthy();
        expect(i18n[key]?.en, key).toBeTruthy();
        expect(i18n[key]?.fr, key).toBeTruthy();
        expect(i18n[key]?.es, key).toBeTruthy();
      }
    }
  });
});
