import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearAllPrivateCaches } from '../lib/queryClient';

export function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      clearAllPrivateCaches();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        navigate('/dashboard');
      } else {
        setSuccessMsg(
          'Account created. Please check your email to confirm your address before signing in.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-surface-container-low border border-outline-variant rounded-md p-6 sm:p-8">
        <Link to="/" className="inline-flex items-center gap-2 mb-6">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <span className="font-title text-[15px] font-semibold text-on-surface">ScamShield AI</span>
        </Link>

        <h1 className="font-headline text-[22px] font-semibold text-on-surface mb-1">
          Create your isolated workspace
        </h1>
        <p className="text-[13px] text-on-surface-variant mb-6">
          Every new account starts with an empty, private workspace protected by PostgreSQL Row-Level Security.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded bg-error-container/50 border border-error/40 flex items-start gap-2 text-[13px] text-on-error-container">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-error" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded bg-success-container/50 border border-success/40 flex items-start gap-2 text-[13px] text-on-success-container">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Full name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Elena Vance"
                className="w-full pl-9 pr-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@example.com"
                className="w-full pl-9 pr-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Password (min 8 characters)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full pl-9 pr-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
              Confirm password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="reg-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full pl-9 pr-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[14px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded bg-primary-container text-on-primary-container text-[14px] font-bold hover:bg-blue-600 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? 'Creating workspace...' : 'Create free account'}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-on-surface-variant">
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-bold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
