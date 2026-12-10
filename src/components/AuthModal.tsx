import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ScoutUser } from '../types/statcast';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  user: ScoutUser | null;
  savedCount: { favorites: number; notes: number };
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onDemoSignIn: () => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export default function AuthModal({
  isOpen,
  initialMode,
  user,
  savedCount,
  onClose,
  onGoogleSignIn,
  onDemoSignIn,
  onSignIn,
  onSignUp,
  onResendVerification,
  onSignOut,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
      setNotice(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const validateForm = (): string | null => {
    const trimmedEmail = email.trim();
    if (mode === 'signup' && name.trim().length < 2) {
      return 'Name must be at least 2 characters.';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return 'Enter a valid email address.';
    }
    if (password.length < 6) {
      return 'Password must be at least 6 characters.';
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validationErr = validateForm();
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onSignIn(email, password);
      } else {
        await onSignUp(name, email, password);
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await onDemoSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onResendVerification();
      setNotice('Verification email sent. Check your inbox and reload after verifying.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  const needsVerification = Boolean(user && !user.isDemo && user.emailVerified === false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={user ? 'Scout Account' : 'Log In or Sign Up to Baseball'}
    >
      <div className="w-full max-w-[440px] bg-[#1d1d1f] rounded-[28px] p-7 border border-[#86868b]/30 animate-theater-modal">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5">
            {user?.photoURL && (
              <img
                src={user.photoURL}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full border border-[#86868b]/40 object-cover shrink-0"
              />
            )}
            <div>
              <p className="text-[12px] font-semibold text-[#b64400] mb-0.5">
                {user ? 'Signed In' : 'Scout Account'}
              </p>
              <h2 className="apple-display text-[28px] tracking-[0.007em] text-[#f5f5f7] leading-tight">
                {user ? user.name : mode === 'login' ? 'Log In' : 'Sign Up'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-[#333336] flex items-center justify-center text-[#cccccc] hover:text-[#ffffff] hover:bg-[#424245] cursor-pointer transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {user ? (
          <div className="space-y-5">
            <div className="border-t border-b border-[#86868b]/25 py-4 space-y-3 text-[14px]">
              <div className="flex justify-between gap-4">
                <span className="text-[#86868b]">Email</span>
                <span className="text-[#f5f5f7] truncate">{user.email}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#86868b]">Account</span>
                <span className="text-[#f5f5f7]">
                  {user.isDemo ? 'Demo Scout' : 'Google / Email Cloud'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#86868b]">Saved</span>
                <span className="text-[#f5f5f7] tabular-nums">
                  {savedCount.favorites} players · {savedCount.notes} notes
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#86868b]">Sync</span>
                <span
                  className={`text-[13px] ${
                    needsVerification ? 'text-[#b64400]' : 'text-[#2997ff]'
                  }`}
                >
                  {user.isDemo
                    ? 'Local browser storage'
                    : needsVerification
                    ? 'Email verification pending'
                    : 'Cloud synced'}
                </span>
              </div>
            </div>

            {needsVerification && (
              <div className="rounded-[20px] border border-[#86868b]/30 bg-[#000000] p-4 space-y-3">
                <p className="text-[13px] text-[#f5f5f7] leading-snug">
                  Verify your email address to enable cloud saving across devices, or log in with
                  Google for instant access.
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleResend}
                  className="rounded-full bg-[#0071e3] text-[#ffffff] px-4 py-1.5 text-[12px] hover:brightness-110 cursor-pointer transition-all disabled:opacity-60"
                >
                  Resend Verification Email
                </button>
              </div>
            )}

            {notice && <p className="text-[13px] text-[#2997ff]">{notice}</p>}
            {error && (
              <p role="alert" className="text-[13px] text-[#b64400]">
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await onSignOut();
                } finally {
                  setSubmitting(false);
                }
              }}
              className="w-full rounded-full bg-[#333336] py-2.5 px-5 text-[15px] text-[#f5f5f7] hover:bg-[#424245] cursor-pointer transition-colors active:scale-[0.98]"
            >
              Log Out
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-[#000000] p-1 border border-[#86868b]/25">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-full py-1.5 text-[13px] transition-all duration-200 cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#333336] text-[#ffffff]'
                    : 'text-[#86868b] hover:text-[#f5f5f7]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setNotice(null);
                }}
                className={`rounded-full py-1.5 text-[13px] transition-all duration-200 cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#333336] text-[#ffffff]'
                    : 'text-[#86868b] hover:text-[#f5f5f7]'
                }`}
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogle}
              className="w-full rounded-full bg-[#ffffff] text-[#1d1d1f] py-2.5 px-5 text-[15px] hover:bg-[#f5f5f7] cursor-pointer transition-all inline-flex items-center justify-center gap-2.5 disabled:opacity-60 active:scale-[0.98]"
            >
              <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleDemo}
              className="w-full rounded-full bg-[#333336] text-[#f5f5f7] py-2.5 px-5 text-[15px] hover:bg-[#424245] cursor-pointer transition-all disabled:opacity-60 active:scale-[0.98]"
            >
              Demo Scout Account (1-Click)
            </button>

            <div className="flex items-center gap-3 text-[12px] text-[#86868b]">
              <div className="flex-1 h-px bg-[#86868b]/25" />
              <span>or with email</span>
              <div className="flex-1 h-px bg-[#86868b]/25" />
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              {mode === 'signup' && (
                <div>
                  <label className="block text-[12px] text-[#86868b] mb-1.5 px-1" htmlFor="auth-name">
                    Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Alex Morgan"
                    className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] px-5 py-2.5 text-[14px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3] transition-colors"
                  />
                </div>
              )}

              <div>
                <label className="block text-[12px] text-[#86868b] mb-1.5 px-1" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="scout@clubhouse.com"
                  className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] px-5 py-2.5 text-[14px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3] transition-colors"
                />
              </div>

              <div>
                <label
                  className="block text-[12px] text-[#86868b] mb-1.5 px-1"
                  htmlFor="auth-password"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] px-5 py-2.5 text-[14px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3] transition-colors"
                />
              </div>

              {error && (
                <p role="alert" className="text-[13px] text-[#b64400] pt-1 leading-snug">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#0071e3] text-[#ffffff] py-2.5 px-5 text-[15px] hover:brightness-110 cursor-pointer transition-all mt-2 disabled:opacity-60 active:scale-[0.98]"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Log In'
                  : 'Sign Up'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
