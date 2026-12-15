import React, { useState } from 'react';
import { ShieldAlert, ArrowLeft, LogOut, Loader2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import { Button, Input, Badge, BrandLogo } from '../ui';
import { GoogleIcon } from '../auth/GoogleIcon';
import { getStorefrontUrl } from '../../lib/domain';

interface AdminGuardProps {
  children: React.ReactNode;
}

export default function AdminGuard({ children }: AdminGuardProps) {
  const { user, profile, isLoading, signOut } = useAuth();

  // Email / Password login states for unauthenticated admin
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [resetInfo, setResetInfo] = useState('');
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [loginShakeKey, setLoginShakeKey] = useState(0);

  // Authoritative database role verification only (no hardcoded PIN or email substring bypass)
  const isAuthorizedAdmin = Boolean(user && profile?.role === 'admin');

  async function handleAdminEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    setResetInfo('');
    setIsLoggingIn(true);

    try {
      if (isForgotMode) {
        const { error } = await supabase.auth.resetPasswordForEmail(adminEmail.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) {
          setLoginError(error.message);
        } else {
          setResetInfo(`If an account is registered for ${adminEmail.trim()}, a password reset link has been sent. Unregistered emails do not receive reset links.`);
        }
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: adminEmail.trim(),
        password: adminPassword,
      });

      if (error) {
        setLoginError(error.message);
        setLoginShakeKey((k) => k + 1);
      }
    } catch (err: any) {
      setLoginError(err.message || 'Authentication failed');
      setLoginShakeKey((k) => k + 1);
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleGoogleLogin() {
    setLoginError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) setLoginError(error.message);
    } catch (err: any) {
      setLoginError(err.message || 'Google login failed');
    }
  }

  // 1. Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-mango-cream flex flex-col items-center justify-center p-4">
        <Loader2 className="w-10 h-10 text-orchard-green animate-spin mb-4" />
        <p className="font-body text-xs text-charcoal/60 uppercase tracking-widest font-semibold">
          Verifying Security Credentials...
        </p>
      </div>
    );
  }

  // 2. Unauthenticated: Show Admin Security Login Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-mango-cream flex items-center justify-center p-4 md:p-8">
        <div className="bg-white rounded-softer shadow-card border border-charcoal/10 max-w-md w-full p-8 md:p-10 space-y-6 text-center animate-fade-in">
          <a href={getStorefrontUrl('/')} className="inline-block hover:opacity-90 transition-opacity">
            <BrandLogo variant="secondary" tone="dark" />
          </a>

          <div className="space-y-2">
            <Badge variant="gold">Restricted Access</Badge>
            <h2 className="font-display text-3xl text-charcoal font-semibold">Orchard Operations Gate</h2>
            <p className="font-body text-xs text-charcoal/60 leading-relaxed">
              Sign in with your verified administrator credentials to access grove controls, live harvest dispatches, and tree telemetry.
            </p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded font-body">
              {loginError}
            </div>
          )}

          {resetInfo && (
            <div className="p-3 bg-green-50 border border-green-200 text-green-800 text-xs rounded font-body">
              {resetInfo}
            </div>
          )}

          {/* Google OAuth Login */}
          <Button
            type="button"
            onClick={handleGoogleLogin}
            variant="outline"
            size="md"
            fullWidth
            className="flex items-center justify-center gap-2 border-charcoal/20"
          >
            <GoogleIcon className="w-4 h-4" />
            Sign In with Google Admin
          </Button>

          <div className="flex items-center gap-3">
            <hr className="flex-1 border-charcoal/10" />
            <span className="text-[11px] font-body text-charcoal/40 uppercase tracking-widest">or email</span>
            <hr className="flex-1 border-charcoal/10" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleAdminEmailLogin} className="space-y-3.5 text-left font-body">
            <Input
              label="Admin Email"
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@kesarivan.in"
            />

            {!isForgotMode && (
              <div key={loginShakeKey > 0 ? `login-shake-${loginShakeKey}` : undefined} className={`space-y-1 ${loginShakeKey > 0 ? 'animate-kv-shake' : ''}`}>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-charcoal/70">Admin Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(true);
                      setLoginError('');
                      setResetInfo('');
                    }}
                    className="text-xs font-body text-orchard-green hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="••••••••••••"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-soft border focus:outline-none transition-colors ${
                      loginError ? 'border-red-500 focus:border-red-500' : 'border-charcoal/20 focus:border-orchard-green'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/40 hover:text-charcoal"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="gold"
              size="md"
              fullWidth
              disabled={isLoggingIn}
              className="mt-2"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> {isForgotMode ? 'Sending...' : 'Verifying...'}
                </>
              ) : (
                isForgotMode ? 'Send Password Reset Link' : 'Unlock Admin Operations'
              )}
            </Button>

            {isForgotMode && (
              <button
                type="button"
                onClick={() => {
                  setIsForgotMode(false);
                  setLoginError('');
                  setResetInfo('');
                }}
                className="w-full text-center text-xs font-body text-orchard-green hover:underline font-medium pt-1"
              >
                Back to Admin Sign In
              </button>
            )}
          </form>

          <div className="pt-2">
            <a
              href={getStorefrontUrl('/')}
              className="inline-flex items-center gap-1.5 text-xs font-body text-charcoal/60 hover:text-charcoal transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Kesari Van Website
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 3. Logged in, but NOT an authorized admin email / role
  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-mango-cream flex items-center justify-center p-4">
        <div className="bg-white rounded-softer shadow-card border border-charcoal/10 max-w-md w-full p-8 md:p-10 space-y-6 text-center animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <Badge variant="neutral">Access Denied</Badge>
            <h2 className="font-display text-2xl md:text-3xl text-charcoal font-semibold">Administrative Access Restricted</h2>
            <p className="font-body text-xs text-charcoal/70 leading-relaxed">
              Signed in as <strong className="text-charcoal">{user.email}</strong>. This account does not possess grove management permissions.
            </p>
          </div>

          <div className="p-3 bg-charcoal/5 rounded border border-charcoal/10 text-xs font-body text-charcoal/60 text-left">
            Orchard operations are strictly confined to authorized administrator accounts.
          </div>

          <div className="space-y-2 pt-2">
            <Button onClick={() => signOut()} variant="outline" size="sm" fullWidth>
              <LogOut className="w-3.5 h-3.5 mr-1.5" /> Sign Out & Switch Account
            </Button>
            <a
              href={getStorefrontUrl('/')}
              className="block w-full text-center px-3 py-2 text-xs font-body text-charcoal/70 hover:text-charcoal"
            >
              Return to Website
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authenticated & Role Verified in Supabase: Render Admin Console
  return <>{children}</>;
}
