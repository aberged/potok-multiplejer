import { describe, expect, it } from 'vitest';
import { keys, toCyrillic, translator } from './i18n';

describe('words', () => {
  it('has the same keys in Serbian and English', () => {
    expect([...keys.en].sort()).toEqual([...keys.sr].sort());
  });

  it('writes Cyrillic from the Latin, keeping placeholders', () => {
    expect(toCyrillic('Četiri u nizu')).toBe('Четири у низу');
    expect(toCyrillic('Na potezu: {name}')).toBe('На потезу: {name}');
    expect(toCyrillic('Ljuljaška i njiva, džep')).toBe('Љуљашка и њива, џеп');
    expect(translator('sr-Cyrl')('gameBs')).toBe('Потапање подморница');
  });

  it('fills placeholders and chooses plurals', () => {
    const t = translator('sr');
    expect(t('statusTurnOf', { name: 'ana' })).toBe('Na potezu: ana');
    expect([1, 2, 5, 11, 21, 22].map((n) => t.plural('moves', n))).toEqual([
      '1 potez',
      '2 poteza',
      '5 poteza',
      '11 poteza',
      '21 potez',
      '22 poteza',
    ]);
    expect(translator('en').plural('moves', 1)).toBe('1 move');
  });
});
