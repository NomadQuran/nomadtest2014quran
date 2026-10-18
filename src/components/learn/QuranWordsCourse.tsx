import { useMemo, useState, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, GraduationCap, Headphones, Languages, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CourseShell from './CourseShell';
import WordStudyCard from './WordStudyCard';
import { quranWords, quranWordUnits } from '@/data/quranWords';
import type { QuranWord, QuranWordUnit } from '@/types/quranWords';
import { useQuranWordsProgress } from '@/hooks/useQuranWordsProgress';
import { dueWordIds, gradeWord, shuffle, wordChoices } from '@/lib/quranWordsProgress';
import { useAudio } from '@/context/AudioContext';
import { cn } from '@/lib/utils';

type View = 'overview' | 'unit' | 'study' | 'quiz' | 'complete';
const parts = [
  { id: 'particles', title: 'Pronouns & particles', label: '01' },
  { id: 'nouns', title: 'Nouns & descriptions', label: '02' },
  { id: 'verbs', title: 'Quranic verbs', label: '03' },
] as const;

export default function QuranWordsCourse({ onClose }: { onClose: () => void }) {
  const { progress, save } = useQuranWordsProgress();
  const { playAyah, stopAudio, isPlaying, isLoading } = useAudio();
  const [view, setView] = useState<View>('overview');
  const [tab, setTab] = useState('path');
  const [search, setSearch] = useState('');
  const [unit, setUnit] = useState<QuranWordUnit | null>(null);
  const [session, setSession] = useState<QuranWord[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [selection, setSelection] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState<QuranWord[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const answering = useRef(false);
  const word = session[index];
  const choices = useMemo(() => word ? wordChoices(word, quranWords) : [], [word, reverse]);
  const known = quranWords.filter(w => (progress.words[w.id]?.level || 0) >= 1).length;
  const dueSet = new Set(dueWordIds(progress));
  const due = quranWords.filter(w => dueSet.has(w.id));
  const nextUnit = quranWordUnits.find(u => !progress.completedUnits.includes(u.id)) || quranWordUnits[0];
  const resumeUnit = quranWordUnits.find(u => u.id === progress.lastUnit) || nextUnit;
  const filteredWords = useMemo(() => {
    const query = search.toLowerCase().trim();
    return quranWords.filter(w => !query || `${w.arabic} ${w.meaning} ${w.transliteration} ${w.root}`.toLowerCase().includes(query));
  }, [search]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [view, index]);
  useEffect(() => () => stopAudio(), [stopAudio]);

  const openUnit = (value: QuranWordUnit) => {
    stopAudio(); setUnit(value); setView('unit');
    save(previous => ({ ...previous, lastUnit: value.id }));
  };
  const start = (words: QuranWord[], mode: 'study' | 'quiz', review = false) => {
    stopAudio();
    if (review) setUnit(null);
    setSession(mode === 'quiz' ? shuffle(words) : words);
    setIndex(0); setRevealed(false); setSelection(null); setScore(0); setMistakes([]); answering.current = false; setView(mode);
  };
  const goBack = () => {
    stopAudio();
    if (view === 'overview') onClose();
    else if (view === 'unit') setView('overview');
    else setView(unit ? 'unit' : 'overview');
  };
  const nextWord = () => {
    stopAudio();
    if (index + 1 >= session.length) {
      if (view === 'quiz' && unit && mistakes.length === 0) {
        save(previous => ({ ...previous, completedUnits: [...new Set([...previous.completedUnits, unit.id])] }));
      }
      setView('complete');
    } else { setIndex(index + 1); setRevealed(false); setSelection(null); answering.current = false; }
  };
  const answer = (choiceIndex: number) => {
    if (!word || answering.current) return;
    const choice = choices[choiceIndex];
    if (!choice) return;
    answering.current = true; setSelection(choiceIndex);
    if (choice.correct) setScore(previous => previous + 1);
    else setMistakes(previous => [...previous, word]);
    save(previous => gradeWord(previous, word.id, choice.correct));
  };

  if (view === 'study' || view === 'quiz' || view === 'complete') {
    return <div ref={scrollRef} className="fixed inset-0 z-50 overflow-y-auto bg-app text-foreground scrollbar-none">
      <div className="max-w-lg mx-auto px-4 pt-5 pb-8">
        <div className="flex items-center gap-3 mb-4"><Button variant="ghost" size="icon" aria-label="Back" onClick={goBack}><ArrowLeft className="w-5 h-5" /></Button><div className="min-w-0 flex-1"><p className="font-semibold truncate">{unit?.title || 'Spaced review'}</p><p className="text-xs text-muted-foreground">{view === 'complete' ? 'Session complete' : `${view === 'study' ? 'Study' : 'Practice'} · ${index + 1} / ${session.length}`}</p></div></div>
        {view === 'complete' ? <div className="text-center py-12 space-y-6">
          <CheckCircle2 className="w-12 h-12 mx-auto text-primary" /><h2 className="text-2xl font-bold">{mistakes.length ? 'Keep building' : 'Well done'}</h2>
          <p className="text-muted-foreground">{selection !== null ? `${score} of ${session.length} correct` : `${session.length} words studied`}</p>
          <div className="space-y-3">{mistakes.length > 0 && <Button className="w-full" onClick={() => start(mistakes, 'quiz')}><RotateCcw className="w-4 h-4 mr-2" />Practise missed words</Button>}{selection === null && <Button className="w-full" onClick={() => start(session, 'quiz')}><GraduationCap className="w-4 h-4 mr-2" />Practise these words</Button>}<Button className="w-full" variant="secondary" onClick={goBack}>Back to {unit ? 'unit' : 'course'}</Button></div>
        </div> : word && <div className="space-y-5">
          <Progress value={(index / session.length) * 100} className="h-1" />
          {view === 'study' ? <>
            <WordStudyCard word={word} revealed={revealed} onReveal={() => setRevealed(true)} />
            <Button variant="outline" className="w-full" disabled={isLoading} onClick={() => isPlaying ? stopAudio() : void playAyah(...word.reference)}><Headphones className="w-4 h-4 mr-2" />{isPlaying ? 'Stop recitation' : `Hear in Quran · ${word.reference.join(':')}`}</Button>
            {revealed && <div className="grid grid-cols-2 gap-3"><Button variant="secondary" onClick={nextWord}>Study again later</Button><Button onClick={() => { save(previous => gradeWord(previous, word.id, true)); nextWord(); }}><Check className="w-4 h-4 mr-2" />I know this</Button></div>}
          </> : <>
            <div className="text-center py-8 border-b border-border/50 min-h-[185px] flex flex-col justify-center"><p className="text-xs text-muted-foreground mb-4">{reverse ? 'Choose the Arabic word' : 'Choose the meaning'}</p><p dir={reverse ? 'ltr' : 'rtl'} lang={reverse ? 'en' : 'ar'} className={cn('text-foreground break-words', reverse ? 'text-xl font-semibold' : 'font-dua text-5xl leading-loose')}>{reverse ? word.meaning : word.arabic}</p></div>
            <div className="grid gap-3">{choices.map((choice, i) => <Button key={choice.word.id} variant="outline" disabled={selection !== null} onClick={() => answer(i)} className={cn('min-h-14 h-auto py-3 px-4 whitespace-normal text-left justify-start disabled:opacity-100', reverse && 'font-dua text-2xl justify-center', selection !== null && choice.correct && 'border-primary bg-primary/15 text-primary', selection === i && !choice.correct && 'border-destructive bg-destructive/10 text-destructive')}>{reverse ? choice.word.arabic : choice.word.meaning}{selection !== null && choice.correct && <Check className="w-4 h-4 shrink-0 ml-auto" />}</Button>)}</div>
            {selection !== null && <div className="space-y-3"><p role="status" className="text-sm text-center text-muted-foreground">{choices[selection]?.correct ? 'Correct' : word.meaning}</p><Button className="w-full" onClick={nextWord}>{index + 1 === session.length ? 'Finish' : 'Next word'}<ArrowRight className="w-4 h-4 ml-2" /></Button></div>}
          </>}
        </div>}
      </div>
    </div>;
  }

  return <CourseShell icon={Languages} title="Quranic Words" subtitle="500 frequent words · One word at a time" onClose={goBack}>
    {view === 'unit' && unit ? <div className="space-y-5">
      <div className="border-b border-border/50 pb-5"><p className="text-xs uppercase text-muted-foreground mb-2">Unit {quranWordUnits.indexOf(unit) + 1}</p><h3 className="text-xl font-semibold">{unit.title}</h3><p className="text-sm text-muted-foreground mt-2">{unit.words.length} words · {unit.words.filter(w => progress.words[w.id]).length} studied</p></div>
      <div className="grid grid-cols-2 gap-3"><Button onClick={() => start(unit.words, 'study')}><BookOpen className="w-4 h-4 mr-2" />Study</Button><Button variant="secondary" onClick={() => start(unit.words, 'quiz')}><GraduationCap className="w-4 h-4 mr-2" />Practise</Button></div>
      <div className="flex items-center justify-between border-b border-border/50 pb-3"><span className="text-sm text-muted-foreground">Practice direction</span><Button size="sm" variant="outline" onClick={() => setReverse(!reverse)}>{reverse ? 'English → Arabic' : 'Arabic → English'}</Button></div>
      <div className="divide-y divide-border/40">{unit.words.map(w => <div key={w.id} className="flex items-center gap-3 py-4"><div className="flex-1 min-w-0"><p className="text-sm text-foreground">{w.meaning}</p><p className="text-xs text-muted-foreground mt-1">{w.frequency.toLocaleString()} occurrences</p></div><span lang="ar" dir="rtl" className="font-dua text-2xl leading-loose text-foreground">{w.arabic}</span>{progress.words[w.id] && <Check className="w-4 h-4 text-primary shrink-0" />}</div>)}</div>
    </div> : <div className="space-y-6">
      <div className="border-y border-border/50 py-4"><div className="grid grid-cols-3 gap-2 text-center"><div><p className="text-2xl font-semibold">{known}</p><p className="text-xs text-muted-foreground">Studied / 500</p></div><div><p className="text-2xl font-semibold">{progress.completedUnits.length}</p><p className="text-xs text-muted-foreground">Units complete</p></div><div><p className="text-2xl font-semibold text-primary">{due.length}</p><p className="text-xs text-muted-foreground">Due for review</p></div></div><Progress value={known / quranWords.length * 100} className="h-1 mt-4" /></div>
      {resumeUnit && <Button variant="outline" className="w-full h-auto p-4 justify-between bg-card/60 backdrop-blur-xl border-border/60" onClick={() => openUnit(resumeUnit)}><div className="text-left min-w-0 whitespace-normal"><p className="text-xs text-muted-foreground mb-1">{known ? 'Continue learning' : 'Begin your path'}</p><p className="text-sm font-semibold">{resumeUnit.title}</p></div><ArrowRight className="w-5 h-5 shrink-0 ml-3 text-primary" /></Button>}
      <Tabs value={tab} onValueChange={setTab}><TabsList className="grid grid-cols-3 w-full"><TabsTrigger value="path">Learning path</TabsTrigger><TabsTrigger value="words">All words</TabsTrigger><TabsTrigger value="review">Review{due.length ? ` · ${due.length}` : ''}</TabsTrigger></TabsList></Tabs>
      {tab === 'path' && <div className="space-y-7">{parts.map(part => <section key={part.id}><div className="flex items-center gap-3 mb-3"><span className="text-xs text-primary font-semibold">{part.label}</span><h3 className="text-sm font-semibold">{part.title}</h3></div><div className="space-y-2">{quranWordUnits.filter(u => u.part === part.id).map(u => { const complete = progress.completedUnits.includes(u.id); const count = u.words.filter(w => progress.words[w.id]).length; return <Button key={u.id} variant="outline" onClick={() => openUnit(u)} className="w-full h-auto min-h-[76px] py-3 px-4 bg-card/60 backdrop-blur-xl text-left justify-start gap-3 whitespace-normal"><span className="flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-secondary text-primary text-xs">{complete ? <Check className="w-4 h-4" /> : String(quranWordUnits.indexOf(u) + 1).padStart(2, '0')}</span><div className="flex-1 min-w-0"><p className="font-semibold text-sm">{u.title}</p><p className="text-xs text-muted-foreground mt-1">{count} / {u.words.length} studied</p></div><ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" /></Button>; })}</div></section>)}</div>}
      {tab === 'words' && <div className="space-y-4"><div className="relative"><Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" /><Input aria-label="Search vocabulary" className="pl-9" placeholder="Search Arabic or meaning" value={search} onChange={e => setSearch(e.target.value)} /></div><p className="text-xs text-muted-foreground">{filteredWords.length} words</p><div className="divide-y divide-border/40">{filteredWords.map(w => <Button variant="ghost" key={w.id} onClick={() => { setUnit(null); start([w], 'study'); }} className="w-full h-auto py-3 px-1 text-left justify-between gap-4 whitespace-normal"><div className="min-w-0"><p className="text-sm font-medium">{w.meaning}</p><p className="text-xs text-muted-foreground mt-1">{w.frequency.toLocaleString()} occurrences</p></div><span lang="ar" dir="rtl" className="font-dua text-2xl leading-loose shrink-0">{w.arabic}</span></Button>)}</div></div>}
      {tab === 'review' && <section className="text-center py-6 space-y-4"><RotateCcw className="w-8 h-8 text-primary mx-auto" /><h3 className="text-lg font-semibold">{due.length ? `${due.length} words ready` : 'All caught up'}</h3><p className="text-sm text-muted-foreground">{due.length ? 'A fresh round for words you have studied.' : known ? 'Your studied words will return when due.' : 'Study your first unit to begin your review path.'}</p><Button disabled={!due.length} className="w-full" onClick={() => start(due.slice(0, 20), 'quiz', true)}>Start review</Button>{known > 0 && <Button variant="secondary" className="w-full" onClick={() => start(shuffle(quranWords.filter(w => progress.words[w.id])).slice(0, 20), 'quiz', true)}>Practise studied words</Button>}</section>}
      <details className="border-t border-border/50 pt-4 text-xs text-muted-foreground"><summary className="cursor-pointer">Curriculum & sources</summary><div className="mt-3 space-y-2 leading-relaxed"><p>An independent frequency-based course, inspired by the 80% Qur’anic Words approach of Dr. Abdulazeez Abdulraheem. Not a reproduction of the booklet or an exact coverage claim. Meanings vary with context.</p><p>Vocabulary and morphology: Quranic Arabic Corpus (University of Leeds), via Divine Discourses. GPL-licensed data; transliteration converted from Buckwalter notation.</p><a className="block underline text-primary" href="https://corpus.quran.com/" target="_blank" rel="noreferrer">Quranic Arabic Corpus</a><a className="block underline text-primary" href="https://divinediscourses.org/datasets" target="_blank" rel="noreferrer">Dataset & attribution</a></div></details>
    </div>}
  </CourseShell>;
}