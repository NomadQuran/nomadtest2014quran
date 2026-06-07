import React, { useState, useEffect } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Send, ExternalLink, Check, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { toPng } from 'html-to-image';
import { useQuran } from '@/context/QuranContext';
import { ensureOtSvgDarkTajweedForSurah } from '@/lib/tajweedOverlay';

interface Friend {
  id: string;
  username: string | null;
  avatar_url: string | null;
}

interface ShareAyahDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surahNumber: number;
  ayahNumber: number;
  onShareExternal: () => void;
  cardRef: React.RefObject<HTMLDivElement>;
  solidColor?: string;
}

/** Read the current theme's background & card colors from CSS variables */
const getThemeColors = () => {
  const rootStyles = getComputedStyle(document.documentElement);
  const bgHsl = rootStyles.getPropertyValue('--background').trim();
  const cardHsl = rootStyles.getPropertyValue('--card').trim();
  const ayahCardHsl = rootStyles.getPropertyValue('--custom-ayah-card').trim();
  const themeBg = bgHsl ? `hsl(${bgHsl})` : `hsl(${cardHsl || '0 0% 10%'})`;
  const themeCard = ayahCardHsl ? `hsl(${ayahCardHsl})` : (cardHsl ? `hsl(${cardHsl})` : themeBg);
  return { themeBg, themeCard };
};

/** Capture the ayah card as a PNG data URL */
const captureCardImage = async (
  cardEl: HTMLDivElement,
  solidColor?: string,
  opts?: { darkTajweed?: boolean; surahNumber?: number }
): Promise<string | null> => {
  try {
    const { themeBg, themeCard } = getThemeColors();

    let targetEl: HTMLElement = cardEl;
    let cleanup: (() => void) | null = null;

    // html-to-image's foreignObject pipeline does not honor `font-palette`,
    // so a COLRv1 + font-palette dark tajweed glyph would fall back to the
    // light palette in the PNG. Swap to the OT-SVG dark font (colors baked
    // into the glyphs) on a cloned subtree before capture.
    if (opts?.darkTajweed && opts.surahNumber && !solidColor) {
      await ensureOtSvgDarkTajweedForSurah(opts.surahNumber, { loadFonts: 'await' });

      const clone = cardEl.cloneNode(true) as HTMLElement;
      const swap = (el: HTMLElement) => {
        const style = el.getAttribute('style');
        if (style && style.includes('-v4')) {
          const next = style
            .replace(/font-family:'p(\d+)-v4-colrv2',serif;\s*font-palette:--p\1-v4-colrv2-dark/g, "font-family:'p$1-v4-otsvg-dark',serif")
            .replace(/p(\d+)-v4-colrv2/g, 'p$1-v4-otsvg-dark')
            .replace(/p(\d+)-v4(?!-)/g, 'p$1-v4-otsvg-dark');
          el.setAttribute('style', next);
        }
      };
      swap(clone);
      clone.querySelectorAll<HTMLElement>('[style*="-v4"]').forEach(swap);

      const wrap = document.createElement('div');
      wrap.style.cssText = `position:fixed;left:-99999px;top:0;width:${cardEl.offsetWidth}px;pointer-events:none;`;
      wrap.appendChild(clone);
      document.body.appendChild(wrap);
      targetEl = clone;
      cleanup = () => { document.body.removeChild(wrap); };
    }

    try {
      return await toPng(targetEl, {
        backgroundColor: themeBg,
        pixelRatio: 2,
        style: {
          borderColor: 'transparent',
          backgroundColor: solidColor || themeCard,
          backdropFilter: 'none',
          opacity: '1',
        } as Partial<CSSStyleDeclaration>,
      });
    } finally {
      cleanup?.();
    }
  } catch {
    return null;
  }
};

/** Upload a data URL image to Supabase storage and return the public URL */
const uploadCardImage = async (
  dataUrl: string,
  surahNumber: number,
  ayahNumber: number
): Promise<string | null> => {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const fileName = `${Date.now()}-${surahNumber}-${ayahNumber}.png`;
    
    const { error } = await supabase.storage
      .from('shared-ayahs')
      .upload(fileName, blob, { contentType: 'image/png' });
    
    if (error) return null;
    
    const { data: urlData } = supabase.storage
      .from('shared-ayahs')
      .getPublicUrl(fileName);
    
    return urlData.publicUrl;
  } catch {
    return null;
  }
};

const ShareAyahDialog: React.FC<ShareAyahDialogProps> = ({
  open,
  onOpenChange,
  surahNumber,
  ayahNumber,
  onShareExternal,
  cardRef,
  solidColor,
}) => {
  const { useTajweed, tajweedColorMode } = useQuran();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());
  const [sendingTo, setSendingTo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSentTo(new Set());
      setSendingTo(null);
      return;
    }
    
    const fetchFriends = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const { data: outgoing } = await supabase
        .from('user_follows')
        .select('following_id')
        .eq('follower_id', user.id)
        .eq('status', 'accepted');

      if (!outgoing?.length) { setFriends([]); setLoading(false); return; }

      const friendIds = outgoing.map(f => f.following_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', friendIds);

      setFriends(profiles || []);
      setLoading(false);
    };

    fetchFriends();
  }, [open]);

  const handleSendToFriend = async (friendId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setSendingTo(friendId);

    const appUrl = `${window.location.origin}/surah/${surahNumber}?ayah=${ayahNumber}`;

    // Capture and upload the card image
    let imageUrl: string | null = null;
    if (cardRef.current) {
      const dataUrl = await captureCardImage(cardRef.current, solidColor, {
        darkTajweed: useTajweed && tajweedColorMode === 'dark',
        surahNumber,
      });
      if (dataUrl) {
        imageUrl = await uploadCardImage(dataUrl, surahNumber, ayahNumber);
      }
    }

    // Build message: image URL on first line (if available), then deep link
    const content = imageUrl
      ? `[ayah-image]${imageUrl}[/ayah-image]\n${appUrl}`
      : `📖 Shared Quran ${surahNumber}:${ayahNumber}\n${appUrl}`;

    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: friendId,
      content,
    });

    setSendingTo(null);

    if (error) {
      toast.error('Failed to send');
    } else {
      setSentTo(prev => new Set(prev).add(friendId));
      toast.success('Ayah shared!');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle className="text-base">Share Ayah {surahNumber}:{ayahNumber}</DialogTitle>
        </DialogHeader>

        {/* External share option */}
        <Button
          variant="outline"
          className="w-full justify-start gap-3"
          onClick={() => {
            onOpenChange(false);
            setTimeout(() => onShareExternal(), 350);
          }}
        >
          <ExternalLink className="w-4 h-4 text-primary" />
          Share externally (SMS, etc.)
        </Button>

        {/* Friends list */}
        <div className="space-y-1 max-h-64 overflow-y-auto">
          <p className="text-xs text-muted-foreground px-1 pt-1">Send to a friend</p>
          {loading ? (
            <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
          ) : friends.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No friends yet</p>
          ) : (
            friends.map(friend => {
              const alreadySent = sentTo.has(friend.id);
              const isSending = sendingTo === friend.id;
              return (
                <button
                  key={friend.id}
                  onClick={() => !alreadySent && !isSending && handleSendToFriend(friend.id)}
                  disabled={alreadySent || isSending}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                    alreadySent || isSending
                      ? "opacity-60 cursor-default"
                      : "hover:bg-accent"
                  )}
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={resolveAvatarUrl(friend.avatar_url)} />
                    <AvatarFallback className="text-xs">
                      {(friend.username || '?')[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex-1 text-sm text-left truncate">
                    {friend.username || 'User'}
                  </span>
                  {alreadySent ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  ) : (
                    <Send className="w-4 h-4 text-muted-foreground" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareAyahDialog;
