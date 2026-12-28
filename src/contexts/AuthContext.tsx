import type { Session, User } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { isSupabaseConfigured, supabase } from '../services/supabase'
import { setStorageUserId } from '../utils/storage'
import { AuthContext, getFriendlyAuthError } from './auth'
import type { AuthContextValue } from './auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [sessionError, setSessionError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return

    let active = true
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session: Session | null) => {
        if (!active) return
        setUser(session?.user ?? null)
        setStorageUserId(session?.user.id ?? null)
        setSessionError(null)
        setLoading(false)
      },
    )

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error
        if (!active) return
        setUser(data.session?.user ?? null)
        setStorageUserId(data.session?.user.id ?? null)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (!active) return
        setSessionError(getFriendlyAuthError(error))
        setLoading(false)
      })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured: isSupabaseConfigured,
      sessionError,
      async signIn(email, password) {
        if (!supabase) throw new Error('Supabase is not configured. Add the required VITE_SUPABASE_* values.')
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      },
      async signUp(email, password) {
        if (!supabase) throw new Error('Supabase is not configured. Add the required VITE_SUPABASE_* values.')
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        return !data.session
      },
      async signOut() {
        if (!supabase) throw new Error('Supabase is not configured. Add the required VITE_SUPABASE_* values.')
        const { error } = await supabase.auth.signOut()
        if (error) throw error
      },
    }),
    [user, loading, sessionError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
