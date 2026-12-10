import { Alert, Box, Button, Typography } from '@mui/material'
import EnhancedTable, { HeadCell } from 'components/EnhancedTable'
import Modal from 'components/Modal'
import { useEffect } from 'react'
import { useAppDispatch } from 'redux/hooks'
import { DeleteHarborUsersApiResponse, useDeleteHarborUsersMutation } from 'redux/otomiApi'
import { modalClosed, modalOpened } from 'redux/reducers'
import getApiErrorMessage from 'utils/apiErrorMessage'

type HarborUserResult = DeleteHarborUsersApiResponse['results'][number]

const previewHeadCells: HeadCell[] = [
  { id: 'username', label: 'Username' },
  { id: 'email', label: 'Email' },
]
const resultHeadCells: HeadCell[] = [
  { id: 'username', label: 'Username' },
  { id: 'status', label: 'Status' },
  { id: 'error', label: 'Error', renderer: (result: HarborUserResult) => result.error ?? '-' },
]

interface Props {
  open: boolean
  handleClose: () => void
}

export default function DeleteHarborUsersModal({ open, handleClose }: Props) {
  const dispatch = useAppDispatch()
  const [previewUsers, preview] = useDeleteHarborUsersMutation()
  const [deleteUsers, deletion] = useDeleteHarborUsersMutation()
  const requestError = deletion.error ?? preview.error

  // Show request errors in this modal instead of replacing the page with the global error
  useEffect(() => {
    if (!open) return undefined
    dispatch(modalOpened())
    return () => {
      dispatch(modalClosed())
    }
  }, [open, dispatch])

  const close = () => {
    if (preview.isLoading || deletion.isLoading) return
    preview.reset()
    deletion.reset()
    handleClose()
  }

  const closeUnlessBackdropClick = (_event: unknown, reason?: string) => {
    if (reason !== 'backdropClick') close()
  }

  const startPreview = () => {
    if (preview.isLoading) return
    previewUsers({ dryRun: true })
  }

  const startDeletion = () => {
    if (deletion.isLoading) return
    deleteUsers({ dryRun: false })
  }

  const errorAlert = requestError && (
    <Alert severity='error' sx={{ mb: 2 }}>
      {getApiErrorMessage(requestError, 'Something went wrong while deleting Harbor users.')}
    </Alert>
  )

  if (deletion.data) {
    return (
      <Modal open={open} title='Deleted Harbor users' handleClose={closeUnlessBackdropClick} width={720} noFooter>
        <UserTable headCells={resultHeadCells} results={deletion.data.results} />
        <DoneButton onClick={close} />
      </Modal>
    )
  }

  if (preview.data) {
    const users = preview.data.results
    if (users.length === 0) {
      return (
        <Modal open={open} title='Delete Harbor users' handleClose={close} width={720} noFooter>
          <Typography>There are no Harbor users to delete.</Typography>
          <DoneButton onClick={close} />
        </Modal>
      )
    }
    return (
      <Modal
        open={open}
        title='Delete Harbor users'
        handleClose={closeUnlessBackdropClick}
        width={720}
        handleAction={startDeletion}
        actionButtonText={deletion.isLoading ? 'Deleting...' : `Delete ${users.length} users`}
        actionButtonColor='error'
      >
        {errorAlert}
        <Alert severity='warning'>
          These users will be deleted, with their CLI secrets and the project memberships given to them directly. Team
          projects and their robot accounts are not affected.
        </Alert>
        <UserTable headCells={previewHeadCells} results={users} />
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      title='Delete Harbor users'
      handleClose={close}
      handleAction={startPreview}
      actionButtonText={preview.isLoading ? 'Loading...' : 'Show users'}
      actionButtonColor='primary'
    >
      {errorAlert}
      <Typography>
        Users who used Harbor with Keycloak get an &quot;already exists&quot; error when they log in with Dex, until
        their old Harbor account is deleted. This deletes every Harbor user except the built-in admin account. You first
        see which users will be deleted.
      </Typography>
    </Modal>
  )
}

function UserTable({ headCells, results }: { headCells: HeadCell[]; results: HarborUserResult[] }) {
  return (
    <Box sx={{ mt: 2, maxHeight: '50vh', overflowY: 'auto', '& td': { overflowWrap: 'anywhere' } }}>
      <EnhancedTable disableSelect headCells={headCells} rows={results} idKey='username' orderByStart='username' />
    </Box>
  )
}

function DoneButton({ onClick }: { onClick: () => void }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
      <Button variant='contained' onClick={onClick}>
        Done
      </Button>
    </Box>
  )
}
