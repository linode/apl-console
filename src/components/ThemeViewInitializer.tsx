import React, { useEffect } from 'react'
import { useSession } from 'providers/Session'
import useSettings from 'hooks/useSettings'

/**
 * Initializes theme view based on user role.
 * Non-platform admin users are automatically set to 'team' view.
 */
export default function ThemeViewInitializer() {
  const { user } = useSession()
  const { onChangeView } = useSettings()

  useEffect(() => {
    // No session is fetched on /logout, so there is no user to base the view on.
    if (!user) return
    const { isPlatformAdmin } = user
    if (!isPlatformAdmin) onChangeView({ target: { value: 'team' } } as React.ChangeEvent<HTMLInputElement>)
  }, [])

  return null
}
