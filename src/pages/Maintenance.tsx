/* eslint-disable @typescript-eslint/no-floating-promises */
import PaperLayout from 'layouts/Paper'
import React, { useState } from 'react'
import { Box, Button, Tooltip, Typography } from '@mui/material'
import HeaderTitle from 'components/HeaderTitle'
import ObjWizardModal from 'components/ObjWizardModal'
import { useLocalStorage } from 'react-use'
import { useGetSettingsQuery } from 'redux/otomiApi'
import Section from 'components/Section'
import ImportKeycloakUsersModal from 'components/ImportKeycloakUsersModal'
import DeleteGiteaUsersModal from 'components/DeleteGiteaUsersModal'
import DeleteHarborUsersModal from 'components/DeleteHarborUsersModal'
import { useSession } from 'providers/Session'

const classes = {
  actionButton: {
    mt: 1,
    px: 0,
    typography: 'body1',
    fontWeight: 400,
    borderRadius: '1px',
    '&.MuiButton-root:hover': {
      bgcolor: 'transparent',
    },
  },
}

export default function (): React.ReactElement {
  const [, setShowObjWizard] = useLocalStorage<boolean>('showObjWizard')
  const [showImportKeycloakUsers, setShowImportKeycloakUsers] = useState(false)
  const [showDeleteGiteaUsers, setShowDeleteGiteaUsers] = useState(false)
  const [showDeleteHarborUsers, setShowDeleteHarborUsers] = useState(false)
  const { appsEnabled, settings } = useSession()
  const canImportKeycloakUsers = settings?.otomi?.oidc?.authenticationLayer === 'dex' && appsEnabled?.keycloak
  const canDeleteGiteaUsers = appsEnabled?.gitea
  const canDeleteHarborUsers = canImportKeycloakUsers && appsEnabled?.harbor
  const { data } = useGetSettingsQuery({ ids: ['obj'] })
  const isObjStorageConfigured = (): boolean => {
    const linode: any = data?.obj?.provider?.type === 'linode' ? data.obj.provider.linode : {}
    const { accessKeyId, secretAccessKey, region } = linode
    return Boolean(accessKeyId || secretAccessKey || region)
  }
  const handleShowObjWizard = () => {
    setShowObjWizard(true)
    window.location.reload()
  }

  const comp = (
    <Box sx={{ p: 2 }}>
      <HeaderTitle title='Maintenance' resourceType='maintenance' />

      <Section>
        <Typography variant='h6' sx={{ fontWeight: 700 }}>
          Actions
        </Typography>
        <Tooltip title={isObjStorageConfigured() ? 'Object storage settings are already configured.' : ''}>
          <span>
            <Button
              variant='text'
              color='primary'
              sx={classes.actionButton}
              onClick={handleShowObjWizard}
              disabled={isObjStorageConfigured()}
            >
              Start Object Storage Wizard
            </Button>
          </span>
        </Tooltip>
        {canImportKeycloakUsers && (
          <Button
            variant='text'
            color='primary'
            sx={{ ...classes.actionButton, display: 'block' }}
            onClick={() => setShowImportKeycloakUsers(true)}
          >
            Import Keycloak users into Dex
          </Button>
        )}
        {canDeleteGiteaUsers && (
          <Button
            variant='text'
            color='primary'
            sx={{ ...classes.actionButton, display: 'block' }}
            onClick={() => setShowDeleteGiteaUsers(true)}
          >
            Delete Gitea users
          </Button>
        )}
        {canDeleteHarborUsers && (
          <Button
            variant='text'
            color='primary'
            sx={{ ...classes.actionButton, display: 'block' }}
            onClick={() => setShowDeleteHarborUsers(true)}
          >
            Delete Harbor users
          </Button>
        )}
      </Section>
      <ObjWizardModal />
      <ImportKeycloakUsersModal open={showImportKeycloakUsers} handleClose={() => setShowImportKeycloakUsers(false)} />
      <DeleteGiteaUsersModal open={showDeleteGiteaUsers} handleClose={() => setShowDeleteGiteaUsers(false)} />
      <DeleteHarborUsersModal open={showDeleteHarborUsers} handleClose={() => setShowDeleteHarborUsers(false)} />
    </Box>
  )

  // title is set in component as it knows more to put in the url (like tab chosen)
  return <PaperLayout comp={comp} loading={false} />
}
