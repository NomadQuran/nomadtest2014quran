import React, { useMemo } from 'react';
import { useTajweedRenderer } from '@/hooks/useTajweedRenderer';
import { sanitizeTajweedHTML } from '@/lib/sanitize';

interface TajweedTextProps {
  html: string;
  className?: string;
  style?: React.CSSProperties;
  dir?: 'rtl' | 'ltr' | 'auto';
  lang?: string;
}

/** Final shared renderer for live Tajweed HTML outside the Surah card. */
const TajweedText: React.FC<TajweedTextProps> = ({
  html,
  className,
  style,
  dir = 'rtl',
  lang = 'ar',
}) => {
  const tajweedRenderer = useTajweedRenderer();
  const renderedHtml = useMemo(
    () => sanitizeTajweedHTML(tajweedRenderer.applyLive(html)),
    [html, tajweedRenderer],
  );

  return (
    <p
      className={className}
      style={style}
      dir={dir}
      lang={lang}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
};

export default TajweedText;