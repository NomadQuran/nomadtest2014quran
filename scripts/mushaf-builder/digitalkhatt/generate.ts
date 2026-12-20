/** Offline Madina shaping. Run: bun scripts/mushaf-builder/digitalkhatt/generate.ts
 * DK_EDITION=old-madina builds Madani 1405 (upstream MushafLayoutType.OldMadinah); the default is New Madina (1421). */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as HB from 'harfbuzzjs';
import { quranText as newMadinaText } from './source/quran_text_madina';
import { quranText as oldMadinaText } from './source/quran_text_old_madinah';
import { analyzeLineForJust, justifyLine, SpaceType } from './engine/justify';
import { HarfBuzzFont, getWidth, shape, type HBFeature } from './engine/harfbuzz';
import { TajweedService, LineType } from './engine/tajweed';
import { isStandaloneBasmala } from './basmala';

const root = import.meta.dir;
const OLD = process.env.DK_EDITION === 'old-madina';
const quranText = OLD ? oldMadinaText : newMadinaText;
// Both editions can be on screen together (Book Settings), so glyph ids are edition-scoped.
const ID = OLD ? 'dko' : 'dk';
const output = process.env.DK_OUTPUT ?? (OLD ? '/tmp/digitalkhatt-old-pages' : '/tmp/digitalkhatt-pages');
mkdirSync(output, { recursive: true });
const W = 17000, M = 400, STEP = 1900, TOP = 3700, H = 36500;
const FONT = W / 16.4; // DigitalKhatt upstream New Madina defaultFontSize.
const scale = FONT / 1000;
const widths = new Map<number, number>(OLD ? [[600*15+9,.84],[602*15+5,.61],[602*15+15,.59],[603*15+10,.68],[604*15+4,.836],[604*15+9,.836],[604*15+14,.717],[604*15+15,.54]] : [[255*15+2,.74],[528*15+9,.6],[534*15+6,.7],[545*15+6,.75],[586*15+1,.81],[593*15+2,.81],[594*15+5,.63],[600*15+10,.75],[602*15+5,.63],[602*15+11,.9],[602*15+15,.53],[603*15+10,.66],[603*15+15,.6],[604*15+4,.55],[604*15+9,.55],[604*15+14,.675],[604*15+15,.5]]);
for (let p=1;p<=2;p++) [.5,.7,.9,1,.9,.7,.4].forEach((r,i)=>widths.set(p*15+i+2,(OLD?.9:.95)*(p===2 && i===0?(OLD?.43:.45):r)));
const pages = quranText.map(p => p.map(text => text.replaceAll('\u0627\u0653','\u0627\u034F\u0653').replaceAll('\u0627\u0654','\u0627\u034F\u0654\u034F').replaceAll('\u0648\u0654','\u0648\u034F\u0654\u034F').replaceAll('\u064A\u0654','\u064A\u034F\u0654\u034F')));
const service = { quranText: pages, getLineInfo: (p:number,l:number) => ({lineType:0,lineWidthRatio:widths.get((p+1)*15+l+1)??1}) };
const isSura = (p:number,l:number) => pages[p][l].startsWith('سُورَةُ');
// Upstream Tajweed tagging runs on the same CGJ-adjusted text that HarfBuzz shapes, so clusters line up.
const tajweedService = new TajweedService();
const tajweedText = { quranText: pages, mushafType: OLD ? 2 : 1, getLineInfo: (p:number,l:number) => ({ lineType: isSura(p,l) ? LineType.Sura : isStandaloneBasmala(pages,p,l) ? LineType.Basmala : LineType.Content, lineWidthRatio: 1 }) };
const bytes = readFileSync(join(root,OLD ? 'fonts/DigitalKhattOldMadina-HB.otf' : 'fonts/DigitalKhattNewMadina-HB.otf'));
const font = new HarfBuzzFont(new HB.Font(new HB.Face(new HB.Blob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength)))));
font.native.setScale(1000,1000);
const spaceWidth = getWidth(' ',font,1000);
let surah = 0, ayah = 1, wordNumber = 0;
const numeric = (s:string) => Number(s.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))));
const selected = process.env.DK_PAGES?.split(',').map(Number);
// Recite words and page verse ranges come from the same walk that numbers the SVG words.
const reciteWords:(number|string)[][][]=[], pageRanges:number[][]=[];
for (let pi=0;pi<pages.length;pi++) {
 const page=pi+1, defs=new Map<number,string>(), lines:string[]=[], headers:{line:number;surah:number}[]=[], counts:Record<string,number>={}, stats:{line:number;features:number;ratio:number}[]=[];
 const tajweed = tajweedService.applyTajweedByPage(tajweedText as never, pi);
 const glyph = (id:number) => { if(!defs.has(id)) defs.set(id,font.glyphToSvgPath(id)); return `${ID}-${page}-${id}`; };
 const pageWords:(number|string)[][]=[];reciteWords.push(pageWords);
 for (let li=0;li<pages[pi].length;li++) {
  const text=pages[pi][li];
  if(text.startsWith('سُورَةُ')) { surah++; ayah=1;wordNumber=0;headers.push({line:li+1,surah}); continue; }
  const bism=isStandaloneBasmala(pages,pi,li);
  const info=analyzeLineForJust(service,pi,li), ratio=widths.get(page*15+li+1)??1;
  const features:HBFeature[] = [...(info.features??[])];
  let spacing=spaceWidth, ayaSpacing=spaceWidth, xScale=1;
  if(bism) features.push({tag:'basm',value:1,start:0,end:-1});
  else {
   const result=justifyLine(info,font,FONT/((W-2*M)*ratio),spaceWidth);
   spacing=result.simpleSpacing;ayaSpacing=result.ayaSpacing;xScale=result.xScale;
   result.fontFeatures.forEach((fs,i)=>fs.forEach(f=>features.push({tag:f.name,value:f.value,start:i,end:i+1})));
   stats.push({line:li+1,features:result.fontFeatures.size,ratio});
  }
  const shaped=shape(text,font,features);
  const total=shaped.reduce((n,g)=>n+(info.spaces.get(g.Cluster)===SpaceType.Aya?ayaSpacing:info.spaces.has(g.Cluster)?spacing:g.XAdvance),0);
  const lineWidth=total*scale*xScale, start=(W-lineWidth)/2, baseline=TOP+li*STEP+STEP*.80;
  const wordData=info.wordInfos.map(w=>{
   const end=w.text.includes('۝');
   const a=ayah;
   if(end) { ayah=numeric(w.text.replace(/[^٠-٩]/g,''))+1;wordNumber=0; }
   else if(!bism) wordNumber++;
   if(!bism && !end) { counts[`${surah}:${a}`]=wordNumber; pageWords.push([surah,a,wordNumber,w.text]); }
   return {surah,ayah:a,word:end?0:wordNumber,end};
  });
  // Walk logical RTL glyph order from the right; custom spaces are identical to upstream.
  let pen=total;
  const groups=new Map<number,{paths:string[];x1:number;x2:number}>();
  for(let gi=shaped.length-1;gi>=0;gi--) {
   const g=shaped[gi], advance=info.spaces.get(g.Cluster)===SpaceType.Aya?ayaSpacing:info.spaces.has(g.Cluster)?spacing:g.XAdvance;
   pen-=advance;
   if(info.spaces.has(g.Cluster)) continue;
   const wi=info.wordInfos.findIndex(w=>g.Cluster>=w.startIndex && g.Cluster<=w.endIndex);
   if(wi<0) throw new Error(`Unmapped glyph ${page}:${li+1}:${g.Cluster}`);
   const group=groups.get(wi)??{paths:[],x1:pen,x2:pen+advance};
   group.x1=Math.min(group.x1,pen);group.x2=Math.max(group.x2,pen+advance);
   const tj = tajweed[li]?.get(text[g.Cluster]==='\u034F' ? g.Cluster+1 : g.Cluster);
   group.paths.push(`<use href="#${glyph(g.GlyphId)}"${tj?` class="tj-dk-${tj}"`:''} transform="translate(${pen+g.XOffset} ${g.YOffset})"/>`);groups.set(wi,group);
  }
  lines.push(`<g data-line="${li+1}" data-kind="${bism?'bismillah':'content'}" transform="translate(${start} ${baseline}) scale(${scale*xScale} ${-scale})">`+Array.from(groups,([wi,g])=>{
   const wd=wordData[wi]; const attrs=bism?'':` data-surah="${wd.surah}" data-aya="${wd.ayah}" data-word="${wd.word}" data-end="${wd.end}"`;
   return `<g${attrs} data-x="${start+g.x1*scale*xScale}" data-y="${TOP+li*STEP}" data-width="${(g.x2-g.x1)*scale*xScale}" data-height="${STEP}">${g.paths.join('')}</g>`;
  }).join('')+'</g>');
 }
 pageRanges.push(pageWords.length?[pageWords[0][0] as number,pageWords[0][1] as number,pageWords.at(-1)![0] as number,pageWords.at(-1)![1] as number]:[]);
 if(selected && !selected.includes(page)) continue;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-engine="digitalkhatt"${OLD?' data-layout="old-madina"':''} data-page="${page}" fill="currentColor"><defs>${Array.from(defs,([id,d])=>`<path id="${ID}-${page}-${id}" d="${d}"/>`).join('')}</defs>${lines.join('')}</svg>`;
 writeFileSync(join(output,`${page}.svg`),svg);
 writeFileSync(join(output,`${page}.json`),JSON.stringify({page,width:W,height:H,headers,counts,stats}));
 console.log(`Shaped page ${page}: ${stats.reduce((n,s)=>n+s.features,0)} per-character features`);
}
if(!selected) {
 writeFileSync(join(output,'recite-words.json'),JSON.stringify(reciteWords));
 writeFileSync(join(output,'page-ranges.json'),JSON.stringify(pageRanges));
}
