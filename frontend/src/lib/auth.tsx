import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  getCurrentUser,
  getSetupStatus,
  loginAccount,
  logoutAccount,
  onUnauthorized,
  recoverAccount,
  setupAccount,
  type AuthUser,
} from "@/lib/api"

type AuthContextValue = {
  ready: boolean
  user: AuthUser | null
  setupRequired: boolean
  recoveryKey: string | null
  error: string | null
  isLoading: boolean
  login: (username: string, password: string) => Promise<void>
  setup: (values: { username: string; password: string; fullName: string }) => Promise<void>
  recover: (values: { username: string; recoveryKey: string; newPassword: string }) => Promise<string>
  logout: () => Promise<void>
  acknowledgeRecoveryKey: () => void
  clearError: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [setupRequired, setSetupRequired] = useState(false)
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    const bootstrap = async () => {
      try {
        const status = await getSetupStatus()
        if (cancelled) return

        if (status.setupRequired) {
          setSetupRequired(true)
          setUser(null)
          setReady(true)
          return
        }

        try {
          const currentUser = await getCurrentUser()
          if (cancelled) return
          setSetupRequired(false)
          setUser(currentUser)
        } catch {
          if (cancelled) return
          setSetupRequired(false)
          setUser(null)
        }
      } catch {
        if (!cancelled) {
          setSetupRequired(false)
          setUser(null)
        }
      } finally {
        if (!cancelled) setReady(true)
      }
    }

    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return onUnauthorized(() => {
      setUser(null)
      setRecoveryKey(null)
    })
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    setIsLoading(true)
    setError(null)
    try {
      const nextUser = await loginAccount({ username, password })
      setUser(nextUser)
      setSetupRequired(false)
      setRecoveryKey(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in")
      throw caught
    } finally {
      setIsLoading(false)
    }
  }, [])

  const setup = useCallback(async (values: { username: string; password: string; fullName: string }) => {
    setIsLoading(true)
    setError(null)
    try {
      const result = await setupAccount(values)
      const nextUser = await getCurrentUser()
      setUser(nextUser)
      setSetupRequired(false)
      setRecoveryKey(result.recoveryKey)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to complete setup")
      throw caught
    } finally {
      setIsLoading(false)
    }
  }, [])

  const recover = useCallback(async (values: { username: string; recoveryKey: string; newPassword: string }) => {
    setIsLoading(true)
    setError(null)
    try {
      const result = await recoverAccount(values)
      setUser(null)
      return result.recoveryKey
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to recover account")
      throw caught
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutAccount()
    } finally {
      setUser(null)
      setRecoveryKey(null)
      setError(null)
    }
  }, [])

  const acknowledgeRecoveryKey = useCallback(() => setRecoveryKey(null), [])
  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user,
      setupRequired,
      recoveryKey,
      error,
      isLoading,
      login,
      setup,
      recover,
      logout,
      acknowledgeRecoveryKey,
      clearError,
    }),
    [ready, user, setupRequired, recoveryKey, error, isLoading, login, setup, recover, logout, acknowledgeRecoveryKey, clearError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}
