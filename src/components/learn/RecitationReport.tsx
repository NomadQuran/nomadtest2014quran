import { Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TAJWEED_LABELS, type TajweedCheckReport } from '@/lib/tajweed/tilawaTajweed';

export default function RecitationReport({ report, onHearReciter, onRetry }: { report: TajweedCheckReport; onHearReciter?: () => void; onRetry: () => void }) {
  const complete = report.totalWords > 0 && report.coverage === report.totalWords;
  return <section aria-label="Tajweed results" className="space-y-3">
    <h4 className="text-sm font-semibold">Tajweed results</h4>
    <p className="text-xs text-muted-foreground">{report.coverage} of {report.totalWords} words followed.</p>
    {!complete && <p className="text-xs text-muted-foreground">The whole ayah could not be followed. Record it again for a fuller check.</p>}
    {!report.findings.length && <p className="text-sm">{report.coverage ? 'No confirmed Tajweed issues detected in the followed words.' : 'Not enough clear recitation to check Tajweed.'}</p>}
    {report.findings.map(f => <div key={f.id} className="rounded-xl border border-destructive/40 p-3 text-sm"><strong>Word {f.location.word}</strong><p>{TAJWEED_LABELS[f.errorClass]}</p></div>)}
    {report.uncertain.map(f => <div key={f.id} className="rounded-xl border border-border p-3 text-sm"><strong>Word {f.location.word} · Unclear</strong><p>{TAJWEED_LABELS[f.errorClass]}</p><p className="text-xs text-muted-foreground">Not counted as a mistake. Try recording again.</p></div>)}
    <p className="text-[11px] text-muted-foreground">Automated feedback covers selected Madd, Shaddah, Ghunnah, Qalqalah and Tafkheem checks, not every Tajweed rule. It does not replace a qualified teacher.</p>
    <div className="flex flex-wrap gap-2">{onHearReciter && <Button size="sm" variant="outline" onClick={onHearReciter}><Volume2 className="w-3.5 h-3.5 mr-1.5" />Hear reciter</Button>}<Button size="sm" onClick={onRetry}>Record again</Button></div>
  </section>;
}
