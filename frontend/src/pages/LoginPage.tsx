import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, Mail, Lock, ArrowRight, Sparkles } from 'lucide-react';
import { WebMemoryLogo } from '@/components/branding/WebMemoryLogo';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setEmail('demo@webmemory.app');
    setPassword('WebMemory123!');
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-sky-500/15 blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md glass-strong rounded-3xl p-8 relative z-10"
      >
        <div className="flex flex-col items-center text-center mb-7">
          <Link to="/">
            <WebMemoryLogo size="lg" />
          </Link>
          <h1 className="text-2xl font-bold font-display text-white mt-5">Welcome back</h1>
          <p className="text-sm text-slate-400 mt-1">Sign in to continue exploring your knowledge map</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="label-text">Email Address</label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field pl-10"
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pl-10"
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Sign In
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <button
          type="button"
          onClick={fillDemo}
          className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-violet-400/25 bg-violet-500/10 hover:bg-violet-500/20 px-4 py-2.5 text-xs font-medium text-violet-200 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Use seeded demo account (demo@webmemory.app)
        </button>

        <p className="text-center text-xs text-slate-400 mt-6">
          New to WebMemory?{' '}
          <Link to="/register" className="text-violet-300 hover:text-violet-200 font-medium">
            Create an account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
