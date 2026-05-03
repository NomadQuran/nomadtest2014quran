import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, GraduationCap, Settings, BarChart3, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { icon: BookOpen, label: 'Quran', path: '/' },
  { icon: GraduationCap, label: 'Learn', path: '/learn' },
  { icon: Users, label: 'Friends', path: '/friends' },
  { icon: BarChart3, label: 'Progress', path: '/progress' },
  { icon: Settings, label: 'Settings', path: '/settings' },
];

const BottomNav: React.FC = () => {
  const location = useLocation();

  return (
    <nav className="fixed bottom-4 left-0 right-0 z-[100] px-4" style={{ touchAction: 'manipulation' }}>
      <div 
        className="flex items-center justify-around h-16 max-w-xs mx-auto rounded-2xl border border-border/30 shadow-lg"
        style={{
          backgroundColor: 'hsl(var(--background) / 0.7)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {navItems.map(({ icon: Icon, label, path }) => {
          const isActive = location.pathname === path || 
            (path === '/' && location.pathname.startsWith('/surah'));
          
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                "press flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors duration-200",
                isActive 
                  ? "text-primary" 
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.34,1.4,0.64,1)]", isActive && "scale-110")} />
              <span className="text-[10px] font-medium leading-none">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
