import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, GraduationCap, Settings, BarChart3, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { icon: BookOpen, label: 'Surahs', path: '/' },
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
        className="flex items-center justify-around h-14 max-w-xs mx-auto rounded-2xl border border-border/30 shadow-lg"
        style={{
          backgroundColor: 'hsl(var(--background) / 0.7)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        {navItems.map(({ icon: Icon, path }) => {
          const isActive = location.pathname === path || 
            (path === '/' && location.pathname.startsWith('/surah'));
          
          return (
            <Link
              key={path}
              to={path}
              className={cn(
                "flex items-center justify-center p-3 rounded-full transition-all duration-200",
                isActive 
                  ? "text-primary" 
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="w-6 h-6" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
