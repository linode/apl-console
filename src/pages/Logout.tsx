import LoadingScreen from 'components/LoadingScreen'
import { clearLocalStorage } from 'hooks/useLocalStorage'
import { useSession } from 'providers/Session'
import React, { useEffect } from 'react'
import { useAppDispatch } from 'redux/hooks'
import { otomiApi, useDeleteCloudttyMutation, useLogoutMutation } from 'redux/otomiApi'

const AUTH_TIME_KEY = 'logoutAuthTime'
const STARTED_KEY = 'logoutStarted'

/** Called when the user clicks sign out, so /logout can tell a silent re-login from a fresh one. */
export const rememberAuthTimeForLogout = (authTime?: number): void => {
  window.sessionStorage.removeItem(STARTED_KEY)
  if (authTime) window.sessionStorage.setItem(AUTH_TIME_KEY, String(authTime))
  else window.sessionStorage.removeItem(AUTH_TIME_KEY)
}

const forgetLogout = (): void => {
  window.sessionStorage.removeItem(AUTH_TIME_KEY)
  window.sessionStorage.removeItem(STARTED_KEY)
}

interface Props {
  fetchError?: boolean
}

export default function Logout({ fetchError = false }: Props): React.ReactElement {
  const { oboTeamId } = useSession()
  const dispatch = useAppDispatch()
  const [deleteCloudtty] = useDeleteCloudttyMutation()
  const [logout] = useLogoutMutation()
  useEffect(() => {
    if (fetchError) window.location.reload()
    else {
      // Every sign-out call runs here, on /logout: if the proxy session has expired, the 401
      // re-login returns to /logout and finishes signing out instead of landing on the old page.
      const signOut = async () => {
        // Back on /logout after a re-login. If it was not a silent SSO login but the user entered
        // credentials again (the IdP session had expired too), they want to be signed in, not out.
        if (window.sessionStorage.getItem(STARTED_KEY)) {
          const authTimeAtClick = window.sessionStorage.getItem(AUTH_TIME_KEY)
          const request = dispatch(otomiApi.endpoints.getSession.initiate())
          const { data } = await request
          request.unsubscribe()
          const authTime = data?.user?.authTime
          if (authTimeAtClick && authTime && String(authTime) !== authTimeAtClick) {
            forgetLogout()
            window.location.replace('/')
            return
          }
        }
        window.sessionStorage.setItem(STARTED_KEY, '1')
        // RTK Query mutations resolve with { error } rather than rejecting, so a failure here does not stop the flow.
        if (oboTeamId) await deleteCloudtty({ teamId: oboTeamId })
        await logout()
        forgetLogout()
        clearLocalStorage('oboTeamId')
        window.location.replace('/platform-logout')
      }
      signOut()
    }
    return () => {
      window.location.reload()
    }
  }, [fetchError])
  return <LoadingScreen />
}
