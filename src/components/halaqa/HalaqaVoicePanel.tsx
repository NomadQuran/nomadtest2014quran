/**
 * Collapsible Jitsi Meet voice panel for Halaqa sessions.
 *
 * Uses the public meet.jit.si instance via the Jitsi External API (iframe SDK).
 * The Jitsi room name is derived from the halaqa session id (a UUID), making
 * it effectively unguessable. Audio-only by default; users can enable video
 * inside the Jitsi UI.
 *
 * Notes:
 *  • The external_api.js script is loaded once on mount and cached on window.
 *  • The iframe is unmounted (and the Jitsi instance disposed) whenever the
 *    panel is collapsed, so we don't keep a mic open in the background.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Mic, MicOff, ChevronDown, ChevronUp, MicOff as MuteAllIcon, LayoutGrid, Hand, UserX, Users, Volume2, Minimize2, Maximize2, Phone, PhoneOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const JITSI_DOMAIN = 'meet.jit.si';
const SCRIPT_SRC = `https://${JITSI_DOMAIN}/external_api.js`;

declare global {
  interface Window {
    JitsiMeetExternalAPI?: any;
  }
}

let scriptPromise: Promise<void> | null = null;
const loadJitsiScript = (): Promise<void> => {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  if (window.JitsiMeetExternalAPI) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Jitsi script failed')));
      return;
    }
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Jitsi script failed'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
};

interface HalaqaVoicePanelProps {
  sessionId: string;
  displayName: string;
  avatarUrl?: string | null;
  isLeader: boolean;
}

export const HalaqaVoicePanel: React.FC<HalaqaVoicePanelProps> = ({
  sessionId,
  displayName,
  avatarUrl,
  isLeader,
}) => {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [participants, setParticipants] = useState<
    Array<{ id: string; displayName: string; isMuted: boolean; isSpeaking: boolean; isLocal: boolean; handRaisedAt: number | null }>
  >([]);
  const [muted, setMuted] = useState(true);
  const [tileView, setTileView] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<any>(null);
  // Per-participant mute / dominant-speaker / raised-hand state, kept in refs
  // so listener callbacks can mutate without re-binding to React state.
  const muteMapRef = useRef<Map<string, boolean>>(new Map());
  const speakerIdRef = useRef<string | null>(null);
  // Map<participantId, timestamp ms when raised>; absent = not raised.
  const handRaisedMapRef = useRef<Map<string, number>>(new Map());

  const refreshRoster = (api: any) => {
    try {
      const list = api.getParticipantsInfo?.() ?? [];
      const myId = api._myUserID || api.myUserId?.();
      setParticipants(
        list.map((p: any) => {
          const id = p.participantId;
          const isLocal = id === myId;
          const isMuted = isLocal ? muted : (muteMapRef.current.get(id) ?? true);
          return {
            id,
            displayName:
              p.formattedDisplayName || p.displayName || (isLocal ? `${displayName} (you)` : 'Member'),
            isMuted,
            isSpeaking: !isMuted && speakerIdRef.current === id,
            isLocal,
            handRaisedAt: handRaisedMapRef.current.get(id) ?? null,
          };
        })
        // Raised hands first (oldest raise on top), then everyone else.
        .sort((a: any, b: any) => {
          if (a.handRaisedAt && b.handRaisedAt) return a.handRaisedAt - b.handRaisedAt;
          if (a.handRaisedAt) return -1;
          if (b.handRaisedAt) return 1;
          return 0;
        })
      );
    } catch { /* noop */ }
  };

  // Mount / unmount the Jitsi iframe based on `open`.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let api: any = null;

    loadJitsiScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.JitsiMeetExternalAPI) return;

        // Sanitize: Jitsi room names should be URL-safe.
        const room = `nomad-halaqa-${sessionId.replace(/[^a-zA-Z0-9-]/g, '')}`;

        api = new window.JitsiMeetExternalAPI(JITSI_DOMAIN, {
          roomName: room,
          parentNode: containerRef.current,
          width: '100%',
          height: '100%',
          userInfo: { displayName },
          configOverwrite: {
            startWithAudioMuted: true,
            startWithVideoMuted: true,
            prejoinPageEnabled: false,
            disableDeepLinking: true,
            disableInviteFunctions: true,
            enableWelcomePage: false,
            enableClosePage: false,
            startAudioOnly: true,
            toolbarButtons: [
              'microphone',
              'camera',
              'hangup',
              'tileview',
              'raisehand',
              'settings',
              'fullscreen',
            ],
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_BRAND_WATERMARK: false,
            DISABLE_VIDEO_BACKGROUND: true,
            MOBILE_APP_PROMO: false,
            DEFAULT_BACKGROUND: '#0b0b0b',
            DEFAULT_REMOTE_DISPLAY_NAME: 'Member',
            TOOLBAR_BUTTONS: [
              'microphone',
              'camera',
              'hangup',
              'tileview',
              'raisehand',
              'settings',
              'fullscreen',
            ],
          },
        });
        apiRef.current = api;

        const onRosterChange = () => refreshRoster(api);
        api.addListener('participantJoined', onRosterChange);
        api.addListener('participantLeft', (e: { id: string }) => {
          muteMapRef.current.delete(e.id);
          handRaisedMapRef.current.delete(e.id);
          if (speakerIdRef.current === e.id) speakerIdRef.current = null;
          refreshRoster(api);
        });
        api.addListener('displayNameChange', onRosterChange);
        api.addListener('videoConferenceJoined', () => {
          refreshRoster(api);
          if (avatarUrl) {
            try { api.executeCommand('avatarUrl', avatarUrl); } catch { /* noop */ }
          }
        });
        api.addListener('audioMuteStatusChanged', (e: { muted: boolean }) => {
          // Local mute changes — also refresh roster so the "(you)" row updates.
          setMuted(e.muted);
          refreshRoster(api);
        });
        // Remote participants' mute status.
        api.addListener('participantAudioMuteChanged', (e: { id: string; muted: boolean }) => {
          muteMapRef.current.set(e.id, e.muted);
          refreshRoster(api);
        });
        api.addListener('dominantSpeakerChanged', (e: { id: string }) => {
          speakerIdRef.current = e.id ?? null;
          refreshRoster(api);
        });
        api.addListener('tileViewChanged', (e: { enabled: boolean }) => setTileView(e.enabled));
        // Raised-hand events. Jitsi fires `raiseHandUpdated` with `handRaised`
        // as a boolean OR a timestamp (>0 = raised, 0 = lowered).
        api.addListener('raiseHandUpdated', (e: { id: string; handRaised: number | boolean }) => {
          const raised = typeof e.handRaised === 'number' ? e.handRaised > 0 : !!e.handRaised;
          if (raised) {
            if (!handRaisedMapRef.current.has(e.id)) {
              handRaisedMapRef.current.set(
                e.id,
                typeof e.handRaised === 'number' && e.handRaised > 0 ? e.handRaised : Date.now()
              );
            }
          } else {
            handRaisedMapRef.current.delete(e.id);
          }
          refreshRoster(api);
        });
        api.addListener('readyToClose', () => setOpen(false));
      })
      .catch((err) => {
        console.warn('Jitsi load failed:', err);
      });

    return () => {
      cancelled = true;
      try { api?.dispose(); } catch { /* noop */ }
      apiRef.current = null;
      muteMapRef.current.clear();
      handRaisedMapRef.current.clear();
      speakerIdRef.current = null;
      setParticipants([]);
      setMuted(true);
      setTileView(false);
    };
  }, [open, sessionId, displayName, avatarUrl]);

  const toggleMute = () => {
    try { apiRef.current?.executeCommand('toggleAudio'); } catch { /* noop */ }
  };
  const toggleRaiseHand = () => {
    try { apiRef.current?.executeCommand('toggleRaiseHand'); } catch { /* noop */ }
  };

  // ── Leader-only commands ────────────────────────────────────────────
  const muteEveryone = () => {
    try { apiRef.current?.executeCommand('muteEveryone', 'audio'); } catch { /* noop */ }
  };
  const toggleTileView = () => {
    try { apiRef.current?.executeCommand('toggleTileView'); } catch { /* noop */ }
  };
  const lowerAllHands = () => {
    try { apiRef.current?.executeCommand('overwriteConfig', { disableModeratorIndicator: false }); } catch { /* noop */ }
    try { apiRef.current?.executeCommand('cancelPrivateChat'); } catch { /* noop */ }
  };
  const kickParticipant = (id: string) => {
    if (!isLeader) return;
    try { apiRef.current?.executeCommand('kickParticipant', id); } catch { /* noop */ }
  };
  const endRoomForAll = () => {
    if (!isLeader) return;
    try { apiRef.current?.executeCommand('endConference'); } catch { /* noop */ }
  };
  const requestConfirm = (
    next: { type: 'kick'; id: string; name: string } | { type: 'end' }
  ) => {
    if (!isLeader) return;
    setConfirm(next);
  };

  // Pending confirmation for destructive actions.
  // - { type: 'kick', id, name } → confirm kicking a participant
  // - { type: 'end' }            → confirm ending the voice room for all
  const [confirm, setConfirm] = useState<
    | { type: 'kick'; id: string; name: string }
    | { type: 'end' }
    | null
  >(null);

  const runConfirmed = () => {
    if (!confirm) return;
    if (!isLeader) { setConfirm(null); return; }
    if (confirm.type === 'kick') kickParticipant(confirm.id);
    if (confirm.type === 'end') endRoomForAll();
    setConfirm(null);
  };

  const participantCount = participants.length;
  const raisedCount = participants.filter((p) => p.handRaisedAt !== null).length;
  const localHandRaised = participants.some((p) => p.isLocal && p.handRaisedAt !== null);
  const myId = (() => { try { return apiRef.current?._myUserID || apiRef.current?.myUserId?.(); } catch { return null; } })();

  return (
    <div className="border-t border-border bg-card/85 backdrop-blur-md">
      {/* Toggle bar */}
      <div className="w-full flex items-center gap-2 px-3 py-2 text-sm">
        {!open ? (
          // ── Not joined: prominent Join CTA ─────────────────────────
          <Button
            type="button"
            onClick={() => { setOpen(true); setMinimized(false); }}
            className="flex-1 h-10 gap-2 bg-emerald-600 hover:bg-emerald-600/90 text-white font-semibold shadow-sm"
            aria-expanded={false}
          >
            <Phone className="w-4 h-4" />
            Join voice room
            {isLeader && (
              <span className="ml-1 text-[10px] uppercase tracking-wide opacity-80">(start)</span>
            )}
          </Button>
        ) : (
          // ── In call: compact control strip ─────────────────────────
          <>
            <div className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Live
              </span>
            </div>

            {/* Primary mute/unmute — always visible, even when minimized */}
            <Button
              size="sm"
              variant={muted ? 'outline' : 'default'}
              className={cn(
                'h-8 px-3 gap-1.5 font-medium',
                !muted && 'bg-emerald-600 hover:bg-emerald-600/90 text-white'
              )}
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="text-xs">{muted ? 'Unmute' : 'Mute'}</span>
            </Button>

            <div className="flex items-center gap-1.5 ml-auto">
              <Popover>
                <PopoverTrigger asChild>
                  <Button size="sm" variant="outline" className="h-8 px-2 gap-1 text-xs relative" aria-label="Participants">
                    <Users className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{participantCount}</span>
                    {raisedCount > 0 && (
                      <span
                        className="ml-0.5 inline-flex items-center gap-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 text-[10px] font-semibold"
                        aria-label={`${raisedCount} hand${raisedCount === 1 ? '' : 's'} raised`}
                      >
                        <Hand className="w-3 h-3" />
                        {raisedCount}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" side="top" className="w-64 p-0">
                  <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">On voice ({participantCount})</span>
                    <div className="flex items-center gap-2">
                      {raisedCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                          <Hand className="w-3.5 h-3.5" />
                          {raisedCount}
                        </span>
                      )}
                      <Button
                        size="sm"
                        variant={localHandRaised ? 'default' : 'outline'}
                        onClick={toggleRaiseHand}
                        className={cn(
                          'h-7 px-2 text-xs gap-1',
                          localHandRaised && 'bg-amber-500 hover:bg-amber-500/90 text-white'
                        )}
                        aria-pressed={localHandRaised}
                        aria-label={localHandRaised ? 'Lower hand' : 'Raise hand'}
                      >
                        <Hand className={cn('w-3.5 h-3.5', localHandRaised && 'animate-pulse')} />
                        {localHandRaised ? 'Lower' : 'Raise'}
                      </Button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {participants.length === 0 ? (
                      <div className="px-3 py-6 text-xs text-muted-foreground text-center">
                        Connecting…
                      </div>
                    ) : (
                      participants.map((p) => (
                        <div
                          key={p.id}
                          className={cn(
                            'flex items-center gap-2 px-3 py-2 text-sm border-b border-border/40 last:border-b-0',
                            p.handRaisedAt !== null && 'bg-amber-500/10',
                            p.isSpeaking && 'bg-primary/10'
                          )}
                        >
                          <span className={cn(
                            'w-2 h-2 rounded-full shrink-0',
                            p.isSpeaking ? 'bg-primary animate-pulse' : p.isMuted ? 'bg-muted-foreground/30' : 'bg-emerald-500'
                          )} />
                          <span className="flex-1 truncate flex items-center gap-1.5">
                            {p.displayName}
                            {p.handRaisedAt !== null && (
                              <Hand
                                className="w-3.5 h-3.5 text-amber-500 animate-pulse shrink-0"
                                aria-label="Hand raised"
                              />
                            )}
                          </span>
                          {p.isSpeaking ? (
                            <Volume2 className="w-3.5 h-3.5 text-primary shrink-0" />
                          ) : p.isMuted ? (
                            <MicOff className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          ) : (
                            <Mic className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {isLeader && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="h-8 px-2 text-xs gap-1">
                      Lead
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Halaqa controls</DropdownMenuLabel>
                    <DropdownMenuItem onClick={muteEveryone}>
                      <MuteAllIcon className="w-4 h-4 mr-2" />
                      Mute everyone
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={toggleTileView}>
                      <LayoutGrid className="w-4 h-4 mr-2" />
                      {tileView ? 'Speaker view' : 'Tile view'}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={lowerAllHands}>
                      <Hand className="w-4 h-4 mr-2" />
                      Lower hands
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      Remove participant
                    </DropdownMenuLabel>
                    {participants.filter((p) => p.id !== myId).length === 0 && (
                      <DropdownMenuItem disabled className="text-xs">No others on call</DropdownMenuItem>
                    )}
                    {participants.filter((p) => p.id !== myId).map((p) => (
                      <DropdownMenuItem
                        key={p.id}
                        onClick={() => requestConfirm({ type: 'kick', id: p.id, name: p.displayName })}
                      >
                        <UserX className="w-4 h-4 mr-2" />
                        <span className="truncate">{p.displayName}</span>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => requestConfirm({ type: 'end' })}
                      className="text-destructive focus:text-destructive"
                    >
                      End voice for all
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {/* Minimize / expand the iframe view (call stays connected) */}
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setMinimized((v) => !v)}
                aria-label={minimized ? 'Expand voice view' : 'Minimize voice view'}
                title={minimized ? 'Expand' : 'Minimize — keeps call going'}
              >
                {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
              </Button>

              {/* Leave call entirely */}
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => setOpen(false)}
                aria-label="Leave voice room"
                title="Leave voice"
              >
                <PhoneOff className="w-4 h-4" />
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Iframe container — kept mounted while minimized so the call stays live */}
      {open && (
        <div
          ref={containerRef}
          className={cn(
            'w-full bg-black transition-[height] duration-200',
            minimized ? 'h-0 overflow-hidden' : 'h-[280px] sm:h-[340px]'
          )}
          aria-hidden={minimized}
        />
      )}

      {/* Confirmation for destructive leader actions */}
      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.type === 'kick' && `Remove ${confirm.name}?`}
              {confirm?.type === 'end' && 'End voice for everyone?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.type === 'kick' &&
                'They will be disconnected from the voice room. They can rejoin from their own device.'}
              {confirm?.type === 'end' &&
                'This closes the voice room for all participants. The halaqa reading session itself will continue.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={runConfirmed}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {confirm?.type === 'kick' ? 'Remove' : 'End voice'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default HalaqaVoicePanel;
