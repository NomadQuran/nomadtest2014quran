import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, ChevronLeft, ChevronRight, Loader2, Shield, Split, X, Check, Magnet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useProfile } from '@/context/ProfileContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { toast } from 'sonner';
import Header from '@/components/layout/Header';

type MushafVariant = 'classic' | 'madani' | 'tajweed';

interface Annotation {
  id: string;
  variant: MushafVariant;
  page: number;
  surah: number;
  ayah: number;
  x: number; y: number; width: number; height: number;
}

const TOTAL_PAGES = 604;

const pageUrl = (n: number, variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed':
      return `https://cdn.jsdelivr.net/gh/jahedev/tajweed-quran-pages@master/hafs/tajweed-${String(n).padStart(3, '0')}.jpg`;
    case 'madani':
      return `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/hafs-wasat/${n}.jpg`;
    case 'classic':
    default:
      return `https://cdn.jsdelivr.net/gh/Five-Prayers/quran-pages@main/quran_pages/${n}.png`;
  }
};

const aspectRatioFor = (variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed': return '1792 / 2560';
    case 'madani': return '807 / 1205';
    case 'classic':
    default: return '1280 / 2071';
  }
};

type EditMode = 'draw' | 'edit';
type DragKind = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

// Fixed annotation height (percentage of page height). Matches the viewer's
// ANNOTATION_BOX_HEIGHT so what you draw is what users tap.
const ANNOTATION_BOX_HEIGHT = 4;


const MushafAnnotatorPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useProfile();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  const [variant, setVariant] = useState<MushafVariant>('classic');
  const [page, setPage] = useState<number>(1);
  const [surah, setSurah] = useState<string>('1');
  const [ayah, setAyah] = useState<string>('1');
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<EditMode>('draw');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [dragging, setDragging] = useState(false);
  const [snap, setSnap] = useState<boolean>(() => localStorage.getItem('mushaf-annot-snap') !== '0');
  const [snapThreshold, setSnapThreshold] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem('mushaf-annot-snap-threshold') || '1.2');
    return Number.isFinite(v) ? v : 1.2;
  });
  useEffect(() => { localStorage.setItem('mushaf-annot-snap', snap ? '1' : '0'); }, [snap]);
  useEffect(() => { localStorage.setItem('mushaf-annot-snap-threshold', String(snapThreshold)); }, [snapThreshold]);

  const imgRef = useRef<HTMLDivElement>(null);

  // draw state (draw mode only)
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);

  // drag/resize state (edit mode)
  const dragRef = useRef<{
    id: string;
    kind: DragKind;
    startPos: { x: number; y: number };
    original: Annotation;
  } | null>(null);

  // Verify admin
  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    supabase.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  const fetchAnnotations = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('mushaf_annotations')
      .select('*')
      .eq('variant', variant)
      .eq('page', page)
      .order('surah').order('ayah');
    if (error) { toast.error('Failed to load annotations'); }
    setAnnotations((data as Annotation[]) || []);
    setDirtyIds(new Set());
    setSelectedId(null);
    setLoading(false);
  }, [variant, page]);

  useEffect(() => { fetchAnnotations(); }, [fetchAnnotations]);

  const localPos = (clientX: number, clientY: number) => {
    const rect = imgRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  // ── DRAW MODE ─────────────────────────────
  const onCanvasPointerDown = (e: React.PointerEvent) => {
    if (mode !== 'draw') return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = localPos(e.clientX, e.clientY);
    setDrawStart(p); setDrawCurrent(p);
  };
  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (mode !== 'draw' || !drawStart) return;
    setDrawCurrent(localPos(e.clientX, e.clientY));
  };
  const onCanvasPointerUp = async (e: React.PointerEvent) => {
    if (mode !== 'draw') return;
    if (!drawStart || !drawCurrent) { setDrawStart(null); setDrawCurrent(null); return; }
    let x = Math.min(drawStart.x, drawCurrent.x);
    let right = Math.max(drawStart.x, drawCurrent.x);
    // Height snaps to whole "lines" of ANNOTATION_BOX_HEIGHT. A short horizontal
    // stroke = 1 line; a taller stroke covers 2, 3, … lines for multi-line ayahs.
    const vertSpan = Math.abs(drawStart.y - drawCurrent.y);
    const lines = Math.max(1, Math.round(vertSpan / ANNOTATION_BOX_HEIGHT) || 1);
    const height = Math.min(100, lines * ANNOTATION_BOX_HEIGHT);
    const centerY = (drawStart.y + drawCurrent.y) / 2;
    let y = Math.max(0, Math.min(100 - height, centerY - height / 2));
    let bot = y + height;
    setDrawStart(null); setDrawCurrent(null);
    if (right - x < 1) return;


    // Snap the new rect's horizontal edges to nearby edges of existing annotations.
    if (snap) {
      const xs = new Set<number>([0, 100]);
      for (const a of annotations) {
        xs.add(a.x); xs.add(a.x + a.width);
      }
      const sn = (v: number, cs: Iterable<number>) => {
        let best = v, bestD = snapThreshold;
        for (const c of cs) { const d = Math.abs(c - v); if (d < bestD) { bestD = d; best = c; } }
        return best;
      };
      x = sn(x, xs); right = sn(right, xs);
    }
    const width = right - x;
    if (width < 1) return;


    if (overlapsAny({ x, y, width, height })) {
      toast.error('Overlaps an existing ayah box');
      return;
    }

    const sNum = parseInt(surah, 10);
    const aNum = parseInt(ayah, 10);
    if (!sNum || !aNum) { toast.error('Enter valid surah/ayah first'); return; }

    const { data, error } = await supabase.from('mushaf_annotations').insert({
      variant, page, surah: sNum, ayah: aNum,
      x, y, width, height, created_by: user?.id,
    }).select().single();
    if (error) { toast.error(error.message); return; }
    setAnnotations((prev) => [...prev, data as Annotation]);
    toast.success(`Saved ${sNum}:${aNum}`);
    setAyah(String(aNum + 1));
  };


  // ── EDIT MODE: move/resize ─────────────────
  const beginEdit = (e: React.PointerEvent, ann: Annotation, kind: DragKind) => {
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedId(ann.id);
    setDragging(true);
    dragRef.current = {
      id: ann.id,
      kind,
      startPos: localPos(e.clientX, e.clientY),
      original: { ...ann },
    };
  };

  // Snap helpers: candidate edge values collected from other annotations on this page,
  // plus page boundaries. Returns closest candidate within threshold, else original value.
  const getSnapTargets = (excludeId: string) => {
    const xs = new Set<number>([0, 100]);
    const ys = new Set<number>([0, 100]);
    for (const a of annotations) {
      if (a.id === excludeId) continue;
      xs.add(a.x); xs.add(a.x + a.width);
      ys.add(a.y); ys.add(a.y + a.height);
    }
    return { xs: [...xs], ys: [...ys] };
  };
  const snapTo = (val: number, candidates: number[]) => {
    if (!snap) return val;
    let best = val; let bestD = snapThreshold;
    for (const c of candidates) {
      const d = Math.abs(c - val);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  };

  // Overlap check — treats touching edges as OK, only actual overlap is rejected.
  const rectsOverlap = (
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number },
  ) => {
    const EPS = 0.05;
    return (
      a.x + a.width  > b.x + EPS &&
      b.x + b.width  > a.x + EPS &&
      a.y + a.height > b.y + EPS &&
      b.y + b.height > a.y + EPS
    );
  };
  const overlapsAny = (
    rect: { x: number; y: number; width: number; height: number },
    excludeId?: string,
  ) => annotations.some((a) => a.id !== excludeId && rectsOverlap(rect, a));

  const onEditPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const cur = localPos(e.clientX, e.clientY);
    const dx = cur.x - d.startPos.x;
    const dy = cur.y - d.startPos.y;
    const { xs, ys } = getSnapTargets(d.id);
    const o = d.original;
    let x = o.x, y = o.y, width = o.width, height = o.height;
    switch (d.kind) {
      case 'move': {
        x = Math.max(0, Math.min(100 - o.width, o.x + dx));
        y = Math.max(0, Math.min(100 - o.height, o.y + dy));
        const leftSnap = snapTo(x, xs);
        const rightSnap = snapTo(x + o.width, xs) - o.width;
        x = Math.abs(leftSnap - x) <= Math.abs(rightSnap - x) ? leftSnap : rightSnap;
        const topSnap = snapTo(y, ys);
        const botSnap = snapTo(y + o.height, ys) - o.height;
        y = Math.abs(topSnap - y) <= Math.abs(botSnap - y) ? topSnap : botSnap;
        x = Math.max(0, Math.min(100 - o.width, x));
        y = Math.max(0, Math.min(100 - o.height, y));
        break;
      }
      case 'e': {
        const right = Math.max(o.x + 1, Math.min(100, o.x + o.width + dx));
        width = Math.max(1, Math.min(100 - o.x, snapTo(right, xs) - o.x));
        break;
      }
      case 'w': {
        const left = Math.max(0, Math.min(o.x + o.width - 1, o.x + dx));
        x = Math.max(0, Math.min(o.x + o.width - 1, snapTo(left, xs)));
        width = o.width + (o.x - x);
        break;
      }
      case 's': {
        const bot = Math.max(o.y + 1, Math.min(100, o.y + o.height + dy));
        height = Math.max(1, Math.min(100 - o.y, snapTo(bot, ys) - o.y));
        break;
      }
      case 'n': {
        const top = Math.max(0, Math.min(o.y + o.height - 1, o.y + dy));
        y = Math.max(0, Math.min(o.y + o.height - 1, snapTo(top, ys)));
        height = o.height + (o.y - y);
        break;
      }
      case 'se': {
        const right = Math.max(o.x + 1, Math.min(100, o.x + o.width + dx));
        const bot = Math.max(o.y + 1, Math.min(100, o.y + o.height + dy));
        width = Math.max(1, Math.min(100 - o.x, snapTo(right, xs) - o.x));
        height = Math.max(1, Math.min(100 - o.y, snapTo(bot, ys) - o.y));
        break;
      }
      case 'ne': {
        const right = Math.max(o.x + 1, Math.min(100, o.x + o.width + dx));
        const top = Math.max(0, Math.min(o.y + o.height - 1, o.y + dy));
        width = Math.max(1, Math.min(100 - o.x, snapTo(right, xs) - o.x));
        y = Math.max(0, Math.min(o.y + o.height - 1, snapTo(top, ys)));
        height = o.height + (o.y - y);
        break;
      }
      case 'sw': {
        const left = Math.max(0, Math.min(o.x + o.width - 1, o.x + dx));
        const bot = Math.max(o.y + 1, Math.min(100, o.y + o.height + dy));
        x = Math.max(0, Math.min(o.x + o.width - 1, snapTo(left, xs)));
        width = o.width + (o.x - x);
        height = Math.max(1, Math.min(100 - o.y, snapTo(bot, ys) - o.y));
        break;
      }
      case 'nw': {
        const left = Math.max(0, Math.min(o.x + o.width - 1, o.x + dx));
        const top = Math.max(0, Math.min(o.y + o.height - 1, o.y + dy));
        x = Math.max(0, Math.min(o.x + o.width - 1, snapTo(left, xs)));
        width = o.width + (o.x - x);
        y = Math.max(0, Math.min(o.y + o.height - 1, snapTo(top, ys)));
        height = o.height + (o.y - y);
        break;
      }
    }
    // Reject the frame if it would overlap another annotation.
    if (overlapsAny({ x, y, width, height }, d.id)) return;
    setAnnotations((prev) => prev.map((a) => a.id === d.id ? { ...a, x, y, width, height } : a));
    setDirtyIds((s) => new Set(s).add(d.id));
  };

  const onEditPointerUp = () => { setDragging(false); dragRef.current = null; };

  // ── Actions on selected ────────────────────
  const selected = annotations.find((a) => a.id === selectedId) || null;

  const saveAnnotation = async (a: Annotation) => {
    const { error } = await supabase.from('mushaf_annotations')
      .update({ x: a.x, y: a.y, width: a.width, height: a.height, surah: a.surah, ayah: a.ayah })
      .eq('id', a.id);
    if (error) { toast.error(error.message); return; }
    setDirtyIds((s) => { const n = new Set(s); n.delete(a.id); return n; });
    toast.success('Saved');
  };

  const saveAll = async () => {
    const toSave = annotations.filter((a) => dirtyIds.has(a.id));
    for (const a of toSave) {
      // eslint-disable-next-line no-await-in-loop
      const { error } = await supabase.from('mushaf_annotations')
        .update({ x: a.x, y: a.y, width: a.width, height: a.height, surah: a.surah, ayah: a.ayah })
        .eq('id', a.id);
      if (error) { toast.error(error.message); return; }
    }
    setDirtyIds(new Set());
    toast.success(`Saved ${toSave.length}`);
  };

  const deleteAnnotation = async (id: string) => {
    const { error } = await supabase.from('mushaf_annotations').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const splitAnnotation = async (a: Annotation) => {
    // Split horizontally into two halves. Both halves keep the same ayah number
    // (splitting is used to refine the shape of a single ayah, not to add a new one).
    const halfW = a.width / 2;
    const leftRect = { x: a.x, y: a.y, width: halfW, height: a.height };
    const rightRect = { x: a.x + halfW, y: a.y, width: halfW, height: a.height };

    // Update original to right half
    const { error: e1 } = await supabase.from('mushaf_annotations')
      .update(rightRect).eq('id', a.id);
    if (e1) { toast.error(e1.message); return; }

    // Insert left half with the same ayah number
    const { data, error: e2 } = await supabase.from('mushaf_annotations').insert({
      variant: a.variant, page: a.page, surah: a.surah, ayah: a.ayah,
      ...leftRect, created_by: user?.id,
    }).select().single();
    if (e2) { toast.error(e2.message); return; }

    setAnnotations((prev) => prev.map((x) => x.id === a.id ? { ...x, ...rightRect } : x).concat(data as Annotation));
    toast.success('Split');
  };

  const updateSelectedMeta = (field: 'surah' | 'ayah', value: number) => {
    if (!selected) return;
    setAnnotations((prev) => prev.map((a) => a.id === selected.id ? { ...a, [field]: value } : a));
    setDirtyIds((s) => new Set(s).add(selected.id));
  };

  const drawnRect = useMemo(() => {
    if (!drawStart || !drawCurrent) return null;
    const vertSpan = Math.abs(drawStart.y - drawCurrent.y);
    const lines = Math.max(1, Math.round(vertSpan / ANNOTATION_BOX_HEIGHT) || 1);
    const height = Math.min(100, lines * ANNOTATION_BOX_HEIGHT);
    const centerY = (drawStart.y + drawCurrent.y) / 2;
    const top = Math.max(0, Math.min(100 - height, centerY - height / 2));
    return {
      left: Math.min(drawStart.x, drawCurrent.x),
      top,
      width: Math.abs(drawStart.x - drawCurrent.x),
      height,
    };
  }, [drawStart, drawCurrent]);

  if (!isAuthenticated || isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="min-h-screen pb-20">
        <Header title="Mushaf Annotator" subtitle="Admin tool" />
        <div className="max-w-lg mx-auto px-4 py-8 text-center">
          <Shield className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Admins only.</p>
        </div>
      </div>
    );
  }

  const HANDLE_STYLE = 'absolute bg-primary border-2 border-background rounded-full shadow-md touch-none';
  const HSIZE = 22; // px – finger friendly

  return (
    <div className="min-h-screen pb-40">
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate('/settings')} className="p-1"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="text-lg font-semibold flex-1">Mushaf Annotator</h1>
          {dirtyIds.size > 0 && (
            <Button size="sm" onClick={saveAll} className="gap-1">
              <Check className="w-4 h-4" /> Save {dirtyIds.size}
            </Button>
          )}
        </div>

        <div className="max-w-4xl mx-auto px-4 pb-2 flex gap-2">
          <Button
            size="sm"
            variant={mode === 'draw' ? 'default' : 'outline'}
            onClick={() => { setMode('draw'); setSelectedId(null); }}
            className="flex-1"
          >Draw</Button>
          <Button
            size="sm"
            variant={mode === 'edit' ? 'default' : 'outline'}
            onClick={() => setMode('edit')}
            className="flex-1"
          >Edit</Button>
          <Button
            size="sm"
            variant={snap ? 'default' : 'outline'}
            onClick={() => setSnap((v) => !v)}
            className="gap-1"
            title={`Snap ${snap ? 'on' : 'off'} · threshold ${snapThreshold.toFixed(1)}%`}
          >
            <Magnet className="w-4 h-4" /> Snap
          </Button>
          {snap && (
            <input
              type="range"
              min={0.3} max={3} step={0.1}
              value={snapThreshold}
              onChange={(e) => setSnapThreshold(parseFloat(e.target.value))}
              className="w-20"
              title={`Snap threshold: ${snapThreshold.toFixed(1)}%`}
            />
          )}
        </div>

        <div className="max-w-4xl mx-auto px-4 pb-3 grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
          <div className="col-span-2 md:col-span-1">
            <label className="text-xs text-muted-foreground">Variant</label>
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as MushafVariant)}
              className="w-full bg-card border border-border rounded-md px-2 py-2 text-sm"
            >
              <option value="classic">Classic (B&W)</option>
              <option value="madani">Madani (Colored)</option>
              <option value="tajweed">Tajweed</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Page</label>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft className="w-4 h-4" /></Button>
              <Input type="number" min={1} max={TOTAL_PAGES} value={page}
                onChange={(e) => setPage(Math.max(1, Math.min(TOTAL_PAGES, parseInt(e.target.value, 10) || 1)))} />
              <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.min(TOTAL_PAGES, p + 1))}><ChevronRight className="w-4 h-4" /></Button>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Surah</label>
            <Input type="number" min={1} max={114} value={surah} onChange={(e) => setSurah(e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Ayah</label>
            <Input type="number" min={1} value={ayah} onChange={(e) => setAyah(e.target.value)} />
          </div>
          <div className="text-xs text-muted-foreground md:text-right">
            {mode === 'draw'
              ? `Drag to mark ${surah}:${ayah}`
              : `Tap a box to edit`}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-4 grid md:grid-cols-[1fr_260px] gap-4">
        {/* Page canvas */}
        <div className="relative w-full bg-[#fbf5e6] rounded-lg overflow-hidden select-none touch-none"
             style={{ aspectRatio: aspectRatioFor(variant) }}>
          <div
            ref={imgRef}
            className="absolute inset-0"
            onPointerDown={onCanvasPointerDown}
            onPointerMove={(e) => { onCanvasPointerMove(e); onEditPointerMove(e); }}
            onPointerUp={(e) => { onCanvasPointerUp(e); onEditPointerUp(); }}
            onPointerCancel={() => { setDrawStart(null); setDrawCurrent(null); onEditPointerUp(); }}
          >
            <img
              src={pageUrl(page, variant)}
              alt={`Page ${page}`}
              className="absolute inset-0 w-full h-full object-fill pointer-events-none"
              draggable={false}
            />
            {annotations.map((a) => {
              const isSel = a.id === selectedId;
              const isDirty = dirtyIds.has(a.id);
              const editable = mode === 'edit';
              return (
                <div
                  key={a.id}
                  onPointerDown={(e) => {
                    if (!editable) return;
                    // If already selected, start moving; else just select.
                    if (isSel) {
                      beginEdit(e, a, 'move');
                    } else {
                      e.stopPropagation();
                      setSelectedId(a.id);
                      setSurah(String(a.surah));
                      setAyah(String(a.ayah));
                    }
                  }}
                  className={`absolute border ${
                    isSel ? 'border-primary border-2 bg-primary/20' : isDirty ? 'border-amber-500 bg-amber-500/15' : 'border-primary/70 bg-primary/15'
                  } ${editable ? 'cursor-move' : 'pointer-events-none'}`}
                  style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.width}%`, height: `${a.height}%`, touchAction: 'none' }}
                >
                  <span className="absolute -top-4 left-0 text-[10px] bg-primary text-primary-foreground rounded px-1 whitespace-nowrap">
                    {a.surah}:{a.ayah}{isDirty ? ' •' : ''}
                  </span>

                  {isSel && editable && !dragging && (
                    <>
                      {/* Corner + edge handles */}
                      {([
                        ['nw', 0, 0], ['n', 50, 0], ['ne', 100, 0],
                        ['w', 0, 50], ['e', 100, 50],
                        ['sw', 0, 100], ['s', 50, 100], ['se', 100, 100],
                      ] as [DragKind, number, number][]).map(([kind, px, py]) => (
                        <div
                          key={kind}
                          onPointerDown={(e) => beginEdit(e, a, kind)}
                          className={HANDLE_STYLE}
                          style={{
                            width: HSIZE, height: HSIZE,
                            left: `${px}%`, top: `${py}%`,
                            transform: 'translate(-50%, -50%)',
                            cursor: `${kind}-resize`,
                          }}
                        />
                      ))}
                    </>
                  )}
                </div>
              );
            })}
            {drawnRect && (
              <div
                className="absolute border-2 border-dashed border-primary bg-primary/25 pointer-events-none"
                style={{ left: `${drawnRect.left}%`, top: `${drawnRect.top}%`, width: `${drawnRect.width}%`, height: `${drawnRect.height}%` }}
              />
            )}
          </div>
        </div>

        {/* Annotations list */}
        <Card className="p-3 h-fit md:sticky md:top-40">
          <h3 className="text-sm font-semibold mb-2">
            Page {page} · {annotations.length} ayah{annotations.length === 1 ? '' : 's'}
          </h3>
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : annotations.length === 0 ? (
            <p className="text-xs text-muted-foreground">None yet. Draw on the page to add one.</p>
          ) : (
            <ul className="space-y-1 max-h-[40vh] overflow-y-auto">
              {annotations.map((a) => (
                <li
                  key={a.id}
                  onClick={() => { setSelectedId(a.id); setMode('edit'); }}
                  className={`flex items-center justify-between text-xs rounded px-2 py-1 cursor-pointer ${
                    a.id === selectedId ? 'bg-primary/20' : 'bg-muted/40'
                  }`}
                >
                  <span className="font-mono">{a.surah}:{a.ayah}{dirtyIds.has(a.id) ? ' •' : ''}</span>
                  <button onClick={(e) => { e.stopPropagation(); deleteAnnotation(a.id); }} className="text-destructive p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Bottom action bar for selected annotation (mobile-friendly) */}
      {selected && mode === 'edit' && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background/95 backdrop-blur px-3 py-3 shadow-lg">
          <div className="max-w-4xl mx-auto flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-muted-foreground">S</span>
              <Input
                type="number" min={1} max={114}
                value={selected.surah}
                onChange={(e) => updateSelectedMeta('surah', parseInt(e.target.value, 10) || 1)}
                className="w-14 h-9 px-2 text-sm"
              />
              <span className="text-[10px] text-muted-foreground ml-1">A</span>
              <Input
                type="number" min={1}
                value={selected.ayah}
                onChange={(e) => updateSelectedMeta('ayah', parseInt(e.target.value, 10) || 1)}
                className="w-16 h-9 px-2 text-sm"
              />
            </div>
            <Button size="sm" variant="outline" onClick={() => splitAnnotation(selected)} className="gap-1">
              <Split className="w-4 h-4" /> Split
            </Button>
            {dirtyIds.has(selected.id) && (
              <Button size="sm" onClick={() => saveAnnotation(selected)} className="gap-1">
                <Check className="w-4 h-4" /> Save
              </Button>
            )}
            <Button size="sm" variant="destructive" onClick={() => deleteAnnotation(selected.id)} className="gap-1 ml-auto">
              <Trash2 className="w-4 h-4" /> Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedId(null)} className="gap-1">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MushafAnnotatorPage;
