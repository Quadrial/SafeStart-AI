import {
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { getUserDisplayFirstName, getUserInitials, useAuth } from '../contexts/auth'
import { useTheme } from '../contexts/theme'
import { isGeminiConfigured } from '../services/geminiService'
import { AdvisoryBanner } from './AdvisoryBanner'
import { ProfileModal } from './ProfileModal'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/take-five/new', label: 'New Take Five', shortLabel: 'New', icon: PlusCircle, end: false },
  { to: '/reports', label: 'Reports', shortLabel: 'Reports', icon: FileBarChart2, end: false },
  { to: '/lists', label: 'My Lists', shortLabel: 'Lists', icon: ListChecks, end: false },
]

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Safety Dashboard'
  if (pathname.startsWith('/take-five/new')) return 'New Take Five'
  if (pathname.startsWith('/assessments/')) return 'Assessment Detail'
  if (pathname.startsWith('/reports')) return 'Reports & Archive'
  if (pathname.startsWith('/lists')) return 'My Lists'
  return 'SafeStart AI'
}

export function Layout() {
  const { pathname } = useLocation()
  const { user, signOut } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const aiReady = isGeminiConfigured()
  const pageTitle = getPageTitle(pathname)
  const firstName = getUserDisplayFirstName(user)
  const initials = getUserInitials(user)

  return (
    <div className="flex min-h-screen w-full bg-[#f4f5f7] text-slate-900 dark:bg-[#0f1419] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col bg-gmc-dark text-white dark:border-r dark:border-white/10 dark:bg-[#141a21] lg:flex xl:w-64">
        <div className="sticky top-0 flex h-screen flex-col">
          <div className="border-b border-white/10 px-4 py-4">
            <NavLink
              to="/"
              aria-label="SafeStart AI Home"
              className="mx-auto flex w-full max-w-[164px] items-center justify-center"
            >
              <img
                src="/sslogo-dark.png"
                alt="Ghana Manganese Company Limited — SafeStart Hazard Identification & Risk Assessment"
                className="h-auto w-full object-contain"
              />
            </NavLink>
            <p className="mt-2 text-center text-[11px] font-medium tracking-wide text-white/65">
              SafeStart AI · Nsuta Operations
            </p>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Sidebar navigation">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-gmc-navy text-white shadow-xs'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-white/10 p-4">
            <div className="flex items-start gap-2.5 rounded-lg bg-black/35 p-3 text-xs text-white/80">
              <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-[#7ab3e8]" aria-hidden="true" />
              <p className="leading-relaxed">
                Grounded in Ghana <span className="font-semibold text-white">L.I. 2182 (2012)</span>{' '}
                &amp; <span className="font-semibold text-white">ISO 45001:2018</span>.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-xs sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <NavLink
              to="/"
              aria-label="SafeStart AI Home"
              className="flex shrink-0 items-center justify-center lg:hidden"
            >
              <img
                src={isDark ? '/sslogo-dark.png' : '/sslogo.png'}
                alt="GMC SafeStart"
                className="h-8 w-auto object-contain"
              />
            </NavLink>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 sm:text-base">{pageTitle}</p>
              <p className="truncate text-[11px] text-slate-500 lg:hidden">
                SafeStart AI · GMC Nsuta
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset md:inline-flex ${
                aiReady
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                  : 'bg-slate-100 text-slate-700 ring-slate-500/20'
              }`}
              title={
                aiReady
                  ? 'Gemini AI analysis is connected'
                  : 'Running built-in safety rules (connect Gemini API key to enable live AI)'
              }
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{aiReady ? 'AI Ready' : 'Standard Mode'}</span>
            </span>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* User Profile Button (First Name + Initials Popup) */}
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label={`Open profile for ${firstName}`}
              title={`Edit profile (${user?.email ?? firstName})`}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:pr-3"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gmc-navy text-[11px] font-bold text-white">
                {initials}
              </span>
              <span className="hidden max-w-28 truncate sm:inline">{firstName}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLogoutError(null)
                void signOut().catch((error: unknown) => {
                  setLogoutError(error instanceof Error ? error.message : 'Unable to sign out.')
                })
              }}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        {/* Persistent Advisory Notice */}
        <AdvisoryBanner />

        {logoutError ? (
          <div role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800">
            {logoutError}
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile & Tablet Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-xs lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {NAV_ITEMS.map(({ to, shortLabel, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-15 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-gmc-navy' : 'text-slate-500 hover:text-gmc-dark'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-gmc-navy-soft text-gmc-navy' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>{shortLabel}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {profileOpen ? <ProfileModal onClose={() => setProfileOpen(false)} /> : null}
    </div>
  )
}
