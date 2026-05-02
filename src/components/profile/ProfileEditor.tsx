import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Check, Loader2, User } from 'lucide-react';
import { toast } from 'sonner';
import { useProfile } from '@/context/ProfileContext';
import { isUsernameClean } from '@/lib/usernameFilter';

import { PRESET_AVATARS, presetStorageValue, detectPresetId, resolveAvatarUrl } from '@/lib/avatarPresets';

interface ProfileEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ProfileEditor: React.FC<ProfileEditorProps> = ({ open, onOpenChange }) => {
  const { profile, updateProfile } = useProfile();
  const [username, setUsername] = useState(profile?.username || '');
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Sync username when profile loads/changes
  React.useEffect(() => {
    if (profile?.username) {
      setUsername(profile.username);
    }
  }, [profile?.username]);

  // Detect if current avatar is a preset
  React.useEffect(() => {
    if (profile?.avatar_url) {
      const match = PRESET_AVATARS.find(a => profile.avatar_url?.includes(a.id));
      if (match) {
        setSelectedAvatar(match.id);
      }
    }
  }, [profile?.avatar_url]);

  const usernameChangesUsed = profile?.username_changes ?? 0;
  const usernameChangesRemaining = Math.max(0, 2 - usernameChangesUsed);
  const hasExistingUsername = !!profile?.username;
  const isUsernameChanged = username.trim() !== (profile?.username || '');
  const usernameChangeLocked = hasExistingUsername && usernameChangesRemaining <= 0;

  const handleSave = async () => {
    if (!username.trim()) {
      toast.error('Username is required');
      return;
    }
    if (username.length < 3) {
      toast.error('Username must be at least 3 characters');
      return;
    }
    if (!isUsernameClean(username)) {
      toast.error('This username contains inappropriate content. Please choose another.');
      return;
    }
    if (isUsernameChanged && usernameChangeLocked) {
      toast.error('You have used all your username changes (max 2).');
      return;
    }

    setLoading(true);

    const updates: Record<string, unknown> = { username: username.trim() };

    // If a preset avatar was selected, save its path
    if (selectedAvatar) {
      const preset = PRESET_AVATARS.find(a => a.id === selectedAvatar);
      if (preset) {
        updates.avatar_url = preset.src;
      }
    }

    const { error } = await updateProfile(updates as any);
    setLoading(false);

    if (error) {
      if (error.message?.includes('Username change limit')) {
        toast.error('You have used all your username changes (max 2).');
      } else {
        toast.error('Failed to update profile');
      }
    } else {
      toast.success('Profile updated!');
      onOpenChange(false);
    }
  };

  const currentAvatarUrl = profile?.avatar_url || undefined;
  const isExistingCustomAvatar = currentAvatarUrl && !PRESET_AVATARS.some(a => currentAvatarUrl.includes(a.id));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Profile</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Current Avatar */}
          <div className="flex flex-col items-center gap-2">
            <Avatar className="w-20 h-20 border-4 border-primary/20">
              <AvatarImage src={selectedAvatar ? PRESET_AVATARS.find(a => a.id === selectedAvatar)?.src : currentAvatarUrl} />
              <AvatarFallback className="bg-primary/10 text-primary text-2xl">
                {profile?.username?.charAt(0).toUpperCase() || <User className="w-10 h-10" />}
              </AvatarFallback>
            </Avatar>
            <p className="text-sm text-muted-foreground">Choose an avatar below</p>
          </div>

          {/* Avatar Picker Grid */}
          <div className="space-y-2">
            <Label>Select Avatar</Label>
            <div className="grid grid-cols-4 gap-3">
              {PRESET_AVATARS.map((avatar) => (
                <button
                  key={avatar.id}
                  onClick={() => setSelectedAvatar(avatar.id)}
                  className={`relative rounded-full overflow-hidden aspect-square border-2 transition-all ${
                    selectedAvatar === avatar.id
                      ? 'border-primary ring-2 ring-primary/30 scale-105'
                      : 'border-border hover:border-primary/50 hover:scale-105'
                  }`}
                  title={avatar.label}
                >
                  <img
                    src={avatar.src}
                    alt={avatar.label}
                    className="w-full h-full object-cover"
                  />
                  {selectedAvatar === avatar.id && (
                    <div className="absolute inset-0 bg-primary/30 flex items-center justify-center">
                      <Check className="w-5 h-5 text-primary-foreground drop-shadow-lg" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Keep existing custom avatar option */}
          {isExistingCustomAvatar && (
            <button
              onClick={() => setSelectedAvatar(null)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all ${
                !selectedAvatar
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/50'
              }`}
            >
              <Avatar className="w-10 h-10">
                <AvatarImage src={currentAvatarUrl} />
                <AvatarFallback><User className="w-5 h-5" /></AvatarFallback>
              </Avatar>
              <span className="text-sm text-foreground">Keep current photo</span>
              {!selectedAvatar && <Check className="w-4 h-4 text-primary ml-auto" />}
            </button>
          )}

          {/* Username */}
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              disabled={usernameChangeLocked}
            />
            {hasExistingUsername && (
              <p className={`text-xs ${usernameChangeLocked ? 'text-destructive' : 'text-muted-foreground'}`}>
                {usernameChangeLocked
                  ? 'You have used all 2 username changes.'
                  : `${usernameChangesRemaining} username change${usernameChangesRemaining === 1 ? '' : 's'} remaining`}
              </p>
            )}
          </div>

          {/* Stats (read-only) */}
          <div className="grid grid-cols-3 gap-4 p-4 bg-muted/50 rounded-xl">
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{profile?.xp || 0}</p>
              <p className="text-xs text-muted-foreground">XP</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{profile?.level || 1}</p>
              <p className="text-xs text-muted-foreground">Level</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{profile?.streak || 0}</p>
              <p className="text-xs text-muted-foreground">Streak</p>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={handleSave} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileEditor;
