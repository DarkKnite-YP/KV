import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { isRealSupabaseConfigured } from '../../lib/supabaseService';
import { isAdminDomain } from '../../lib/domain';
import { useAuthStore } from '../../stores/authStore';

interface GoogleCredentialResponse {
  credential: string;
  select_by?: string;
}

interface PromptMomentNotification {
  isNotDisplayed?: () => boolean;
  isSkippedMoment?: () => boolean;
  isDismissedMoment?: () => boolean;
  getDismissedReason?: () => string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
            nonce?: string;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: (listener?: (notification: PromptMomentNotification) => void) => void;
          cancel: () => void;
        };
      };
    };
  }
}

const GSI_SCRIPT_ID = 'google-gsi-client';
const DISMISSED_SESSION_KEY = 'kv_google_one_tap_dismissed';

/** Generates a cryptographic raw nonce and its SHA-256 hex digest required by Supabase ID-token verification. */
async function generateNoncePair(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const rawNonce = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const encoded = new TextEncoder().encode(rawNonce);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hashedNonce = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  return { rawNonce, hashedNonce };
}

function loadGsiScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();

  const existing = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services')), { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = GSI_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

export function GoogleOneTap() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const hasPromptedRef = useRef(false);

  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const isExcludedRoute =
    isAdminDomain() ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/reset-password');

  useEffect(() => {
    if (user) {
      hasPromptedRef.current = false;
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore cleanup errors
      }
      return;
    }

    if (
      isLoading ||
      hasPromptedRef.current ||
      isExcludedRoute ||
      !clientId ||
      !isRealSupabaseConfigured()
    ) {
      return;
    }

    try {
      if (sessionStorage.getItem(DISMISSED_SESSION_KEY) === '1') {
        return;
      }
    } catch {
      // ignore storage errors
    }

    let cancelled = false;

    async function initOneTap() {
      try {
        await loadGsiScript();
        if (cancelled || !window.google?.accounts?.id) return;

        // Re-check auth right before prompting to prevent race conditions
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled || session?.user) return;

        const { rawNonce, hashedNonce } = await generateNoncePair();
        if (cancelled) return;

        hasPromptedRef.current = true;

        window.google.accounts.id.initialize({
          client_id: clientId,
          nonce: hashedNonce,
          auto_select: false,
          cancel_on_tap_outside: true,
          context: 'signin',
          use_fedcm_for_prompt: true,
          callback: async (response) => {
            if (!response?.credential) return;
            const { error } = await supabase.auth.signInWithIdToken({
              provider: 'google',
              token: response.credential,
              nonce: rawNonce,
            });
            if (error) {
              console.error('Google One Tap sign-in error:', error.message);
            }
          },
        });

        window.google.accounts.id.prompt((notification) => {
          if (notification.isDismissedMoment?.() || notification.isSkippedMoment?.()) {
            try {
              sessionStorage.setItem(DISMISSED_SESSION_KEY, '1');
            } catch {
              // ignore storage errors
            }
          }
        });
      } catch (err) {
        console.warn('Google One Tap skipped:', err);
      }
    }

    // Slight delay so initial hero paint stays completely unblocked on mobile
    const timer = window.setTimeout(() => {
      void initOneTap();
    }, 900);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [user, isLoading, clientId, isExcludedRoute]);

  return null;
}
