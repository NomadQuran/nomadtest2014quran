import React from 'react';
import { useLocation, useNavigate } from '@/lib/router-compat';
import { BookOpen, GraduationCap, Settings, BarChart3, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { prefetchRoute, prefetchTabRoutes } from '@/lib/routePrefetch';
import { warmPresetAvatars } from '@/lib/imagePreload';

const navItems = [
  { icon: BookOpen, label: 'Quran', path: '/' },
  { icon: GraduationCap, label: 'Learn', path: '/learn' },
  { icon: Users, label: 'Friends', path: '/friends' },
  { icon: BarChart3, label: 'Progress', path: '/progress' },
  { icon: Settings, label: 'Settings', path: '/settings' },
];

const TAB_PATHS = navItems.map((i) => i.path);

const BottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [hidden, setHidden] = React.useState(false);

  React.useEffect(() => {
    prefetchTabRoutes();
    warmPresetAvatars();
  }, []);

  // Hide the nav when scrolling down, reveal it again on any upward scroll.
  React.useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      if (y < 64) {
        setHidden(false);
      } else if (delta > 6) {
        setHidden(true);
      } else if (delta < -6) {
        setHidden(false);
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reset visibility when switching tabs so it never starts hidden.
  React.useEffect(() => {
    setHidden(false);
  }, [location.pathname]);

  const currentIdx = TAB_PATHS.indexOf(
    location.pathname.startsWith('/surah') ? '/' : location.pathname
  );

  const handleNav = (e: React.MouseEvent, path: string, targetIdx: number) => {
    e.preventDefault();
    if (path === location.pathname) return;
    // Match swipe behavior: tabs to the LEFT animate as 'back', tabs to the RIGHT as 'forward'.
    const swipeDir =
      currentIdx !== -1 && targetIdx < currentIdx ? 'back' : 'forward';
    // Mark the route change as a transition so React keeps the current page
    // painted while the target tab's lazy chunk resolves. Without this the
    // Suspense fallback blanks the screen for a frame or two, which is what
    // made tab switches feel like they popped in and out.
    React.startTransition(() => {
      navigate(path, { state: { swipeDir } });
    });
  };


  return (
    <nav
      data-bottom-nav
      className={cn(
        "fixed bottom-4 left-0 right-0 z-[100] px-4",
        "transition-[opacity,transform] duration-300 ease-out",
        hidden ? "opacity-0 translate-y-6 pointer-events-none" : "opacity-100 translate-y-0"
      )}
      style={{ touchAction: 'manipulation' }}
    >
      <div 
        className="flex items-center justify-around h-16 max-w-xs mx-auto rounded-2xl border border-border/30 shadow-lg"
        style={{
          backgroundColor: 'hsl(var(--background) / 0.7)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {navItems.map(({ icon: Icon, label, path }, idx) => {
          const isActive = location.pathname === path || 
            (path === '/' && location.pathname.startsWith('/surah'));
          
          return (
            <a
              key={path}
              href={path}
              onClick={(e) => handleNav(e, path, idx)}
              onPointerDown={() => prefetchRoute(path)}
              onMouseEnter={() => prefetchRoute(path)}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl select-none",
                "transition-[color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                "active:scale-[0.92]",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-xl bg-primary/10",
                  "transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isActive ? "opacity-100 scale-100" : "opacity-0 scale-75"
                )}
              />
              <Icon
                className={cn(
                  "w-5 h-5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                  isActive ? "-translate-y-px scale-110" : "scale-100"
                )}
                strokeWidth={isActive ? 2.4 : 2}
              />
              <span
                className={cn(
                  "text-[10px] leading-none transition-all duration-300",
                  isActive ? "font-semibold opacity-100" : "font-medium opacity-80"
                )}
              >
                {label}
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
