import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthContext from './contextStore'
import api from '../services/api'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [verificationStatus, setVerificationStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadWorkerStatus = useCallback(async (currentUser) => {
    if (currentUser?.role !== 'WORKER') {
      setVerificationStatus(null)
      return
    }
    const { data } = await api.get('/workers/verification-status')
    setVerificationStatus(data.verificationStatus)
  }, [])

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/auth/me')
    setUser(data.user)
    await loadWorkerStatus(data.user)
    return data.user
  }, [loadWorkerStatus])

  useEffect(() => {
    let active = true
    api.get('/auth/me')
      .then(({ data }) => {
        if (!active) return null
        setUser(data.user)
        if (data.user.role === 'WORKER') {
          return api.get('/workers/verification-status')
            .then((response) => {
              if (active) setVerificationStatus(response.data.verificationStatus)
            })
        }
        setVerificationStatus(null)
        return null
      })
      .catch(() => {
        if (active) {
          setUser(null)
          setVerificationStatus(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshUser])

  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/auth/login', credentials)
    setUser(data.user)
    setVerificationStatus(data.verificationStatus || null)
    return data
  }, [])

  const logout = useCallback(async () => {
    await api.post('/auth/logout')
    setUser(null)
    setVerificationStatus(null)
  }, [])

  const value = useMemo(
    () => ({ user, verificationStatus, loading, login, logout, refreshUser }),
    [user, verificationStatus, loading, login, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
