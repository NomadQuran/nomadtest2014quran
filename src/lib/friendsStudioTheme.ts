import { setThemeColorVar, removeThemeColorVar } from '@/lib/themeUtils';
/**
 * Friends-page Theme Studio — granular per-element color control for the
 * Friends/Social experience. Persisted to localStorage and applied as
 * CSS variables (`--friends-studio-*`).
 */

export interface FriendsStudioTheme {
  // Friend card (list rows + search results)
  friendBg: string;
  friendBorder: string;
  friendAvatarBg: string;
  friendAvatarText: string;
  friendUsername: string;
  friendMeta: string;
  friendStreakIcon: string;
  friendIconMessage: string;
  friendIconChallenge: string;
  friendIconReport: string;
  friendAddBg: string;
  friendAddText: string;

  // Request card (pending received / sent)
  requestBg: string;
  requestBorder: string;
  requestUsername: string;
  requestSubtitle: string;
  requestAcceptBg: string;
  requestAcceptIcon: string;
  requestDeclineBg: string;
  requestDeclineIcon: string;
  requestPendingBadgeBg: string;
  requestPendingBadgeText: string;

  // Activity feed card
  activityBg: string;
  activityBorder: string;
  activityAvatarBg: string;
  activityUsername: string;
  activityText: string;
  activityTimestamp: string;
  activityIcon: string;

  // Challenge / battle card
  challengeBg: string;
  challengeBorder: string;
  challengeUsername: string;
  challengeSubtitle: string;
  challengeBadgeBg: string;
  challengeBadgeText: string;
  challengeScoreBg: string;
  challengeScoreText: string;
  challengeScoreLabel: string;
  challengeCtaBg: string;
  challengeCtaText: string;

  // League card (compact)
  leagueBg: string;
  leagueBorder: string;
  leagueIconBg: string;
  leagueIcon: string;
  leagueName: string;
  leagueMeta: string;
  leagueBadgeBg: string;
  leagueBadgeText: string;

  // Chat bubble
  chatHeaderBg: string;
  chatHeaderText: string;
  chatMineBg: string;
  chatMineText: string;
  chatMineTimestamp: string;
  chatTheirsBg: string;
  chatTheirsBorder: string;
  chatTheirsText: string;
  chatTheirsTimestamp: string;
  chatInputBg: string;
  chatInputText: string;
  chatSendBg: string;
  chatSendIcon: string;
}

const sand = '35 50% 82%';
const ink = '25 45% 22%';
const inkSoft = '25 30% 32%';
const cardDark = '140 14% 15%';
const borderDark = '140 12% 24%';
const muted = '40 15% 62%';
const fg = '40 25% 88%';
const primary = '135 18% 48%';
const gold = '42 85% 60%';
const danger = '0 70% 50%';

export const DEFAULT_FRIENDS_STUDIO_THEME: FriendsStudioTheme = {
  friendBg: cardDark,
  friendBorder: borderDark,
  friendAvatarBg: primary,
  friendAvatarText: fg,
  friendUsername: fg,
  friendMeta: muted,
  friendStreakIcon: '25 90% 55%',
  friendIconMessage: fg,
  friendIconChallenge: gold,
  friendIconReport: muted,
  friendAddBg: primary,
  friendAddText: fg,

  requestBg: cardDark,
  requestBorder: borderDark,
  requestUsername: fg,
  requestSubtitle: muted,
  requestAcceptBg: primary,
  requestAcceptIcon: fg,
  requestDeclineBg: borderDark,
  requestDeclineIcon: muted,
  requestPendingBadgeBg: borderDark,
  requestPendingBadgeText: muted,

  activityBg: cardDark,
  activityBorder: borderDark,
  activityAvatarBg: primary,
  activityUsername: fg,
  activityText: fg,
  activityTimestamp: muted,
  activityIcon: gold,

  challengeBg: cardDark,
  challengeBorder: borderDark,
  challengeUsername: fg,
  challengeSubtitle: muted,
  challengeBadgeBg: primary,
  challengeBadgeText: fg,
  challengeScoreBg: borderDark,
  challengeScoreText: gold,
  challengeScoreLabel: muted,
  challengeCtaBg: gold,
  challengeCtaText: ink,

  leagueBg: cardDark,
  leagueBorder: borderDark,
  leagueIconBg: primary,
  leagueIcon: gold,
  leagueName: fg,
  leagueMeta: muted,
  leagueBadgeBg: borderDark,
  leagueBadgeText: gold,

  chatHeaderBg: cardDark,
  chatHeaderText: fg,
  chatMineBg: primary,
  chatMineText: fg,
  chatMineTimestamp: '40 30% 80%',
  chatTheirsBg: cardDark,
  chatTheirsBorder: borderDark,
  chatTheirsText: fg,
  chatTheirsTimestamp: muted,
  chatInputBg: cardDark,
  chatInputText: fg,
  chatSendBg: primary,
  chatSendIcon: fg,
};

export const FRIENDS_STUDIO_VAR_MAP: Record<keyof FriendsStudioTheme, string> = {
  friendBg: '--friends-studio-friend-bg',
  friendBorder: '--friends-studio-friend-border',
  friendAvatarBg: '--friends-studio-friend-avatar-bg',
  friendAvatarText: '--friends-studio-friend-avatar-text',
  friendUsername: '--friends-studio-friend-username',
  friendMeta: '--friends-studio-friend-meta',
  friendStreakIcon: '--friends-studio-friend-streak',
  friendIconMessage: '--friends-studio-friend-icon-msg',
  friendIconChallenge: '--friends-studio-friend-icon-challenge',
  friendIconReport: '--friends-studio-friend-icon-report',
  friendAddBg: '--friends-studio-friend-add-bg',
  friendAddText: '--friends-studio-friend-add-text',

  requestBg: '--friends-studio-req-bg',
  requestBorder: '--friends-studio-req-border',
  requestUsername: '--friends-studio-req-username',
  requestSubtitle: '--friends-studio-req-subtitle',
  requestAcceptBg: '--friends-studio-req-accept-bg',
  requestAcceptIcon: '--friends-studio-req-accept-icon',
  requestDeclineBg: '--friends-studio-req-decline-bg',
  requestDeclineIcon: '--friends-studio-req-decline-icon',
  requestPendingBadgeBg: '--friends-studio-req-pending-bg',
  requestPendingBadgeText: '--friends-studio-req-pending-text',

  activityBg: '--friends-studio-act-bg',
  activityBorder: '--friends-studio-act-border',
  activityAvatarBg: '--friends-studio-act-avatar-bg',
  activityUsername: '--friends-studio-act-username',
  activityText: '--friends-studio-act-text',
  activityTimestamp: '--friends-studio-act-timestamp',
  activityIcon: '--friends-studio-act-icon',

  challengeBg: '--friends-studio-ch-bg',
  challengeBorder: '--friends-studio-ch-border',
  challengeUsername: '--friends-studio-ch-username',
  challengeSubtitle: '--friends-studio-ch-subtitle',
  challengeBadgeBg: '--friends-studio-ch-badge-bg',
  challengeBadgeText: '--friends-studio-ch-badge-text',
  challengeScoreBg: '--friends-studio-ch-score-bg',
  challengeScoreText: '--friends-studio-ch-score-text',
  challengeScoreLabel: '--friends-studio-ch-score-label',
  challengeCtaBg: '--friends-studio-ch-cta-bg',
  challengeCtaText: '--friends-studio-ch-cta-text',

  leagueBg: '--friends-studio-lg-bg',
  leagueBorder: '--friends-studio-lg-border',
  leagueIconBg: '--friends-studio-lg-icon-bg',
  leagueIcon: '--friends-studio-lg-icon',
  leagueName: '--friends-studio-lg-name',
  leagueMeta: '--friends-studio-lg-meta',
  leagueBadgeBg: '--friends-studio-lg-badge-bg',
  leagueBadgeText: '--friends-studio-lg-badge-text',

  chatHeaderBg: '--friends-studio-chat-header-bg',
  chatHeaderText: '--friends-studio-chat-header-text',
  chatMineBg: '--friends-studio-chat-mine-bg',
  chatMineText: '--friends-studio-chat-mine-text',
  chatMineTimestamp: '--friends-studio-chat-mine-ts',
  chatTheirsBg: '--friends-studio-chat-theirs-bg',
  chatTheirsBorder: '--friends-studio-chat-theirs-border',
  chatTheirsText: '--friends-studio-chat-theirs-text',
  chatTheirsTimestamp: '--friends-studio-chat-theirs-ts',
  chatInputBg: '--friends-studio-chat-input-bg',
  chatInputText: '--friends-studio-chat-input-text',
  chatSendBg: '--friends-studio-chat-send-bg',
  chatSendIcon: '--friends-studio-chat-send-icon',
};

export const FRIENDS_STUDIO_STORAGE_KEY = 'friends-studio-theme-v1';

export function loadFriendsStudioTheme(): FriendsStudioTheme {
  if (typeof window === 'undefined') return DEFAULT_FRIENDS_STUDIO_THEME;
  try {
    const raw = localStorage.getItem(FRIENDS_STUDIO_STORAGE_KEY);
    if (!raw) return DEFAULT_FRIENDS_STUDIO_THEME;
    const parsed = JSON.parse(raw) as Partial<FriendsStudioTheme>;
    return { ...DEFAULT_FRIENDS_STUDIO_THEME, ...parsed };
  } catch {
    return DEFAULT_FRIENDS_STUDIO_THEME;
  }
}

export function saveFriendsStudioTheme(theme: FriendsStudioTheme): void {
  try {
    localStorage.setItem(FRIENDS_STUDIO_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    /* ignore quota */
  }
}

export function applyFriendsStudioThemeToDom(
  theme: FriendsStudioTheme,
  root: HTMLElement = document.documentElement
): void {
  (Object.keys(FRIENDS_STUDIO_VAR_MAP) as (keyof FriendsStudioTheme)[]).forEach((key) => {
    setThemeColorVar(root, FRIENDS_STUDIO_VAR_MAP[key], theme[key]);
  });
}

export function resetFriendsStudioTheme(): FriendsStudioTheme {
  return { ...DEFAULT_FRIENDS_STUDIO_THEME };
}

if (typeof window !== 'undefined') {
  try {
    if (localStorage.getItem(FRIENDS_STUDIO_STORAGE_KEY) !== null) {
      applyFriendsStudioThemeToDom(loadFriendsStudioTheme());
    }
  } catch {
    /* ignore */
  }
}
