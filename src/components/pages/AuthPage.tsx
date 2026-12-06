import React, { useState } from 'react';
import { ArrowLeft, Cloud, ShieldCheck, Sprout } from 'lucide-react';
import { isDemoModeAllowed, signInWithGoogle } from '../../lib/firebase';
import { SoilwiseMark } from '../ui/BotanicalArtwork';
import { Button, Card, InlineAlert } from '../ui/Primitives';

interface AuthPageProps {
  onBackToLanding: () => void;
  onEnterDemoMode: () => void;
  onAuthSuccess: (user: { uid: string; email: string; displayName: string }) => void;
}

function getReadableAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup was closed before completing. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in popup. Allow popups for this site or use Local Demo Mode below.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not yet authorized in Firebase Authentication settings. You can explore every feature right now in Local Demo Mode below.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Unable to complete Google sign-in right now. Please try again.';
}

export function AuthPage({
  onBackToLanding,
  onEnterDemoMode,
  onAuthSuccess,
}: AuthPageProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      onAuthSuccess({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
      });
    } catch (err) {
      setErrorMsg(getReadableAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#48534B] hover:text-[#1B4332] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </button>

          <div className="flex items-center gap-2">
            <SoilwiseMark className="h-6 w-6" />
            <span className="font-display text-lg font-semibold text-[#1B4332]">
              Soilwise
            </span>
          </div>
        </div>

        <Card padding="lg" className="space-y-5">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-semibold text-[#1C241E]">
              Sign in to back up &amp; sync your farms
            </h1>
            <p className="text-sm text-[#48534B] leading-relaxed">
              Continue with Google to save your farm plots and soil test history privately in Firebase Cloud Firestore.
            </p>
          </div>

          <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-xl p-3.5 space-y-2 text-xs text-[#3D4A40]">
            <div className="flex items-center gap-2 font-medium text-[#1B4332]">
              <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Automatic Firebase database &amp; cloud backup</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#4A7C59]" aria-hidden="true" />
              <span>Each farmer&apos;s plots and soil records stay strictly scoped to their verified Google account.</span>
            </div>
          </div>

          {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

          <Button
            type="button"
            className="w-full"
            size="lg"
            loading={loading}
            onClick={() => void handleGoogleSignIn()}
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>

          {isDemoModeAllowed && (
            <div className="pt-4 border-t border-[#1B4332]/12 space-y-2.5">
              <p className="text-xs font-medium text-[#48534B] flex items-center gap-1.5">
                <Sprout className="h-3.5 w-3.5 text-[#4A7C59]" aria-hidden="true" />
                <span>Want to try Soilwise without signing in?</span>
              </p>
              <Button
                variant="secondary"
                className="w-full"
                onClick={onEnterDemoMode}
              >
                Continue in Local Demo Mode
              </Button>
              <p className="text-[11px] text-[#646F67] leading-snug">
                Demo Mode includes sample farms saved in this browser. You can back up local plots to Firebase anytime after signing in.
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
