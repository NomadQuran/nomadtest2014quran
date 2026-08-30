import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Loader2, Play, RotateCcw, Save, Shield, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useProfile } from "@/context/ProfileContext";
import { supabase } from "@/integrations/supabase/client";
import { NOORANI_LESSON_PAGES, NOORANI_PAGES } from "@/data/nooraniPages.generated";
import { QAIDA_LESSON_AUDIO } from "@/data/nooraniQaidaAudioCatalog";
import { cellKey, getPageCells, type NooraniCell } from "@/lib/nooraniCellMap";
import {
  exportAudioOverrides,
  getCellSlice,
  getPageTrack,
  setCellSlice,
  setPageTrack,
  type QaidaPageTrack,
} from "@/lib/nooraniCellAudio";
import { playCellAudio, resolveCellAudio, stopCellAudio } from "@/lib/nooraniCellAudio";

const NUDGE = 0.05;

export default function NooraniAudioTimingPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useProfile();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [page, setPage] = useState(7);
  const [cells, setCells] = useState<NooraniCell[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("Internet Archive — NuraniQaida");
  const [start, setStart] = useState("0");
  const [end, setEnd] = useState("1");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

  const load = useCallback(() => {
    setCells(getPageCells(page));
    const track = getPageTrack(page);
    setUrl(track?.url ?? "");
    setSource(track?.source ?? "Internet Archive — NuraniQaida");
    setSelectedKey(null);
  }, [page]);

  useEffect(() => {
    load();
    return () => stopCellAudio();
  }, [load]);

  const selected = useMemo(() => cells.find((cell) => cellKey(page, cell) === selectedKey), [cells, page, selectedKey]);

  useEffect(() => {
    if (!selectedKey) return;
    const slice = getCellSlice(selectedKey);
    setStart(String(slice?.start ?? 0));
    setEnd(String(slice?.end ?? 1));
  }, [selectedKey]);

  const chooseCatalogTrack = (lessonId: number) => {
    const track = QAIDA_LESSON_AUDIO.find((item) => item.lesson === lessonId);
    if (!track) return;
    setUrl(track.url);
    setSource(track.source);
    toast.info(`Loaded Lesson ${lessonId} track. Mark each cell against the printed page before saving.`);
  };

  const saveTrack = () => {
    if (!url.trim()) {
      toast.error("Add a verified audio URL first");
      return;
    }
    const track: QaidaPageTrack = { url: url.trim(), source: source.trim() || "Unspecified source", license: "unclear" };
    setPageTrack(page, track);
    toast.success(`Saved page ${page} track`);
  };

  const saveSlice = () => {
    if (!selectedKey) {
      toast.error("Select a cell first");
      return;
    }
    const from = Number(start);
    const to = Number(end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from) {
      toast.error("End must be greater than start");
      return;
    }
    setCellSlice(selectedKey, { start: from, end: to });
    toast.success("Cell timing saved");
  };

  const nudge = (field: "start" | "end", amount: number) => {
    const setter = field === "start" ? setStart : setEnd;
    const value = Number(field === "start" ? start : end);
    setter(String(Math.max(0, Math.round((value + amount) * 100) / 100)));
  };

  const test = async () => {
    if (!selectedKey) return;
    setPlaying(true);
    await playCellAudio(resolveCellAudio(selectedKey));
    setPlaying(false);
  };

  const downloadExport = () => {
    const blob = new Blob([JSON.stringify(exportAudioOverrides(), null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "qaida-audio-overrides.json";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  if (!isAuthenticated || isAdmin === null) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></div>;
  if (!isAdmin) return <div className="min-h-screen flex items-center justify-center"><div className="text-center space-y-3"><Shield className="w-12 h-12 mx-auto text-muted-foreground" /><p className="text-muted-foreground">Admins only.</p></div></div>;

  return (
    <div className="min-h-screen pb-24">
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/noorani")} aria-label="Back to Noorani Qa'idah"><ArrowLeft className="w-5 h-5" /></Button>
          <div className="min-w-0 flex-1"><h1 className="text-lg font-semibold">Qa'idah audio timing</h1><p className="text-[11px] text-muted-foreground">Attach a lesson track, then mark exact cell windows</p></div>
          <Button variant="outline" size="sm" onClick={downloadExport}><Download className="w-3.5 h-3.5 mr-1.5" /> Export</Button>
        </div>
      </div>

      <main className="max-w-5xl mx-auto p-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="card-frosted border-border/40 p-3">
          <div className="flex items-center gap-2 mb-3"><label className="text-xs text-muted-foreground">Page</label><Input type="number" min={1} max={NOORANI_PAGES.length} value={page} onChange={(e) => setPage(Math.max(1, Math.min(NOORANI_PAGES.length, Number(e.target.value) || 1)))} className="w-20" /><span className="text-[11px] text-muted-foreground">{cells.length} mapped cells</span></div>
          <div className="relative w-full rounded-lg overflow-hidden bg-background/30">
            <img src={NOORANI_PAGES[page - 1]?.imageUrl} alt={`Qa'idah page ${page}`} className="block w-full h-auto pointer-events-none" />
            {cells.map((cell) => { const key = cellKey(page, cell); const active = key === selectedKey; return <button key={key} type="button" aria-label={`Select row ${cell.row}, cell ${cell.col}`} onClick={() => setSelectedKey(key)} className={`absolute border-2 ${active ? "border-primary bg-primary/25" : "border-primary/30 hover:bg-primary/10"}`} style={{ left: `${cell.x}%`, top: `${cell.y}%`, width: `${cell.width}%`, height: `${cell.height}%` }} />; })}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="card-frosted border-border/40 p-4 space-y-3">
            <h2 className="text-sm font-semibold">Page track</h2>
            <select value="" onChange={(e) => chooseCatalogTrack(Number(e.target.value))} className="w-full h-9 rounded-md border border-border bg-background px-2 text-xs text-foreground"><option value="">Load an Archive.org lesson track…</option>{QAIDA_LESSON_AUDIO.map((track) => <option key={track.lesson} value={track.lesson}>Lesson {track.lesson} · {Math.round(track.durationSeconds / 60)} min</option>)}</select>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Verified MP3 URL" />
            <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source / attribution" />
            <Button className="w-full" onClick={saveTrack}><Save className="w-3.5 h-3.5 mr-1.5" /> Save page track</Button>
            <p className="text-[10px] text-muted-foreground">The Archive.org set is full-lesson audio. It must be checked against this edition before individual cells are enabled.</p>
          </Card>

          <Card className="card-frosted border-border/40 p-4 space-y-3">
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Cell timing</h2>{selected && <span className="text-[10px] text-muted-foreground">Row {selected.row}, cell {selected.col}</span>}</div>
            <div className="grid grid-cols-2 gap-2"><div><label className="text-[10px] text-muted-foreground">Start (s)</label><Input type="number" step="0.01" min="0" value={start} onChange={(e) => setStart(e.target.value)} /></div><div><label className="text-[10px] text-muted-foreground">End (s)</label><Input type="number" step="0.01" min="0" value={end} onChange={(e) => setEnd(e.target.value)} /></div></div>
            <div className="grid grid-cols-4 gap-1"><Button variant="outline" size="sm" onClick={() => nudge("start", -NUDGE)}>- start</Button><Button variant="outline" size="sm" onClick={() => nudge("start", NUDGE)}>+ start</Button><Button variant="outline" size="sm" onClick={() => nudge("end", -NUDGE)}>- end</Button><Button variant="outline" size="sm" onClick={() => nudge("end", NUDGE)}>+ end</Button></div>
            <div className="flex gap-2"><Button className="flex-1" onClick={saveSlice} disabled={!selectedKey}><Save className="w-3.5 h-3.5 mr-1.5" /> Save timing</Button><Button variant="outline" size="icon" onClick={() => void test()} disabled={!selectedKey || playing} aria-label={playing ? "Stop test" : "Test cell timing"}>{playing ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}</Button></div>
            <Button variant="ghost" size="sm" className="w-full" onClick={() => { if (selectedKey) { setCellSlice(selectedKey, null); toast.info("Cell timing removed"); } }} disabled={!selectedKey}><RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Clear timing</Button>
            <p className="text-[10px] text-muted-foreground">Select a printed cell, set its exact start/end, test it, then save. Timings are local until exported into the generated data file.</p>
          </Card>
        </div>
      </main>
    </div>
  );
}
