import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'

interface AuthState {
  email: string | null
  /** Effective admin: a real admin who is not currently previewing the site as a visitor. Drives every edit control. */
  isAdmin: boolean
  /** Actually listed in the admins table (so the view-as-visitor switch should be offered). */
  realAdmin: boolean
  viewAsVisitor: boolean
  setViewAsVisitor: (v: boolean) => void
  loading: boolean
  signIn: (email: string, password: string) => Promise<string | null> // returns an error message, or null on success
  signOut: () => Promise<void>
}

const Ctx = createContext<AuthState>({ email: null, isAdmin: false, realAdmin: false, viewAsVisitor: false, setViewAsVisitor: () => {}, loading: false, signIn: async () => 'Not connected', signOut: async () => {} })
export const useAuth = () => useContext(Ctx)
const VISITOR_KEY = "csd2.viewAsVisitor"

/** Tracks the Supabase session and whether the signed-in user is listed in the admins table (via is_admin()). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [realAdmin, setIsAdmin] = useState(false)
  const [viewAsVisitor, setViewAsVisitorState] = useState(() => sessionStorage.getItem(VISITOR_KEY) === "1")
  const setViewAsVisitor = useCallback((v: boolean) => { sessionStorage.setItem(VISITOR_KEY, v ? "1" : "0"); setViewAsVisitorState(v) }, [])
  const [loading, setLoading] = useState(!!supabase)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !session) { setIsAdmin(false); return }
    let live = true
    supabase.rpc('is_admin').then(({ data }) => { if (live) setIsAdmin(data === true) })
    return () => { live = false }
  }, [session])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'The site is not connected to a database.'
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? error.message : null
  }, [])
  const signOut = useCallback(async () => { await supabase?.auth.signOut() }, [])

  const value = useMemo(() => ({ email: session?.user.email ?? null, isAdmin: realAdmin && !viewAsVisitor, realAdmin, viewAsVisitor, setViewAsVisitor, loading, signIn, signOut }),
    [session, realAdmin, viewAsVisitor, setViewAsVisitor, loading, signIn, signOut])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
