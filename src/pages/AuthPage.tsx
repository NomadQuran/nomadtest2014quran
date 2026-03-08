import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, BookOpen, Mail, Lock, User, Check } from 'lucide-react';
import { z } from 'zod';
import { isUsernameClean } from '@/lib/usernameFilter';

import cherryBlossoms from '@/assets/avatars/cherry-blossoms.jpg';
import oceanSunset from '@/assets/avatars/ocean-sunset.jpg';
import lavenderFields from '@/assets/avatars/lavender-fields.jpg';
import redRose from '@/assets/avatars/red-rose.jpg';
import mountainLake from '@/assets/avatars/mountain-lake.jpg';
import jasmine from '@/assets/avatars/jasmine.jpg';
import desertSunrise from '@/assets/avatars/desert-sunrise.jpg';
import forestLight from '@/assets/avatars/forest-light.jpg';

const PRESET_AVATARS = [
  { id: 'cherry-blossoms', src: cherryBlossoms, label: 'Cherry Blossoms' },
  { id: 'ocean-sunset', src: oceanSunset, label: 'Ocean Sunset' },
  { id: 'lavender-fields', src: lavenderFields, label: 'Lavender Fields' },
  { id: 'red-rose', src: redRose, label: 'Red Rose' },
  { id: 'mountain-lake', src: mountainLake, label: 'Mountain Lake' },
  { id: 'jasmine', src: jasmine, label: 'Jasmine' },
  { id: 'desert-sunrise', src: desertSunrise, label: 'Desert Sunrise' },
  { id: 'forest-light', src: forestLight, label: 'Forest Light' },
];

const emailSchema = z.string().email('Please enter a valid email address');
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');
const usernameSchema = z.string()
  .min(3, 'Username must be at least 3 characters')
  .max(50, 'Username must be at most 50 characters')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens');

const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [honeypot, setHoneypot] = useState(''); // Bot trap
  const [errors, setErrors] = useState<{ email?: string; password?: string; username?: string; avatar?: string }>({});
  
  // Track pending profile updates after signup
  const pendingProfileUpdate = useRef<{ username: string; avatar_url: string } | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        // Check if user is banned
        const { data: banRecord } = await supabase
          .from('banned_users')
          .select('user_id')
          .eq('user_id', session.user.id)
          .maybeSingle();
        
        if (banRecord) {
          await supabase.auth.signOut();
          toast.error('This account has been suspended for suspicious activity.');
          return;
        }

        // If we have pending profile data from signup, apply it now
        if (pendingProfileUpdate.current) {
          const profileData = pendingProfileUpdate.current;
          pendingProfileUpdate.current = null;
          
          setTimeout(async () => {
            // Wait briefly for the trigger to create the profile first
            await new Promise(resolve => setTimeout(resolve, 500));
            
            const { error } = await supabase
              .from('profiles')
              .update({
                username: profileData.username,
                avatar_url: profileData.avatar_url,
              })
              .eq('id', session.user.id);

            if (error) {
              console.error('Failed to update profile after signup:', error);
            }
            
            // Verify the profile is readable with correct data
            const { data: verified } = await supabase
              .from('profiles')
              .select('id, username, avatar_url')
              .eq('id', session.user.id)
              .single();
            
            if (!verified || verified.username !== profileData.username) {
              // Retry once if verification failed
              await supabase
                .from('profiles')
                .update({
                  username: profileData.username,
                  avatar_url: profileData.avatar_url,
                })
                .eq('id', session.user.id);
            }
            
            navigate('/');
          }, 0);
        } else {
          navigate('/');
        }
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        navigate('/');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const validateForm = (): boolean => {
    const newErrors: { email?: string; password?: string; username?: string; avatar?: string } = {};
    
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0].message;
    }
    
    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0].message;
    }

    if (!isLogin) {
      const usernameResult = usernameSchema.safeParse(username);
      if (!usernameResult.success) {
        newErrors.username = usernameResult.error.errors[0].message;
      } else if (!isUsernameClean(username)) {
        newErrors.username = 'This username contains inappropriate content. Please choose another.';
      }
      if (!selectedAvatar) {
        newErrors.avatar = 'Please select an avatar';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    // Bot detection: honeypot field should be empty
    if (honeypot) {
      toast.error('An error occurred. Please try again.');
      return;
    }
    
    setIsLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        toast.success('Welcome back!');
      } else {
        const avatarSrc = PRESET_AVATARS.find(a => a.id === selectedAvatar)?.src || '';
        
        // Store profile data to apply after auth state change
        pendingProfileUpdate.current = {
          username: username.trim(),
          avatar_url: avatarSrc,
        };
        
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: {
              username: username.trim(),
              avatar_url: avatarSrc,
            },
          },
        });
        if (error) throw error;
        toast.success('Account created successfully!');
      }
    } catch (error: any) {
      pendingProfileUpdate.current = null;
      if (error.message.includes('User already registered')) {
        toast.error('This email is already registered. Please sign in.');
      } else if (error.message.includes('Invalid login credentials')) {
        toast.error('Invalid email or password.');
      } else {
        toast.error(error.message || 'An error occurred');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo/Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary text-primary-foreground mb-4">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Quran Companion</h1>
          <p className="text-muted-foreground mt-2">
            {isLogin ? 'Sign in to track your progress' : 'Create an account to get started'}
          </p>
        </div>

        {/* Auth Form */}
        <div className="bg-card rounded-2xl p-6 shadow-card border border-border/50">
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <>
                {/* Avatar Picker */}
                <div className="space-y-2">
                  <Label>Choose an Avatar</Label>
                  <div className="grid grid-cols-4 gap-2.5">
                    {PRESET_AVATARS.map((avatar) => (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => {
                          setSelectedAvatar(avatar.id);
                          if (errors.avatar) setErrors({ ...errors, avatar: undefined });
                        }}
                        className={`relative rounded-full overflow-hidden aspect-square border-2 transition-all ${
                          selectedAvatar === avatar.id
                            ? 'border-primary ring-2 ring-primary/30 scale-105'
                            : 'border-border hover:border-primary/50 hover:scale-105'
                        }`}
                        title={avatar.label}
                        disabled={isLoading}
                      >
                        <img
                          src={avatar.src}
                          alt={avatar.label}
                          className="w-full h-full object-cover"
                        />
                        {selectedAvatar === avatar.id && (
                          <div className="absolute inset-0 bg-primary/30 flex items-center justify-center">
                            <Check className="w-4 h-4 text-primary-foreground drop-shadow-lg" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                  {errors.avatar && (
                    <p className="text-xs text-destructive">{errors.avatar}</p>
                  )}
                </div>

                {/* Username */}
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="username"
                      type="text"
                      placeholder="Choose a username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errors.username) setErrors({ ...errors, username: undefined });
                      }}
                      className="pl-10"
                      disabled={isLoading}
                    />
                  </div>
                  {errors.username && (
                    <p className="text-xs text-destructive">{errors.username}</p>
                  )}
                </div>
              </>
            )}
            {/* Honeypot - hidden from real users, bots will fill it */}
            <div className="absolute opacity-0 pointer-events-none h-0 overflow-hidden" aria-hidden="true" tabIndex={-1}>
              <label htmlFor="website">Website</label>
              <input
                id="website"
                name="website"
                type="text"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                autoComplete="off"
                tabIndex={-1}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                  className="pl-10"
                  disabled={isLoading}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors({ ...errors, password: undefined });
                  }}
                  className="pl-10"
                  disabled={isLoading}
                />
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password}</p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isLogin ? 'Signing in...' : 'Creating account...'}
                </>
              ) : (
                isLogin ? 'Sign In' : 'Create Account'
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setErrors({});
              }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>

        {/* Continue as Guest */}
        <div className="mt-6 text-center">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="text-muted-foreground"
          >
            Continue without account
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
