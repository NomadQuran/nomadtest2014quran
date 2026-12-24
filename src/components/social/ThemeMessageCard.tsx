/**
 * Rich rendering for a shared-theme chat message.
 *
 * Replaces the plain text bubble whenever `content` matches the
 * `__nomad_theme::v1::` envelope. Shows a swatch preview of the sender's
 * colors and an "Apply & save" button that:
 *
 *  1. Persists the main theme to `localStorage` (the same `unified-theme-colors`
 *     key the editor uses) and applies its CSS variables immediately.
 *  2. Persists & applies the Learn-card theme via `saveLearnTheme`.
 *  3. Saves the bundle to "My Presets" (key `user-color-presets`) named
 *     `From @<sender>` so the recipient can switch back later.
 *
 * No editor needs to be mounted for this to work — we write directly to the
 * same storage keys + CSS variables the editor uses, so the change shows up
 * everywhere instantly. When the editor *does* remount it re-hydrates from
 * localStorage and stays in sync.
 */
import React, { useMemo, useState } from 'react';
import { Palette, Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { applyLearnTheme, saveLearnTheme, DEFAULT_LEARN_THEME } from '@/lib/learnTheme';
import { decodeThemeMessage, type SharedThemeBundle } from '@/lib/themeShare';
import { saveMainPreset } from '@/lib/customPresets';
import { cn } from '@/lib/utils';

interface ThemeMessageCardProps {
  content: string;
  /** True when the current viewer is the sender (different bubble side). */
  isMine: boolean;
  timestamp: string;
}

// Mirrors the CSS variable map in ExtendedThemeSelector.tsx — kept local so we
// don't pull in the entire editor module. If the editor's variable list grows,
// extend this too.
const THEME_VAR_MAP: Record<string, string[]> = {
  primary: ['--primary', '--ring'],
  secondary: ['--secondary'],
  accent: ['--accent'],
  background: ['--background', '--custom-background'],
  card: ['--card', '--custom-card', '--popover'],
  foreground: ['--foreground', '--popover-foreground', '--card-foreground'],
  muted: ['--muted'],
  mutedForeground: ['--muted-foreground'],
  border: ['--border', '--input'],
  ayahCard: ['--custom-ayah-card'],
  surahCard: ['--custom-surah-card'],
  surahHeader: ['--custom-surah-header'],
  surahHeaderText: ['--custom-surah-header-text'],
  arabicText: ['--custom-arabic-text'],
  translationText: ['--custom-translation-text'],
  transliterationText: ['--custom-transliteration-text'],
};

const MAIN_THEME_STORAGE_KEY = 'unified-theme-colors';

const ThemeMessageCard: React.FC<ThemeMessageCardProps> = ({ content, isMine, timestamp }) => {
  const bundle = useMemo<SharedThemeBundle | null>(() => decodeThemeMessage(content), [content]);
  const [applied, setApplied] = useState(false);

  if (!bundle) {
    // Malformed payload — fall back to a neutral placeholder so the chat doesn't break.
    return (
      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-4 py-2 text-sm italic',
          isMine
            ? 'bg-primary/80 text-primary-foreground rounded-br-sm'
            : 'bg-card border border-border rounded-bl-sm text-muted-foreground',
        )}
      >
        Shared a theme (could not be read)
      </div>
    );
  }

  const { theme, learn, fromUsername } = bundle;

  // Pick up to 5 representative swatches for the preview row.
  const swatchKeys: (keyof typeof theme)[] = ['primary', 'background', 'card', 'ayahCard', 'arabicText'];
  const swatches = swatchKeys
    .map((k) => theme[k as string])
    .filter((v): v is string => Boolean(v));

  const handleApply = () => {
    try {
      // 1) Apply main theme CSS variables + persist to localStorage so the
      //    editor (and any layout that reads from --custom-*) picks it up.
      const root = document.documentElement;
      Object.entries(theme).forEach(([key, value]) => {
        const vars = THEME_VAR_MAP[key];
        if (!vars || !value) return;
        vars.forEach((cssVar) => root.style.setProperty(cssVar, value));
      });
      if (Object.keys(theme).length > 0) {
        // Merge over whatever the user currently has so missing keys don't
        // wipe their existing customization.
        let existing: Record<string, string> = {};
        try {
          const raw = localStorage.getItem(MAIN_THEME_STORAGE_KEY);
          if (raw) existing = JSON.parse(raw) ?? {};
        } catch {
          existing = {};
        }
        const merged = { ...existing, ...theme };
        localStorage.setItem(MAIN_THEME_STORAGE_KEY, JSON.stringify(merged));
      }

      // 2) Apply Learn-card theme (saveLearnTheme also writes to localStorage
      //    and applies its own CSS vars).
      const hasLearn =
        learn && (learn.quiz || learn.practice || learn.review);
      if (hasLearn) {
        const fullLearn = {
          quiz: { ...DEFAULT_LEARN_THEME.quiz, ...(learn.quiz ?? {}) },
          practice: { ...DEFAULT_LEARN_THEME.practice, ...(learn.practice ?? {}) },
          review: { ...DEFAULT_LEARN_THEME.review, ...(learn.review ?? {}) },
        };
        saveLearnTheme(fullLearn);
        applyLearnTheme(fullLearn);
      }

      // 3) Auto-save to "My Presets" so the recipient can switch back.
      const presetName = fromUsername ? `From @${fromUsername}` : 'Shared theme';
      saveMainPreset(presetName, { theme, learn });

      setApplied(true);
      toast.success(`Theme applied & saved as "${presetName}"`);
    } catch (err) {
      console.error('Failed to apply shared theme', err);
      toast.error('Could not apply this theme.');
    }
  };

  return (
    <div
      className={cn(
        'max-w-[80%] rounded-2xl overflow-hidden border',
        isMine
          ? 'bg-primary/10 border-primary/30 rounded-br-sm'
          : 'bg-card border-border rounded-bl-sm',
      )}
    >
      <div className="px-3 pt-3 pb-2 flex items-center gap-2">
        <div className="w-7 h-7 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
          <Palette className="w-3.5 h-3.5 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-tight">
            {isMine ? 'You shared a theme' : `${fromUsername ? `@${fromUsername}` : 'A friend'} shared a theme`}
          </p>
          <p className="text-[10px] text-muted-foreground leading-tight">
            Main colors{learn && (learn.quiz || learn.practice || learn.review) ? ' + Learn cards' : ''}
          </p>
        </div>
      </div>

      {/* Swatch preview */}
      {swatches.length > 0 && (
        <div
          className="mx-3 mb-2 rounded-lg p-2 flex items-center justify-center gap-1.5 border border-border/50"
          style={{
            backgroundColor: theme["background"] ? `hsl(${theme["background"]})` : undefined,
          }}
        >
          {swatches.map((hsl, i) => (
            <div
              key={i}
              className="w-6 h-6 rounded-full border border-border/40 shadow-xs"
              style={{ backgroundColor: `hsl(${hsl})` }}
            />
          ))}
        </div>
      )}

      <div className="px-3 pb-3">
        {!isMine && (
          <Button
            size="sm"
            onClick={handleApply}
            disabled={applied}
            className="w-full h-8"
            variant={applied ? 'outline' : 'default'}
          >
            {applied ? (
              <>
                <Check className="w-3.5 h-3.5 mr-1.5" />
                Applied
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Apply &amp; save preset
              </>
            )}
          </Button>
        )}
        <p
          className={cn(
            'text-[10px] mt-1.5 text-right',
            isMine ? 'text-primary/70' : 'text-muted-foreground',
          )}
        >
          {new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
};

export default ThemeMessageCard;
