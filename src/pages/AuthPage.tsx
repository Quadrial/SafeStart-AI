import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { FeedbackNotice, LoadingState } from '../components/UiStates'
import { getFriendlyAuthError, useAuth } from '../contexts/auth'

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { configured, loading, user, sessionError, signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (loading) return <LoadingState label="Restoring secure session..." />
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      setError('Enter your email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Choose a password with at least 8 characters.')
      return
    }

    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(normalizedEmail, password)
        const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
        navigate(from && from.startsWith('/') ? from : '/', { replace: true })
      } else {
        const needsEmailConfirmation = await signUp(normalizedEmail, password)
        if (needsEmailConfirmation) {
          setNotice('Account created. Check your email to confirm the address, then sign in.')
        } else {
          navigate('/', { replace: true })
        }
      }
    } catch (caught) {
      setError(getFriendlyAuthError(caught))
    } finally {
      setBusy(false)
    }
  }

  const isLogin = mode === 'login'

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f5f7] px-4 py-8">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gmc-navy text-white">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-gmc-navy">SafeStart AI</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {isLogin ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isLogin ? 'Sign in to access your safety workspace and private lists.' : 'Use your work email to create a secure account.'}
          </p>
        </div>

        {sessionError ? <FeedbackNotice kind="error" title="Session could not be restored">{sessionError}</FeedbackNotice> : null}
        {error ? <FeedbackNotice kind="error" title="Please check your details">{error}</FeedbackNotice> : null}
        {notice ? <FeedbackNotice kind="success" title="Check your email">{notice}</FeedbackNotice> : null}

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Email address</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.com"
              className="min-h-12 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Password</span>
            <span className="relative block">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                minLength={isLogin ? undefined : 8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-3 pr-12 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-1 flex w-10 items-center justify-center text-slate-500 hover:text-slate-900"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
            {!isLogin ? <span className="block text-xs text-slate-500">Use at least 8 characters.</span> : null}
          </label>

          <button
            type="submit"
            disabled={!configured || busy}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gmc-navy px-4 text-sm font-bold text-white transition-colors hover:bg-gmc-navy-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Please wait...' : isLogin ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          {isLogin ? 'New to SafeStart AI?' : 'Already have an account?'}{' '}
          <Link
            to={isLogin ? '/signup' : '/login'}
            className="font-bold text-gmc-navy underline-offset-2 hover:underline"
          >
            {isLogin ? 'Create account' : 'Sign in'}
          </Link>
        </p>
        <p className="mt-5 border-t border-slate-100 pt-4 text-center text-[11px] leading-relaxed text-slate-500">
          Supabase Auth manages passwords and persistent sessions. Your private task lists are protected by database Row-Level Security.
        </p>
      </section>
    </main>
  )
}
