import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import * as HB from 'harfbuzzjs';
import { quranText } from '../source/quran_text_madina';
import { analyzeLineForJust, justifyLine } from './justify';
import { HarfBuzzFont, getWidth, type HBFeature } from './harfbuzz';

describe('New Madina authentic elongation', () => {
  test('all 604 source pages exist and page 604 keeps its three surahs and final ayah', () => {
    expect(quranText.length).toBe(604);
    expect(quranText[603].length).toBe(15);
    expect(quranText[603].filter(line => line.startsWith('سُورَةُ')).length).toBe(3);
    expect(quranText[603][14]).toContain('۝٦');
  });
  test('page 604 final line stretches internal glyphs rather than only adding word gaps', () => {
    const bytes = readFileSync(new URL('../fonts/DigitalKhattNewMadina-HB.otf', import.meta.url));
    const native = new HB.Font(new HB.Face(new HB.Blob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))));
    native.setScale(1000, 1000);
    const font = new HarfBuzzFont(native);
    const service = { quranText, getLineInfo: () => ({ lineType: 0, lineWidthRatio: .5 }) };
    const info = analyzeLineForJust(service, 603, 14);
    const result = justifyLine(info, font, (17000 / 16.4) / (16200 * .5), getWidth(' ', font, 1000));
    const features: HBFeature[] = [];
    result.fontFeatures.forEach((fs, i) => fs.forEach(f => features.push({ tag: f.name, value: f.value, start: i, end: i + 1 })));
    expect(features.length).toBeGreaterThan(0);
    expect(getWidth(info.lineText, font, 1000, features)).toBeGreaterThan(getWidth(info.lineText, font, 1000));
  });
});