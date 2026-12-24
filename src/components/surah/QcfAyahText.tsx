import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { loadQcfAyah } from '@/lib/qcfAyah';
import { cn } from '@/lib/utils';

interface Props {
  surah: number;
  ayah: number;
  tajweed: boolean;
  palette: 'light' | 'sepia' | 'dark';
  fontSize: number;
  className?: string | undefined;
  solid: boolean;
}

export default function QcfAyahText({ surah, ayah, tajweed, palette, fontSize, className, solid }: Props) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['qcf-ayah', surah, ayah, tajweed],
    queryFn: () => loadQcfAyah(surah, ayah, tajweed),
    staleTime: Infinity,
    retry: 1,
  });

  if (!data) return (
    <div className={cn('min-h-24 flex items-center justify-center', className)} aria-busy={!isError}>
      {isError ? (
        <Button variant="ghost" onClick={() => void refetch()} aria-label="Retry loading ayah">
          <RotateCcw className="mr-2 h-4 w-4" /> Retry
        </Button>
      ) : <div role="status" aria-label="Loading ayah" className="h-1 w-16 animate-pulse rounded bg-current opacity-20 motion-reduce:animate-none" />}
    </div>
  );

  return (
    <p className={cn('tajweed-text qcf-ayah-text text-center', className)} dir="rtl"
      data-qcf-ayah={`${surah}:${ayah}`} data-tajweed={tajweed} data-solid={solid}
      style={{ fontSize: `${2.1 * fontSize}rem` }}>
      {data.map((word, index) => <React.Fragment key={index}>
        {index > 0 && ' '}
        <span className={word.end ? 'qcf-end' : 'qcf-word'} data-fam={word.family}
          data-palette={tajweed ? palette : undefined}
          style={{ fontFamily: `'${word.family}'` }}>{word.code}</span>
      </React.Fragment>)}
    </p>
  );
}