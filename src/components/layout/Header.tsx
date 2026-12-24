import React from 'react';
import { useNavigate, useLocation } from '@/lib/router-compat';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface HeaderProps {
  title?: string | undefined;
  subtitle?: string | undefined;
  showBack?: boolean | undefined;
  onBack?: (() => void) | undefined;
  onTitleClick?: (() => void) | undefined;
  rightAction?: React.ReactNode | undefined;
  className?: string | undefined;
}

const Header: React.FC<HeaderProps> = ({ 
  title, 
  subtitle, 
  showBack = false, 
  onBack,
  onTitleClick,
  rightAction,
  className 
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isHome = location.pathname === '/';

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate('/');
    }
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 backdrop-blur-lg",
        className
      )}
      style={{
        background:
          'linear-gradient(180deg, hsl(var(--background) / 0.78) 0%, hsl(var(--background) / 0.55) 70%, hsl(var(--background) / 0) 100%)',
      }}
    >
      <div className="flex items-center justify-between h-16 px-4 max-w-lg mx-auto">
        <div className="flex items-center gap-3">
          {showBack && (
            <Button
              variant="secondary"
              size="icon"
              onClick={handleBack}
              className="shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
          )}
          <div
            onClick={onTitleClick}
            className={cn(onTitleClick && "cursor-pointer active:opacity-70 transition-opacity")}
          >
            {title && (
              <h1 className={cn(
                "font-semibold text-foreground",
                isHome ? "text-xl" : "text-lg"
              )}>
                {title}
              </h1>
            )}
            {subtitle && (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>
        
        {rightAction && (
          <div className="flex items-center gap-2">
            {rightAction}
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
