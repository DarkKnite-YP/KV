import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, CheckCircle2, KeyRound, Loader2, ArrowLeft } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { isRealSupabaseConfigured } from '../../lib/supabaseService';
import { isAdminDomain } from '../../lib/domain';
import { SEO } from '../../components/ui/SEO';
import { BrandLogo, Button, Input, Badge } from '../../components/ui';

export default function ResetPasswordPage() {
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isUpdated, setIsUpdated] = useState(false);

  // Fallback resend reset email state if link expired or visited directly
  const [resendEmail, setResendEmail] = useState('');
  const [resendInfo, setResendInfo] = useState('');
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (!isRealSupabaseConfigured()) {
      setIsCheckingSession(false);
      return;
    }

    let mounted = true;

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || (session?.user && window.location.hash.includes('recovery'))) {
        setHasRecoverySession(true);
        setIsCheckingSession(false);
      } else if (session?.user) {
        setHasRecoverySession(true);
        setIsCheckingSession(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        setHasRecoverySession(true);
      }
      setIsCheckingSession(false);
    });

    return () => {
      mounted = false;
      authListener?.subscription.unsubscribe();
    };
  }, []);

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setIsUpdated(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not update password. Your reset link may have expired.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRequestResetLink(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setResendInfo('');
    if (!resendEmail.trim()) return;

    setIsResending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resendEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setResendInfo(`If an account is registered for ${resendEmail.trim()}, a password reset link has been sent to your inbox and spam folder. Unregistered emails will not receive a reset email.`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to send reset link.');
    } finally {
      setIsResending(false);
    }
  }

  return (
    <>
      <SEO
        title="Reset Password — Kesari Van"
        description="Reset your Kesari Van account password securely."
        noIndex
      />

      <div className="min-h-screen bg-mango-cream flex items-center justify-center p-4 py-20">
        <div className="bg-white rounded-softer shadow-card border border-charcoal/10 max-w-md w-full p-8 space-y-6 animate-fade-in">
          <div className="text-center space-y-2">
            <div className="flex justify-center">
              <BrandLogo variant="secondary" tone="dark" />
            </div>
            <div className="w-12 h-12 rounded-full bg-soft-sage text-orchard-green flex items-center justify-center mx-auto">
              {isUpdated ? <CheckCircle2 className="w-6 h-6" /> : <KeyRound className="w-6 h-6" />}
            </div>
            <Badge variant="gold">Account Security</Badge>
            <h1 className="font-display text-3xl text-charcoal">
              {isUpdated ? 'Password Updated' : 'Reset Your Password'}
            </h1>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-soft text-xs font-body">
              {errorMsg}
            </div>
          )}

          {resendInfo && (
            <div className="p-3 bg-green-50 border border-green-200 text-green-800 rounded-soft text-xs font-body">
              {resendInfo}
            </div>
          )}

          {isCheckingSession ? (
            <div className="py-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-orchard-green animate-spin mx-auto" />
              <p className="font-body text-xs text-charcoal/60">Verifying recovery session...</p>
            </div>
          ) : isUpdated ? (
            <div className="text-center space-y-4 font-body text-sm text-charcoal/75">
              <p>Your Kesari Van password has been updated securely.</p>
              <Button href={isAdminDomain() ? '/' : '/account'} variant="primary" size="lg" fullWidth>
                {isAdminDomain() ? 'Open Admin Portal' : 'Go to My Account'}
              </Button>
            </div>
          ) : hasRecoverySession ? (
            <form onSubmit={handleUpdatePassword} className="space-y-4 font-body">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-charcoal/70">New Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 text-sm rounded-soft border border-charcoal/20 focus:outline-none focus:border-orchard-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/40 hover:text-charcoal"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Input
                label="Confirm New Password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />

              <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isSubmitting}>
                Save New Password
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRequestResetLink} className="space-y-4 font-body">
              <p className="text-xs text-charcoal/65 text-center leading-relaxed">
                This recovery link is missing or expired. Enter your registered email below to receive a fresh password reset link.
              </p>
              <Input
                label="Registered Email Address"
                type="email"
                required
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="name@example.com"
              />
              <Button type="submit" variant="primary" size="lg" fullWidth isLoading={isResending}>
                Send Reset Link
              </Button>
            </form>
          )}

          <div className="pt-2 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-body text-charcoal/60 hover:text-charcoal transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Return to {isAdminDomain() ? 'Admin Sign In' : 'Kesari Van'}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
