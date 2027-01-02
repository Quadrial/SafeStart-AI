import { Check, Eye, EyeOff, MailCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { FeedbackNotice, LoadingState } from '../components/UiStates'
import { getFriendlyAuthError, useAuth } from '../contexts/auth'
import { useTheme } from '../contexts/theme'

const PASSWORD_CHECKS = [
  { label: 'At least 8 characters', test: (password: string) => password.length >= 8 },
  { label: '12 or more characters', test: (password: string) => password.length >= 12 },
  {
    label: 'Uppercase and lowercase letters',
    test: (password: string) => /[a-z]/.test(password) && /[A-Z]/.test(password),
  },
  { label: 'A number', test: (password: string) => /\d/.test(password) },
  { label: 'A symbol', test: (password: string) => /[^A-Za-z0-9]/.test(password) },
]

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { configured, loading, user, sessionError, signIn, signUp } = useAuth()
  const { isDark } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const confirmationDialogRef = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showEmailConfirmation, setShowEmailConfirmation] = useState(false)
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const passwordScore = PASSWORD_CHECKS.filter((check) => check.test(password)).length
  const passwordStrength =
    passwordScore === 0
      ? 'Not set'
      : passwordScore <= 2
        ? 'Weak'
        : passwordScore === 3
          ? 'Fair'
          : passwordScore === 4
            ? 'Good'
            : 'Strong'

  useEffect(() => {
    const dialog = confirmationDialogRef.current
    if (!dialog) return
    if (showEmailConfirmation && !dialog.open) dialog.showModal()
    if (!showEmailConfirmation && dialog.open) dialog.close()
  }, [showEmailConfirmation])

  if (loading) return <LoadingState label="Restoring secure session..." />
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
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
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match. Check both password fields.')
      return
    }

    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(normalizedEmail, password)
        const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
        const safeTarget =
          from && from.startsWith('/') && !from.startsWith('//') ? from : '/'
        navigate(safeTarget, { replace: true })
      } else {
        const needsEmailConfirmation = await signUp(normalizedEmail, password)
        if (needsEmailConfirmation) {
          setConfirmationEmail(normalizedEmail)
          setShowEmailConfirmation(true)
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
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 sm:px-6">
      <img
        src="/mining-safety-bg.svg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-slate-950/45 via-[#00386d]/30 to-slate-950/55"
      />
      <div className="relative z-10 w-full max-w-[490px]">
        <section className="overflow-hidden rounded-[26px] border border-white/65 bg-white/95 shadow-2xl shadow-slate-950/35 backdrop-blur-xl">
          <div className="px-5 py-6 sm:px-8 sm:py-8">
            <div className="mb-6 text-center">
              <img
                src={isDark ? '/sslogo-dark.png' : '/sslogo.png'}
                alt="Ghana Manganese Company Limited SafeStart"
                className="mx-auto h-auto max-h-20 w-full max-w-[235px] object-contain"
              />
              <span className="mt-3 inline-flex items-center gap-2 rounded-full border border-gmc-navy/10 bg-gmc-navy/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.15em] text-gmc-navy">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                GMC · Nsuta Operations
              </span>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {isLogin ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
            {isLogin ? 'Sign in to access your safety workspace and private lists.' : 'Use your work email to create a secure account.'}
              </p>
            </div>

            {!configured ? (
              <FeedbackNotice kind="error" title="Authentication is not configured">
                The deployed build needs VITE_SUPABASE_URL and either VITE_SUPABASE_PUBLISHABLE_KEY or
                VITE_SUPABASE_ANON_KEY. Add them to your hosting environment and rebuild/redeploy.
              </FeedbackNotice>
            ) : null}
            {sessionError ? <FeedbackNotice kind="error" title="Session could not be restored">{sessionError}</FeedbackNotice> : null}
            {error ? <FeedbackNotice kind="error" title="Please check your details">{error}</FeedbackNotice> : null}

            <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Email address</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError(null)
              }}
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
                onChange={(event) => {
                  setPassword(event.target.value)
                  setError(null)
                }}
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
            {!isLogin ? (
              <div className="space-y-2" aria-live="polite">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Password strength</span>
                  <span
                    className={`font-bold ${
                      passwordScore >= 5
                        ? 'text-emerald-700'
                        : passwordScore >= 4
                          ? 'text-green-700'
                          : passwordScore >= 3
                            ? 'text-amber-700'
                            : passwordScore > 0
                              ? 'text-red-700'
                              : 'text-slate-500'
                    }`}
                  >
                    {passwordStrength}
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label="Password strength"
                  aria-valuemin={0}
                  aria-valuemax={5}
                  aria-valuenow={passwordScore}
                  className="flex gap-1"
                >
                  {PASSWORD_CHECKS.map((check, index) => (
                    <span
                      key={check.label}
                      className={`h-1.5 flex-1 rounded-full ${
                        index < passwordScore
                          ? passwordScore >= 5
                            ? 'bg-emerald-600'
                            : passwordScore >= 4
                              ? 'bg-green-600'
                              : passwordScore >= 3
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <ul className="grid gap-1 text-[11px] text-slate-500 sm:grid-cols-2">
                  {PASSWORD_CHECKS.map((check) => {
                    const passed = check.test(password)
                    return (
                      <li key={check.label} className={`flex items-center gap-1.5 ${passed ? 'text-emerald-700' : ''}`}>
                        <Check className={`h-3 w-3 ${passed ? '' : 'opacity-30'}`} aria-hidden="true" />
                        {check.label}
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : null}
          </label>

          {!isLogin ? (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700">Confirm password</span>
              <span className="relative block">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value)
                    setError(null)
                  }}
                  placeholder="Re-enter your password"
                  aria-invalid={Boolean(confirmPassword && password !== confirmPassword)}
                  className={`min-h-12 w-full rounded-xl border px-3 pr-12 text-sm focus:ring-2 focus:outline-none ${
                    confirmPassword && password !== confirmPassword
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                      : 'border-slate-300 focus:border-gmc-navy focus:ring-gmc-navy/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                  className="absolute inset-y-0 right-1 flex w-10 items-center justify-center text-slate-500 hover:text-slate-900"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
              {confirmPassword && password !== confirmPassword ? (
                <span className="block text-xs font-medium text-red-700">Passwords do not match.</span>
              ) : null}
              {confirmPassword && password === confirmPassword ? (
                <span className="block text-xs font-medium text-emerald-700">Passwords match.</span>
              ) : null}
            </label>
          ) : null}

          <button
            type="submit"
            disabled={!configured || busy}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gmc-navy px-4 text-sm font-bold text-white transition-colors hover:bg-gmc-navy-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Please wait...' : !configured ? 'Authentication unavailable' : isLogin ? 'Sign in' : 'Create account'}
          </button>
            </form>
          </div>
          <div className="relative isolate overflow-hidden bg-gradient-to-br from-[#00284e] via-[#00386d] to-[#0c5d82] px-5 py-6 text-center text-white sm:px-8 sm:py-7">
            <div
              aria-hidden="true"
              className="absolute -top-20 -right-10 -z-10 h-48 w-48 rounded-full bg-sky-300/15 blur-3xl"
            />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-200">
              Safety begins before the shift
            </p>
            <h2 className="mt-2 text-lg font-bold sm:text-xl">
              {isLogin ? 'Ready for a safer shift?' : 'Join the SafeStart workspace'}
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-white/75">
              {isLogin
                ? 'Identify hazards, assess risk, and agree on controls together.'
                : 'Your safety workspace is ready when your account is confirmed.'}
            </p>
            <Link
              to={isLogin ? '/signup' : '/login'}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full border border-white/40 bg-white/10 px-5 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              {isLogin ? 'Create an account' : 'Back to sign in'}
            </Link>
          </div>
        </section>
      </div>
      <dialog
        ref={confirmationDialogRef}
        aria-labelledby="email-confirmation-title"
        aria-describedby="email-confirmation-description"
        onCancel={(event) => {
          event.preventDefault()
          setShowEmailConfirmation(false)
          navigate('/login', { replace: true })
        }}
        className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/45"
      >
        <div className="p-6 text-center sm:p-8">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 id="email-confirmation-title" className="mt-4 text-xl font-bold">
            Check your email
          </h2>
          <p id="email-confirmation-description" className="mt-2 text-sm leading-relaxed text-slate-600">
            Your account has been created. We sent a confirmation link to{' '}
            <span className="font-semibold text-slate-900">{confirmationEmail}</span>. Open that
            email and confirm your address before signing in.
          </p>
          <button
            type="button"
            autoFocus
            onClick={() => {
              setShowEmailConfirmation(false)
              navigate('/login', { replace: true })
            }}
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gmc-navy px-4 text-sm font-bold text-white hover:bg-gmc-navy-dark"
          >
            Got it — go to sign in
          </button>
        </div>
      </dialog>
    </main>
  )
}
