#!/usr/bin/env python3
"""
Offline Mushaf page builder (Path A: pre-composed semantic SVG pages).

Fetches per-word layout + Tajweed tags from the Quran.com QDC API, shapes every
word with HarfBuzz using an edition font, and writes one SVG per page:

  <g data-surah data-aya data-line-number data-type="text|aya-mark|surah-name|bismillah"
     data-word-index-in-ayah>  ...  <use href="#gN" class="tj tj-<rule>"/>

Glyph outlines live once in <defs>; the app colours Tajweed with CSS on .tj-*
classes, hides words for Hide & Reveal, and hit-tests ayahs via data attributes.

Usage:
  python -m pip install -r scripts/mushaf-builder/requirements.txt
  python scripts/mushaf-builder/generate_mushaf_svg.py --edition madani_1421 \
      --font public/fonts/KFGQPC-HAFS.otf --out /tmp/m1421/svg [--pages 1-604]
Then upload <out>/NNN.svg to R2 under mushaf/svg/<folder>/v1/ (gzip, immutable cache)
and register the folder in src/lib/mushafSvg.ts (EDITION_PATH).

Editions: set the QDC mushaf id in EDITIONS below. 1421 = 16 (QPC Hafs w/ Tajweed).
For 1405 / 1441 / IndoPak, add the matching mushaf id, font and page count.
"""
import argparse, json, os, re, sys, time
from concurrent.futures import ThreadPoolExecutor
import requests
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

EDITIONS = {
    'madani_1421': {'mushaf': 16, 'pages': 604, 'lines': 15},
    # 'madani_1405': {'mushaf': ?, 'pages': 604, 'lines': 15},
    # 'indopak_15':  {'mushaf': ?, 'pages': 610, 'lines': 15},
}
API = 'https://api.qurancdn.com/api/qdc'
VB_W, VB_H = 400, 620
INNER = (14.0, 45.5, 386.0, 612.5)  # x1, y1, x2, y2 (read by cropFromSvg)
RULE_RE = re.compile(r'<rule class=([a-z_]+)>(.*?)</rule>', re.S)


def fetch_page(edition, p, cache_dir):
    path = os.path.join(cache_dir, f'{p:03d}.json')
    if os.path.exists(path):
        return json.load(open(path, encoding='utf-8'))
    url = (f'{API}/verses/by_page/{p}?words=true&per_page=300&mushaf={EDITIONS[edition]["mushaf"]}'
           '&word_fields=text_uthmani_tajweed,line_number,char_type_name')
    for i in range(5):
        try:
            r = requests.get(url, timeout=30); r.raise_for_status()
            d = r.json(); json.dump(d, open(path, 'w', encoding='utf-8'), ensure_ascii=False)
            return d
        except Exception:
            time.sleep(1 + i)
    raise RuntimeError(f'page {p} fetch failed')


def chapter_names():
    d = requests.get(f'{API}/chapters?language=ar', timeout=30).json()['chapters']
    return {c['id']: c['name_arabic'] for c in d}


def split_rules(tagged):
    """Returns (plain_text, [rule or None per character])."""
    out, rules, pos = [], [], 0
    for m in RULE_RE.finditer(tagged):
        pre = re.sub(r'<[^>]+>', '', tagged[pos:m.start()])
        out.append(pre); rules += [None] * len(pre)
        body = re.sub(r'<[^>]+>', '', m.group(2))
        out.append(body); rules += [m.group(1)] * len(body)
        pos = m.end()
    tail = re.sub(r'<[^>]+>', '', tagged[pos:])
    out.append(tail); rules += [None] * len(tail)
    return ''.join(out), rules


class Shaper:
    def __init__(self, font_path):
        blob = hb.Blob.from_file_path(font_path)
        self.font = hb.Font(hb.Face(blob))
        self.tt = TTFont(font_path)
        self.upem = self.tt['head'].unitsPerEm
        self.gs = self.tt.getGlyphSet()
        self.order = self.tt.getGlyphOrder()
        self.ids = {}  # glyph name -> defs id
        self.paths = {}

    def glyph_ref(self, gid):
        name = self.order[gid]
        if name not in self.ids:
            pen = SVGPathPen(self.gs)
            self.gs[name].draw(pen)
            d = pen.getCommands()
            self.ids[name] = f'g{len(self.ids)}'
            self.paths[name] = d
        return self.ids[name], bool(self.paths[name])

    def bounds(self, glyphs):
        xs, ys = [], []
        for gid, _, gx, gy in glyphs:
            bp = BoundsPen(self.gs); self.gs[self.order[gid]].draw(bp)
            if bp.bounds:
                a, b, c, d = bp.bounds; xs += [a + gx, c + gx]; ys += [b + gy, d + gy]
        return (min(xs), min(ys), max(xs), max(ys)) if xs else (0, 0, 0, 0)

    def shape(self, text):
        buf = hb.Buffer()
        buf.add_codepoints([ord(c) for c in text])
        buf.cluster_level = hb.BufferClusterLevel.MONOTONE_CHARACTERS
        buf.direction, buf.script, buf.language = 'rtl', 'Arab', 'ar'
        hb.shape(self.font, buf, {})
        glyphs, x = [], 0
        for info, p in zip(buf.glyph_infos, buf.glyph_positions):
            glyphs.append((info.codepoint, info.cluster, x + p.x_offset, p.y_offset))
            x += p.x_advance
        return glyphs, x  # x positions in font units, LTR visual order


def page_lines(data):
    lines = {}
    for v in data['verses']:
        s, a = map(int, v['verse_key'].split(':'))
        for w in v['words']:
            lines.setdefault(w['line_number'], []).append((s, a, w))
    return lines


def build_page(sh, edition, p, data, names):
    nlines = EDITIONS[edition]['lines']
    lines = page_lines(data)
    x1, y1, x2, y2 = INNER
    lh = (y2 - y1) / nlines
    # Surah openings: empty line slots right before an ayah-1 line get title + bismillah.
    extra = {}
    for ln, ws in lines.items():
        s, a, w = ws[0]
        if a == 1 and w['position'] == 1:
            free = [l for l in range(ln - 1, 0, -1) if l not in lines and l not in extra][:2]
            if s not in (1, 9) and free:
                extra[free[0]] = ('bismillah', s)
                if len(free) > 1: extra[free[1]] = ('surah-name', s)
            elif free:
                extra[free[0]] = ('surah-name', s)
    shaped = {}
    for ln, ws in lines.items():
        items = []
        for s, a, w in ws:
            if w['char_type_name'] == 'end':
                txt, rules = '\u06DD', re.sub(r'<[^>]+>', '', w['text'])  # rules slot carries the digits
                kind = 'aya-mark'
            else:
                txt, rules = split_rules(w.get('text_uthmani_tajweed') or w['text'])
                kind = 'text'
            g, adv = sh.shape(txt)
            items.append((s, a, w['position'], kind, g, adv, rules))
        shaped[ln] = items
    widths = [sum(i[5] for i in it) for it in shaped.values()]
    target = x2 - x1
    nat = sorted(widths)[int(len(widths) * 0.9) - 1] if widths else 1
    space_u = sh.upem * 0.25
    scale = target / (nat + space_u * 8)
    out = [f'<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VB_W} {VB_H}" data-edition="{edition}" data-page="{p}">']
    body = [f'<g id="md-page-inner" data-rect="{x1:.2f},{y1:.2f},{x2:.2f},{y2:.2f}" fill="currentColor">']
    wid = 0

    def word_svg(g, rules, s):
        parts = [f'<g transform="scale({s:.6f} -{s:.6f})">']
        for gid, cl, gx, gy in g:
            ref, ink = sh.glyph_ref(gid)
            if not ink: continue
            r = rules[cl] if rules and cl < len(rules) else None
            cls = f' class="tj tj-{r}"' if r else ''
            parts.append(f'<use href="#{ref}"{cls} x="{gx}" y="{gy}"/>')
        parts.append('</g>')
        return ''.join(parts)

    for ln in range(1, nlines + 1):
        base = y1 + lh * (ln - 0.5) + lh * 0.18
        if ln in extra:
            kind, s = extra[ln]
            txt = f'سُورَةُ {names[s]}' if kind == 'surah-name' else 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ'
            g, adv = sh.shape(txt)
            sc = scale * (0.8 if kind == 'surah-name' else 1)
            x = x1 + (target - adv * sc) / 2
            body.append(f'<g id="md-line-{ln}" data-type="{kind}" data-surah="{s:03d}" transform="translate({x:.2f} {base:.2f})">{word_svg(g, None, sc)}</g>')
            continue
        items = shaped.get(ln)
        if not items: continue
        total = sum(i[5] for i in items)
        gaps = max(len(items) - 1, 1)
        short = p <= 2 or total * scale < target * 0.8
        gap = space_u * scale if short else (target - total * scale) / gaps
        line_w = total * scale + gap * (len(items) - 1)
        x = x2 - (target - line_w) / 2 if short else x2  # RTL: start at right edge
        body.append(f'<g id="md-line-{ln}" data-type="text">')
        for s, a, pos, kind, g, adv, rules in items:
            w = adv * scale
            x -= w
            attrs = f'data-surah="{s:03d}" data-aya="{a:03d}" data-line-number="{ln}" data-type="{kind}"'
            if kind == 'text':
                wid += 1
                body.append(f'<g id="md-word-{wid}" {attrs} data-word-index-in-ayah="{pos}" transform="translate({x:.2f} {base:.2f})">{word_svg(g, rules, scale)}</g>')
            else:
                # Ring ornament stays visible; the digits sit in md-number-* so Hide & Reveal can hide them.
                dg, dadv = sh.shape(rules)
                ds = scale * 0.5
                rx1, ry1, rx2, ry2 = sh.bounds(g)
                nx1, ny1, nx2, ny2 = sh.bounds(dg)
                dx = (rx1 + rx2) / 2 * scale - (nx1 + nx2) / 2 * ds
                dy = -((ry1 + ry2) / 2 * scale - (ny1 + ny2) / 2 * ds)  # SVG y grows downward
                body.append(f'<g {attrs} transform="translate({x:.2f} {base:.2f})">{word_svg(g, None, scale)}'
                            f'<g id="md-number-{s}-{a}" transform="translate({dx:.2f} {dy:.2f})">{word_svg(dg, None, ds)}</g></g>')
            x -= gap
        body.append('</g>')
    body.append('</g>')
    used = {n for n in sh.ids if f'href="#{sh.ids[n]}"' in ''.join(body)}
    defs = ''.join(f'<path id="{sh.ids[n]}" d="{sh.paths[n]}"/>' for n in used if sh.paths[n])
    return ''.join(out) + f'<defs>{defs}</defs>' + ''.join(body) + '</svg>', wid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--edition', default='madani_1421', choices=list(EDITIONS))
    ap.add_argument('--font', default='public/fonts/KFGQPC-HAFS.otf')
    ap.add_argument('--out', required=True)
    ap.add_argument('--pages', default=None, help='e.g. 1-604 or 3,50')
    a = ap.parse_args()
    total = EDITIONS[a.edition]['pages']
    if a.pages:
        pages = []
        for part in a.pages.split(','):
            lo, _, hi = part.partition('-'); pages += range(int(lo), int(hi or lo) + 1)
    else:
        pages = range(1, total + 1)
    cache = os.path.join(a.out, '_data'); os.makedirs(cache, exist_ok=True)
    with ThreadPoolExecutor(8) as ex:
        datas = dict(zip(pages, ex.map(lambda p: fetch_page(a.edition, p, cache), pages)))
    names = chapter_names()
    sh = Shaper(a.font)
    for p in pages:
        svg, n = build_page(sh, a.edition, p, datas[p], names)
        expected = sum(1 for v in datas[p]['verses'] for w in v['words'] if w['char_type_name'] == 'word')
        if n != expected:
            print(f'WARN page {p}: {n} words drawn, {expected} expected', file=sys.stderr)
        open(os.path.join(a.out, f'{p:03d}.svg'), 'w', encoding='utf-8').write(svg)
        print(f'page {p:03d}: {n} words, {len(svg)//1024} KB')


if __name__ == '__main__':
    main()
