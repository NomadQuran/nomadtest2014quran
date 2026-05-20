import React from 'react';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CourseShellProps {
  /** Icon shown inside the hero pill. */
  icon: LucideIcon;
  /** Course title. */
  title: string;
  /** Optional one-line subtitle under the title. */
  subtitle?: string;
  /** Called when the user taps the back-arrow. */
  onClose: () => void;
  /**
   * Optional slot rendered to the right of the back button on the same row
   * (e.g. a "Quiz" or "Start" button). Hero stays centered below.
   */
  topRight?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared full-screen overlay used by every course's home view.
 *
 * Mirrors the Learn-Arabic course look so all course landings share the
 * same design language:
 *  - re-paints the app background image inside the overlay so the underlying
 *    Learn-page tabs are fully hidden while the global background still shows
 *    through;
 *  - frosted hero pill with icon + title + subtitle;
 *  - centred max-w-lg column for content.
 *
 * Children are placed below the hero and own their own card / list styling.
 */
const CourseShell: React.FC<CourseShellProps> = ({
  icon: Icon,
  title,
  subtitle,
  onClose,
  topRight,
  children,
}) => {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto scrollbar-none">
      {/* App background image — repainted inside the overlay so the
          intermediate Learn page no longer occludes the global
          BackgroundLayer (which sits at z-index -10). */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-center"
        style={{
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        }}
      />
      {/* Legibility veil */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, hsl(var(--background) / 0.55) 0%, hsl(var(--background) / 0.78) 60%, hsl(var(--background) / 0.88) 100%)',
        }}
      />

      <div className="max-w-lg mx-auto px-4 pt-6 pb-10">
        {/* Back row */}
        <div className="mb-4 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="shrink-0 -ml-2 hover:bg-card/40"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          {topRight}
        </div>

        {/* Hero */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-3">
            <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center shadow-soft">
              <Icon className="w-6 h-6 text-primary" />
            </div>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-muted-foreground mt-1 max-w-xs">
              {subtitle}
            </p>
          )}
        </div>

        {children}
      </div>
    </div>
  );
};

export default CourseShell;
