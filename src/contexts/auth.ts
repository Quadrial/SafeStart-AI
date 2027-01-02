import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

export interface UserProfileData {
  firstName: string
  lastName: string
  jobTitle: string
  department: string
  employeeId: string
}

export interface AuthContextValue {
  user: User | null
  loading: boolean
  configured: boolean
  sessionError: string | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<boolean>
  signOut: () => Promise<void>
  updateProfile: (profile: UserProfileData) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider.')
  return value
}

export function getUserProfile(user: User | null): UserProfileData {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>
  const str = (key: string) => (typeof meta[key] === 'string' ? (meta[key] as string).trim() : '')
  const fallbackName = str('full_name')
  const [splitFirst = '', ...rest] = fallbackName ? fallbackName.split(/\s+/) : []

  return {
    firstName: str('first_name') || splitFirst,
    lastName: str('last_name') || rest.join(' '),
    jobTitle: str('job_title'),
    department: str('department'),
    employeeId: str('employee_id'),
  }
}

export function getUserDisplayFirstName(user: User | null): string {
  const profile = getUserProfile(user)
  if (profile.firstName) return profile.firstName
  const localPart = user?.email?.split('@')[0]?.split(/[._-]/)[0] ?? ''
  if (!localPart) return 'Profile'
  return localPart.charAt(0).toUpperCase() + localPart.slice(1)
}

export function getUserInitials(user: User | null): string {
  const profile = getUserProfile(user)
  const first = profile.firstName.charAt(0)
  const last = profile.lastName.charAt(0)
  if (first || last) return `${first}${last}`.toUpperCase()
  const emailChar = user?.email?.charAt(0)
  return emailChar ? emailChar.toUpperCase() : 'U'
}

export function getFriendlyAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  if (message.includes('invalid login credentials')) return 'Email or password is incorrect.'
  if (message.includes('already registered') || message.includes('already been registered')) {
    return 'An account with this email already exists. Sign in instead.'
  }
  if (message.includes('password should be at least') || message.includes('weak_password')) {
    return 'Choose a stronger password with at least 8 characters.'
  }
  if (message.includes('invalid email')) return 'Enter a valid email address.'
  if (message.includes('rate limit')) return 'Too many attempts. Wait a few minutes and try again.'
  return error instanceof Error ? error.message : 'Authentication failed. Please try again.'
}
