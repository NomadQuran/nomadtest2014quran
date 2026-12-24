import React, { useState, useEffect, useCallback } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Search, Trash2, KeyRound, Pencil, Upload, User, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import cherryBlossoms from '@/assets/avatars/cherry-blossoms.jpg';
import oceanSunset from '@/assets/avatars/ocean-sunset.jpg';
import lavenderFields from '@/assets/avatars/lavender-fields.jpg';
import redRose from '@/assets/avatars/red-rose.jpg';
import mountainLake from '@/assets/avatars/mountain-lake.jpg';
import jasmine from '@/assets/avatars/jasmine.jpg';
import desertSunrise from '@/assets/avatars/desert-sunrise.jpg';
import forestLight from '@/assets/avatars/forest-light.jpg';
import colorTeal from '@/assets/avatars/color-teal.jpg';
import colorTerracotta from '@/assets/avatars/color-terracotta.jpg';
import colorSage from '@/assets/avatars/color-sage.jpg';
import mountainsGolden from '@/assets/avatars/mountains-golden.jpg';
import mountainsMisty from '@/assets/avatars/mountains-misty.jpg';
import desertGolden from '@/assets/avatars/desert-golden.jpg';
import desertOasis from '@/assets/avatars/desert-oasis.jpg';
import mosqueTwilight from '@/assets/avatars/mosque-twilight.jpg';
import mosqueGolden from '@/assets/avatars/mosque-golden.jpg';
import seaTurquoise from '@/assets/avatars/sea-turquoise.jpg';
import seaSunset from '@/assets/avatars/sea-sunset.jpg';
import boatDhow from '@/assets/avatars/boat-dhow.jpg';

const AVATAR_PRESETS = [
  { src: colorTeal, label: 'Teal' },
  { src: colorTerracotta, label: 'Terracotta' },
  { src: colorSage, label: 'Sage' },
  { src: cherryBlossoms, label: 'Cherry Blossoms' },
  { src: oceanSunset, label: 'Ocean Sunset' },
  { src: lavenderFields, label: 'Lavender Fields' },
  { src: redRose, label: 'Red Rose' },
  { src: mountainLake, label: 'Mountain Lake' },
  { src: jasmine, label: 'Jasmine' },
  { src: desertSunrise, label: 'Desert Sunrise' },
  { src: forestLight, label: 'Forest Light' },
  { src: mountainsGolden, label: 'Golden Mountains' },
  { src: mountainsMisty, label: 'Misty Mountains' },
  { src: desertGolden, label: 'Golden Desert' },
  { src: desertOasis, label: 'Desert Oasis' },
  { src: mosqueTwilight, label: 'Mosque Twilight' },
  { src: mosqueGolden, label: 'Golden Mosque' },
  { src: seaTurquoise, label: 'Turquoise Sea' },
  { src: seaSunset, label: 'Sea Sunset' },
  { src: boatDhow, label: 'Dhow Boat' },
];

interface AdminUser {
  id: string;
  username: string | null;
  avatar_url: string | null;
  xp: number;
  level: number;
  streak: number;
  created_at: string;
  email: string | null;
}

const AdminUserManagement: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Dialogs
  const [deleteUser, setDeleteUser] = useState<AdminUser | null>(null);
  const [editUsernameUser, setEditUsernameUser] = useState<AdminUser | null>(null);
  const [editAvatarUser, setEditAvatarUser] = useState<AdminUser | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [uploading, setUploading] = useState(false);

  const perPage = 20;

  const callAdminFunction = async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Not authenticated');

    const response = await supabase.functions.invoke('admin-manage-user', {
      body,
    });

    if (response.error) throw new Error(response.error.message);
    return response.data;
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const result = await callAdminFunction({
        action: 'list_users',
        target_user_id: '_', // required but unused for list
        page,
        per_page: perPage,
        search: search || undefined,
      });
      setUsers(result.users || []);
      setTotal(result.total || 0);
    } catch (err: any) {
      toast.error('Failed to load users: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;
    setActionLoading(deleteUser.id);
    try {
      await callAdminFunction({ action: 'delete_user', target_user_id: deleteUser.id });
      toast.success(`${deleteUser.username || 'User'} deleted`);
      setDeleteUser(null);
      fetchUsers();
    } catch (err: any) {
      toast.error('Delete failed: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetPassword = async (user: AdminUser) => {
    setActionLoading(user.id);
    try {
      const result = await callAdminFunction({ action: 'reset_password', target_user_id: user.id });
      toast.success(result.message || 'Password reset sent');
    } catch (err: any) {
      toast.error('Reset failed: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateUsername = async () => {
    if (!editUsernameUser || !newUsername.trim()) return;
    setActionLoading(editUsernameUser.id);
    try {
      await callAdminFunction({
        action: 'update_username',
        target_user_id: editUsernameUser.id,
        new_username: newUsername.trim(),
      });
      toast.success('Username updated');
      setEditUsernameUser(null);
      setNewUsername('');
      fetchUsers();
    } catch (err: any) {
      toast.error('Update failed: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSelectAvatar = async (url: string) => {
    if (!editAvatarUser) return;
    setActionLoading(editAvatarUser.id);
    try {
      await callAdminFunction({
        action: 'update_avatar',
        target_user_id: editAvatarUser.id,
        avatar_url: url,
      });
      toast.success('Avatar updated');
      setEditAvatarUser(null);
      fetchUsers();
    } catch (err: any) {
      toast.error('Update failed: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editAvatarUser || !e.target.files?.[0]) return;
    const file = e.target.files[0];
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be under 2MB');
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${editAvatarUser.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);

      await callAdminFunction({
        action: 'update_avatar',
        target_user_id: editAvatarUser.id,
        avatar_url: urlData.publicUrl,
      });

      toast.success('Avatar uploaded & updated');
      setEditAvatarUser(null);
      fetchUsers();
    } catch (err: any) {
      toast.error('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const totalPages = Math.ceil(total / perPage);

  return (
    <div className="space-y-3">
      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button type="submit" size="sm">Search</Button>
      </form>

      {/* User count */}
      <p className="text-xs text-muted-foreground">{total} users total</p>

      {/* User list */}
      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : users.length === 0 ? (
        <Card className="p-6 text-center">
          <User className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No users found</p>
        </Card>
      ) : (
        users.map((u) => (
          <Card key={u.id} className="p-3">
            <div className="flex items-center gap-2.5">
              <Avatar className="w-10 h-10 shrink-0 border-2 border-background">
                <AvatarImage src={resolveAvatarUrl(u.avatar_url)} />
                <AvatarFallback className="bg-primary/10 text-primary text-xs">
                  {u.username?.charAt(0).toUpperCase() || '?'}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">
                  {u.username || 'No username'}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {u.email || 'No email'}
                </p>
                <div className="flex gap-1.5 mt-0.5">
                  <Badge variant="outline" className="text-[9px] px-1 py-0">
                    Lvl {u.level}
                  </Badge>
                  <Badge variant="outline" className="text-[9px] px-1 py-0">
                    {u.xp} XP
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-0.5 shrink-0">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Edit username"
                  disabled={actionLoading === u.id}
                  onClick={() => { setEditUsernameUser(u); setNewUsername(u.username || ''); }}
                >
                  <Pencil className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Change avatar"
                  disabled={actionLoading === u.id}
                  onClick={() => setEditAvatarUser(u)}
                >
                  <Upload className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Reset password"
                  disabled={actionLoading === u.id}
                  onClick={() => handleResetPassword(u)}
                >
                  <KeyRound className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  title="Delete user"
                  disabled={actionLoading === u.id}
                  onClick={() => setDeleteUser(u)}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
          </Card>
        ))
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage(p => p + 1)}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteUser} onOpenChange={() => setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteUser?.username || 'this user'}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the account, all progress, and learning data. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit username dialog */}
      <Dialog open={!!editUsernameUser} onOpenChange={() => setEditUsernameUser(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Edit Username</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Current: <span className="font-medium text-foreground">{editUsernameUser?.username || 'None'}</span>
            </p>
            <Input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="New username"
              minLength={3}
              maxLength={50}
            />
          </div>
          <DialogFooter className="flex-row gap-2 sm:flex-row">
            <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditUsernameUser(null)}>Cancel</Button>
            <Button size="sm" className="flex-1" onClick={handleUpdateUsername} disabled={!newUsername.trim() || newUsername.length < 3}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit avatar dialog */}
      <Dialog
        open={!!editAvatarUser}
        onOpenChange={(open) => {
          setEditAvatarUser(open ? editAvatarUser : null);
          if (open) {
            document.body.dataset["hideBottomNav"] = '1';
          } else {
            delete document.body.dataset["hideBottomNav"];
          }
        }}
      >
        <DialogContent className="max-w-none w-screen h-[100dvh] sm:rounded-none border-0 p-0 translate-x-[-50%] translate-y-[-50%] flex flex-col gap-0">
          <DialogHeader className="px-5 pt-5 pb-3 shrink-0">
            <DialogTitle className="text-base">Change Avatar</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto scrollbar-hide px-5 pb-8 space-y-4">
            {/* Current avatar */}
            <div className="flex items-center gap-3">
              <Avatar className="w-12 h-12 border-2 border-border shrink-0">
                <AvatarImage src={resolveAvatarUrl(editAvatarUser?.avatar_url)} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {editAvatarUser?.username?.charAt(0).toUpperCase() || '?'}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium text-sm">{editAvatarUser?.username}</p>
                <p className="text-xs text-muted-foreground">Current avatar</p>
              </div>
            </div>

            {/* Upload custom */}
            <label
              className={cn(
                "flex items-center justify-center gap-2 p-3 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 transition-colors",
                uploading && "opacity-50 pointer-events-none"
              )}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4 text-muted-foreground" />
              )}
              <span className="text-sm text-muted-foreground">
                {uploading ? 'Uploading...' : 'Upload custom image'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadAvatar}
                disabled={uploading}
              />
            </label>

            {/* Preset avatars */}
            <div>
              <p className="text-xs text-muted-foreground mb-2">Or choose a preset:</p>
              <div className="grid grid-cols-5 gap-1.5">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    className={cn(
                      "w-full aspect-square rounded-lg border-2 overflow-hidden transition-all active:scale-95",
                      editAvatarUser?.avatar_url === preset.src ? "border-primary ring-1 ring-primary" : "border-border"
                    )}
                    onClick={() => handleSelectAvatar(preset.src)}
                  >
                    <img src={preset.src} alt={preset.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Paste URL */}
            <div>
              <p className="text-xs text-muted-foreground mb-2">Or paste an image URL:</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const url = (e.target as HTMLFormElement)["url"].value;
                  if (url) handleSelectAvatar(url);
                }}
                className="flex gap-2"
              >
                <Input name="url" placeholder="https://example.com/image.jpg" className="flex-1 text-xs h-9" />
                <Button type="submit" size="sm" className="h-9">Set</Button>
              </form>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default AdminUserManagement;
