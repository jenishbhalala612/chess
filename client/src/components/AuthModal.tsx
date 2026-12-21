import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { supabaseEnabled, signInWithEmail, signUpWithEmail, signInWithOAuth } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const err = isSignUp
      ? await signUpWithEmail(email, password, username)
      : await signInWithEmail(email, password);
    setSubmitting(false);
    if (err) {
      setError(err);
    } else {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Sign in"
      className="fixed inset-0 bg-black/55 flex items-center justify-center z-40 p-4"
    >
      <div className="w-full max-w-sm rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="font-display text-2xl font-semibold text-[var(--text-primary)] mb-1">
          {isSignUp ? 'Create Account' : 'Sign In'}
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mb-4">
          {supabaseEnabled
            ? 'Save your match history and replay past games.'
            : 'Local profile mode active.'}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
          {isSignUp && (
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="px-3 py-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#2F6B4F]"
            />
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="px-3 py-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#2F6B4F]"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            className="px-3 py-2 rounded-[4px] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#2F6B4F]"
          />

          {error && <p className="text-xs text-[#B83B3B]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="py-2 rounded-[4px] bg-[#2F6B4F] hover:bg-[#397E5E] text-[#ECE9E2] text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {isSignUp ? 'Sign Up' : 'Sign In'}
          </button>
        </form>

        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            type="button"
            onClick={() => void signInWithOAuth('google').then((e) => e && setError(e))}
            className="py-2 px-3 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] cursor-pointer"
          >
            Google OAuth
          </button>
          <button
            type="button"
            onClick={() => void signInWithOAuth('github').then((e) => e && setError(e))}
            className="py-2 px-3 rounded-[4px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] cursor-pointer"
          >
            GitHub OAuth
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsSignUp((v) => !v)}
          className="mt-4 w-full text-center text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {isSignUp ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
        </button>
      </div>
    </div>
  );
}
