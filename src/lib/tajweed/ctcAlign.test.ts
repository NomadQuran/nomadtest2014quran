// @ts-ignore
import { describe, expect, test } from 'bun:test';
import { ctcAlign, findMadds, greedyDecode } from './ctcAlign';

describe('ctcAlign', () => {
  test('greedy decode collapses repeats and blanks', () => {
    const inv = new Map([[5, 'ب'], [6, 'ا'], [4, '|']]);
    expect(greedyDecode([0, 5, 5, 0, 6, 4, 5], inv)).toBe('با ب');
  });
  test('alignment gives each token its frames', () => {
    // 3 classes: blank, A(1), B(2). Frames: A A blank B
    const lp = new Float32Array([-9, 0, -9, -9, 0, -9, 0, -9, -9, -9, -9, 0]);
    expect(ctcAlign(lp, 3, [1, 2])).toEqual([[0, 1], [3, 3]]);
  });
  test('madd with maddah sign is a long madd, alif after fatha is natural', () => {
    const kinds = findMadds('الضَّآلِّينَ').map((m) => m.kind);
    expect(kinds).toContain('long');
    expect(findMadds('صِرَاطَ').map((m) => m.kind)).toEqual(['natural']);
  });
});
