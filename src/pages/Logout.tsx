import LoadingScreen from 'components/LoadingScreen'
import { clearLocalStorage } from 'hooks/useLocalStorage'
import { useSession } from 'providers/Session'
import React, { useEffect } from 'react'
import { useDeleteCloudttyMutation, useLogoutMutation } from 'redux/otomiApi'

interface Props {
  fetchError?: boolean
}

export default function Logout({ fetchError = false }: Props): React.ReactElement {
  const { oboTeamId } = useSession()
  const [deleteCloudtty] = useDeleteCloudttyMutation()
  const [logout] = useLogoutMutation()
  useEffect(() => {
    if (fetchError) window.location.reload()
    else {
      // Every sign-out call runs here, on /logout: if the proxy session has expired, the 401
      // re-login returns to /logout and finishes signing out instead of landing on the old page.
      const signOut = async () => {
        // RTK Query mutations resolve with { error } rather than rejecting, so a failure here does not stop the flow.
        if (oboTeamId) await deleteCloudtty({ teamId: oboTeamId })
        await logout()
        clearLocalStorage('oboTeamId')
        window.location.assign('/platform-logout')
      }
      signOut()
    }
    return () => {
      window.location.reload()
    }
  }, [fetchError])
  return <LoadingScreen />
}
