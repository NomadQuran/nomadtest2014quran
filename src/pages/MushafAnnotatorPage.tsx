import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, ChevronLeft, ChevronRight, Loader2, Shield } from 'lucide-react';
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
      return `https://cdn.jsdelivr.net/gh/Imomzoda8/tajweed-quran-images@main/page_${String(n).padStart(3, '0')}.jpg`;
    case 'madani':
      return `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/hafs-wasat/${n}.jpg`;
    case 'classic':
    default:
      return `https://cdn.jsdelivr.net/gh/Five-Prayers/quran-pages@main/quran_pages/${n}.png`;
  }
};

const aspectRatioFor = (variant: MushafVariant) => {
  switch (variant) {
    case 'tajweed': return '861 / 1317';
    case 'madani': return '807 / 1205';
    case 'classic':
    default: return '1280 / 2071';
  }
};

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

  const imgRef = useRef<HTMLDivElement>(null);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);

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
    setLoading(false);
  }, [variant, page]);

  useEffect(() => { fetchAnnotations(); }, [fetchAnnotations]);

  const localPos = (e: React.PointerEvent) => {
    const rect = imgRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrawStart(localPos(e));
    setDrawCurrent(localPos(e));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawStart) return;
    setDrawCurrent(localPos(e));
  };
  const onPointerUp = async (e: React.PointerEvent) => {
    if (!drawStart || !drawCurrent) { setDrawStart(null); setDrawCurrent(null); return; }
    const x = Math.min(drawStart.x, drawCurrent.x);
    const y = Math.min(drawStart.y, drawCurrent.y);
    const width = Math.abs(drawStart.x - drawCurrent.x);
    const height = Math.abs(drawStart.y - drawCurrent.y);
    setDrawStart(null); setDrawCurrent(null);
    if (width < 1 || height < 1) return;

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
    // Auto-increment ayah for convenience
    setAyah(String(aNum + 1));
  };

  const deleteAnnotation = async (id: string) => {
    const { error } = await supabase.from('mushaf_annotations').delete().eq('id', id);
    if (error) { toast.error(error.message); return; }
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
  };

  const drawnRect = useMemo(() => {
    if (!drawStart || !drawCurrent) return null;
    return {
      left: Math.min(drawStart.x, drawCurrent.x),
      top: Math.min(drawStart.y, drawCurrent.y),
      width: Math.abs(drawStart.x - drawCurrent.x),
      height: Math.abs(drawStart.y - drawCurrent.y),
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

  return (
    <div className="min-h-screen pb-24">
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate('/settings')} className="p-1"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="text-lg font-semibold flex-1">Mushaf Annotator</h1>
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
            Drag on page to mark ayah {surah}:{ayah}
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
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => { setDrawStart(null); setDrawCurrent(null); }}
          >
            <img
              src={pageUrl(page, variant)}
              alt={`Page ${page}`}
              className="absolute inset-0 w-full h-full object-fill pointer-events-none"
              draggable={false}
            />
            {annotations.map((a) => (
              <div
                key={a.id}
                className="absolute border border-primary/70 bg-primary/15 pointer-events-none"
                style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.width}%`, height: `${a.height}%` }}
              >
                <span className="absolute -top-4 left-0 text-[10px] bg-primary text-primary-foreground rounded px-1">
                  {a.surah}:{a.ayah}
                </span>
              </div>
            ))}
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
            Annotations on page {page} ({annotations.length})
          </h3>
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : annotations.length === 0 ? (
            <p className="text-xs text-muted-foreground">None yet. Drag on the page to mark an ayah.</p>
          ) : (
            <ul className="space-y-1 max-h-[60vh] overflow-y-auto">
              {annotations.map((a) => (
                <li key={a.id} className="flex items-center justify-between text-xs bg-muted/40 rounded px-2 py-1">
                  <span className="font-mono">{a.surah}:{a.ayah}</span>
                  <button onClick={() => deleteAnnotation(a.id)} className="text-destructive p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};

export default MushafAnnotatorPage;
