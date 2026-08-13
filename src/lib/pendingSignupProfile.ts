const KEY = 'nomad-pending-signup-profile';

export interface PendingSignupProfile {
  username: string;
  avatar_url: string;
}

export const savePendingSignupProfile = (data: PendingSignupProfile) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
};

export const getPendingSignupProfile = (): PendingSignupProfile | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.username === 'string' && parsed.username.length >= 3) {
      return { username: parsed.username, avatar_url: typeof parsed.avatar_url === 'string' ? parsed.avatar_url : '' };
    }
  } catch {
    // ignore
  }
  return null;
};

export const clearPendingSignupProfile = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
};
