import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../stores/authStore';
import { Button, Input, BrandLogo } from '../ui';
import { GoogleIcon } from './GoogleIcon';
import { X } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: 'login' | 'signup';
  onSuccess?: () => void;
}

export function AuthModal({
  isOpen,
  onClose,
  defaultMode = 'login',
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(defaultMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const { setUser, setSession, setProfile } = useAuthStore();

  if (!isOpen) return null;

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setIsLoading(true);

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const isRealSupabase = supabaseUrl && !supabaseUrl.includes('placeholder');

    if (mode === 'forgot') {
      if (!isRealSupabase) {
        setErrorMessage('Password reset requires a live Supabase connection.');
        setIsLoading(false);
        return;
      }
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfoMessage(
          `If an account is registered for ${email.trim()}, a password reset link has been sent to your inbox (and spam folder). Note: Unregistered emails do not receive reset links.`
        );
      } catch (err: any) {
        setErrorMessage(err.message || 'Unable to send reset email.');
        setShakeKey((k) => k + 1);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (isRealSupabase) {
      try {
        if (mode === 'signup') {
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                first_name: firstName.trim(),
                last_name: lastName.trim(),
                phone,
              },
            },
          });
          if (error) throw error;
          if (data.session) {
            setSession(data.session);
            setUser(data.user);
            setProfile({
              id: data.user!.id,
              first_name: firstName.trim(),
              last_name: lastName.trim() || null,
              email: data.user!.email || email,
              phone,
              avatar_url: null,
              role: 'customer',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            });
            onSuccess?.();
            onClose();
          } else {
            setInfoMessage('Verification email sent! Please check your inbox.');
          }
        } else {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (error) throw error;
          setSession(data.session);
          setUser(data.user);

          const { data: dbProfile } = await (supabase.from('profiles') as any)
            .select('*')
            .eq('id', data.user.id)
            .maybeSingle();

          setProfile({
            id: data.user.id,
            first_name: dbProfile?.first_name ?? data.user.user_metadata?.first_name ?? 'Customer',
            last_name: dbProfile?.last_name ?? data.user.user_metadata?.last_name ?? null,
            email: dbProfile?.email ?? data.user.email ?? email,
            phone: dbProfile?.phone ?? data.user.user_metadata?.phone ?? null,
            avatar_url: dbProfile?.avatar_url ?? null,
            role: dbProfile?.role === 'admin' ? 'admin' : 'customer',
            created_at: dbProfile?.created_at || new Date().toISOString(),
            updated_at: dbProfile?.updated_at || new Date().toISOString(),
          });
          onSuccess?.();
          onClose();
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Authentication failed. Please verify credentials.');
        setShakeKey((k) => k + 1);
      } finally {
        setIsLoading(false);
      }
    } else {
      // Local demo sign-in (instant sign-in when Supabase keys are not yet configured)
      setTimeout(() => {
        const mockUser: any = {
          id: `usr-${Date.now()}`,
          email: email || 'visitor@kesarivan.in',
          aud: 'authenticated',
          role: 'authenticated',
          app_metadata: {},
          user_metadata: { first_name: firstName.trim() || 'Rajesh', last_name: lastName.trim() || 'Patel' },
          created_at: new Date().toISOString(),
        };

        setUser(mockUser);
        setSession({} as any);
        setProfile({
          id: mockUser.id,
          first_name: firstName.trim() || 'Rajesh',
          last_name: lastName.trim() || 'Patel',
          email: mockUser.email,
          phone: phone || '+91 98765 43210',
          avatar_url: null,
          role: 'customer',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        setIsLoading(false);
        onSuccess?.();
        onClose();
      }, 600);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMessage('');
    setInfoMessage('');
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('placeholder')) {
      setErrorMessage('Google Sign-In requires a live Supabase connection.');
      return;
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.href,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setErrorMessage(err.message || 'Google sign-in failed.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-softer shadow-elevated border border-charcoal/10 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 relative space-y-6 animate-fade-in">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-charcoal/50 hover:text-charcoal p-1"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="flex justify-center mb-1">
            <BrandLogo variant="secondary" tone="dark" />
          </div>
          <h3 className="font-display text-3xl text-charcoal">
            {mode === 'login' && 'Welcome to the Orchard'}
            {mode === 'signup' && 'Create an Account'}
            {mode === 'forgot' && 'Forgot Password'}
          </h3>
          <p className="font-body text-xs text-charcoal/60">
            {mode === 'login' && 'Sign in to track orders, tree adoptions, and visits.'}
            {mode === 'signup' && 'Join Kesari Van to adopt trees and receive seasonal harvest updates.'}
            {mode === 'forgot' && 'Enter your registered email and we will send a password reset link.'}
          </p>
        </div>

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-soft text-xs font-body">
            {errorMessage}
          </div>
        )}

        {infoMessage && (
          <div className="p-3 bg-green-50 border border-green-200 text-green-800 rounded-soft text-xs font-body">
            {infoMessage}
          </div>
        )}

        {mode !== 'forgot' && (
          <>
            <Button
              type="button"
              onClick={handleGoogleSignIn}
              variant="outline"
              size="md"
              fullWidth
              className="flex items-center justify-center gap-2 border-charcoal/20"
            >
              <GoogleIcon className="w-4 h-4" />
              Continue with Google
            </Button>

            <div className="flex items-center gap-3">
              <hr className="flex-1 border-charcoal/10" />
              <span className="text-[11px] font-body text-charcoal/40 uppercase tracking-widest">
                or email
              </span>
              <hr className="flex-1 border-charcoal/10" />
            </div>
          </>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="First Name"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Rajesh"
                />
                <Input
                  label="Last Name"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Patel"
                />
              </div>
              <Input
                label="Mobile Number (WhatsApp)"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit number"
              />
            </>
          )}

          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />

          {mode !== 'forgot' && (
            <div>
              <Input
                label="Password"
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                shakeKey={shakeKey}
                error={errorMessage && mode === 'login' ? ' ' : undefined}
                placeholder="••••••••"
              />
              {mode === 'login' && (
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMessage('');
                      setInfoMessage('');
                    }}
                    className="text-xs font-body text-orchard-green hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isLoading}>
            {mode === 'login' && 'Sign In'}
            {mode === 'signup' && 'Create Account'}
            {mode === 'forgot' && 'Send Reset Link'}
          </Button>
        </form>

        <div className="text-center pt-2">
          {mode === 'forgot' ? (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage('');
                setInfoMessage('');
              }}
              className="text-xs font-body text-orchard-green hover:underline font-medium"
            >
              Back to Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setErrorMessage('');
                setInfoMessage('');
              }}
              className="text-xs font-body text-orchard-green hover:underline font-medium"
            >
              {mode === 'login'
                ? "Don't have an account yet? Register here"
                : 'Already have an account? Sign In'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

