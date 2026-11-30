// API bridge for the original MIT DigitalKhatt justification engine.
import * as HB from 'harfbuzzjs';
export interface HBFeature { tag: string; value: number; start: number; end: number }
export class HarfBuzzFont {
  constructor(public native: HB.Font, public unitsPerEM = 1000) {}
  glyphToSvgPath(id: number) { return this.native.glyphToPath(id); }
}
export const hb = { arabLanguage: 'ar', arabScript: 'Arab' };
export class HarfBuzzBuffer {
  private buffer = new HB.Buffer();
  setDirection(_direction: string) { this.buffer.setDirection(HB.Direction.RTL); }
  setLanguage(language: string) { this.buffer.setLanguage(language); }
  setScript(script: string) { this.buffer.setScript(script); }
  setClusterLevel(level: number) { this.buffer.setClusterLevel(level); }
  addText(text: string) { this.buffer.addText(text); }
  shape(font: HarfBuzzFont, features?: HBFeature[] | null) {
    HB.shape(font.native, this.buffer, features?.map(f => new HB.Feature(f.tag, f.value, f.start, f.end < 0 ? HB.Feature.GLOBAL_END : f.end)));
    return this.json();
  }
  json() {
    const positions = this.buffer.getGlyphPositions();
    return this.buffer.getGlyphInfos().map((g, i) => ({ GlyphId: g.codepoint, Cluster: g.cluster, XAdvance: positions[i].xAdvance, YAdvance: positions[i].yAdvance, XOffset: positions[i].xOffset, YOffset: positions[i].yOffset }));
  }
  destroy() { /* HarfBuzz v1 uses automatic finalization. */ }
}
export function shape(text: string, font: HarfBuzzFont, features?: HBFeature[] | null) {
  const buffer = new HarfBuzzBuffer();
  buffer.setDirection('rtl'); buffer.setLanguage('ar'); buffer.setScript('Arab'); buffer.setClusterLevel(1); buffer.addText(text);
  return buffer.shape(font, features);
}
export function getWidth(text: string, font: HarfBuzzFont, size: number, features?: HBFeature[] | null) {
  return shape(text, font, features).reduce((sum, g) => sum + g.XAdvance, 0) * size / font.unitsPerEM;
}
