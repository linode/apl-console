import LoadingButton from '@mui/material/Button'
import { Box, MenuItem, Typography } from '@mui/material'
import { yupResolver } from '@hookform/resolvers/yup'
import ControlledCheckbox from 'components/forms/ControlledCheckbox'
import { TextField } from 'components/forms/TextField'
import { LandingHeader } from 'components/LandingHeader'
import { useHistory } from 'react-router-dom'
import Section from 'components/Section'
import PaperLayout from 'layouts/Paper'
import { useEffect, useMemo, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { useSession } from 'providers/Session'
import { useEditSettingsMutation, useGetSettingsQuery } from 'redux/otomiApi'
import KeyValue from 'components/forms/KeyValue'
import { Divider } from 'components/Divider'
import FormRow from 'components/forms/FormRow'
import Modal from 'components/Modal'
import snack from 'utils/snack'
import { PlatformSettingsFormValues, platformSettingsSchema } from './platform-settings.validator'

interface OtomiSettings extends Omit<PlatformSettingsFormValues, 'globalPullSecret' | 'nodeSelector'> {
  globalPullSecret?: {
    username?: string
    password?: string
    email?: string
    server?: string
  } | null

  nodeSelector?: Array<{
    name?: string
    value?: string
  }> | null

  isMultitenant?: boolean
  isPreInstalled?: boolean
  adminPassword?: string
  useORCS?: boolean
  aiEnabled?: boolean
  git?: unknown
  oidc?: { authenticationLayer?: PlatformSettingsFormValues['authenticationLayer'] }

  [key: string]: unknown
}

const EMPTY_FORM_VALUES: PlatformSettingsFormValues = {
  hasExternalDNS: false,
  hasExternalIDP: false,
  authenticationLayer: 'dex',
  version: '',
  globalPullSecret: {
    username: '',
    password: '',
    email: '',
    server: '',
  },
  nodeSelector: [],
}

const hasGlobalPullSecretValues = (globalPullSecret: PlatformSettingsFormValues['globalPullSecret']): boolean =>
  Boolean(globalPullSecret.username || globalPullSecret.password || globalPullSecret.email || globalPullSecret.server)

export default function PlatformSettingsPage() {
  const { refetchSettings, appsEnabled } = useSession()
  const history = useHistory()
  const canChangeAuthenticationLayer = Boolean(appsEnabled?.dex && appsEnabled?.keycloak)
  const [settingsToConfirm, setSettingsToConfirm] = useState<PlatformSettingsFormValues>()

  const { data, isLoading, isFetching, refetch } = useGetSettingsQuery({
    ids: ['otomi'],
  })

  const [editSettings, { isLoading: isUpdating }] = useEditSettingsMutation()

  const otomiSettings = useMemo(() => (data?.otomi ?? {}) as OtomiSettings, [data])

  const formValues = useMemo<PlatformSettingsFormValues>(
    () => ({
      hasExternalDNS: otomiSettings.hasExternalDNS ?? false,

      hasExternalIDP: otomiSettings.hasExternalIDP ?? false,

      authenticationLayer: otomiSettings.oidc?.authenticationLayer ?? 'dex',

      version: otomiSettings.version ?? '',

      globalPullSecret: {
        username: otomiSettings.globalPullSecret?.username ?? '',

        password: otomiSettings.globalPullSecret?.password ?? '',

        email: otomiSettings.globalPullSecret?.email ?? '',

        server: otomiSettings.globalPullSecret?.server ?? '',
      },

      nodeSelector: Array.isArray(otomiSettings.nodeSelector)
        ? otomiSettings.nodeSelector.map(({ name, value }) => ({
            name: name ?? '',
            value: value ?? '',
          }))
        : [],
    }),
    [otomiSettings],
  )

  const methods = useForm<PlatformSettingsFormValues>({
    resolver: yupResolver(platformSettingsSchema),
    defaultValues: EMPTY_FORM_VALUES,
  })

  const {
    control,
    register,
    reset,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isDirty },
  } = methods

  useEffect(() => {
    if (!data?.otomi) return

    reset(formValues)
  }, [data, formValues, reset])

  const onSubmit = async (values: PlatformSettingsFormValues) => {
    if (values.authenticationLayer !== formValues.authenticationLayer) setSettingsToConfirm(values)
    else await saveSettings(values)
  }

  const confirmAuthenticationLayerChange = async () => {
    const values = settingsToConfirm
    setSettingsToConfirm(undefined)
    await saveSettings(values)
  }

  const saveSettings = async (values: PlatformSettingsFormValues) => {
    const { git: _git, ...otomiSettingsWithoutGit } = otomiSettings

    const updatedOtomiSettings = {
      ...otomiSettingsWithoutGit,

      hasExternalDNS: values.hasExternalDNS,
      hasExternalIDP: values.hasExternalIDP,
      oidc: { ...otomiSettings.oidc, authenticationLayer: values.authenticationLayer },
      version: values.version,

      globalPullSecret: hasGlobalPullSecretValues(values.globalPullSecret) ? values.globalPullSecret : null,

      nodeSelector: values.nodeSelector
        .map(({ name, value }) => ({
          name: name.trim(),
          value: value.trim(),
        }))
        .filter(({ name, value }) => name.length > 0 || value.length > 0),
    }

    await editSettings({
      settingId: 'otomi',
      body: {
        otomi: updatedOtomiSettings as never,
      },
    }).unwrap()

    await Promise.all([refetch(), refetchSettings()])

    reset(values)

    snack.success('Platform settings saved successfully')

    history.push('/settings')
  }

  const comp = (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <LandingHeader title='Platform' />

        <Section title='Platform'>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              maxWidth: 900,
            }}
          >
            <Box>
              <TextField
                {...register('version')}
                label='Platform version'
                error={Boolean(errors.version)}
                errorText={errors.version?.message}
                helperText='The platform release version used by App Platform.'
                width='fullwidth'
              />
            </Box>

            {canChangeAuthenticationLayer && (
              <Box>
                <TextField
                  {...register('authenticationLayer')}
                  label='Authentication layer'
                  value={watch('authenticationLayer')}
                  onChange={(event) =>
                    setValue('authenticationLayer', event.target.value, {
                      shouldDirty: true,
                    })
                  }
                  helperText='The identity provider that the console and platform apps authenticate against.'
                  width='fullwidth'
                  select
                >
                  <MenuItem value='dex'>Dex</MenuItem>
                  <MenuItem value='keycloak'>Keycloak</MenuItem>
                </TextField>
              </Box>
            )}

            <Divider sx={{ mb: 2 }} />

            <Box>
              <ControlledCheckbox
                name='hasExternalDNS'
                control={control}
                label='Use external DNS'
                explainertext='Enable this when DNS records are managed outside App Platform. App Platform will not manage external DNS records.'
              />
            </Box>

            <Box sx={{ mt: 2 }}>
              <ControlledCheckbox
                name='hasExternalIDP'
                control={control}
                label='Use external identity provider'
                explainertext='Enable this when user authentication is managed by an external identity provider instead of the built-in identity provider.'
              />
            </Box>
          </Box>
        </Section>

        <Section
          title='Global pull secret'
          description='Configure registry credentials that are attached to the default service account in every team namespace.'
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box>
              <TextField
                {...register('globalPullSecret.server')}
                label='Registry server'
                error={Boolean(errors.globalPullSecret?.server)}
                errorText={errors.globalPullSecret?.server?.message}
                helperText='For example: docker.io'
                width='fullwidth'
              />
            </Box>

            <Divider sx={{ mt: 3, mb: 1 }} />

            <Box
              sx={{
                display: 'flex',
                gap: '5px',
                flexDirection: {
                  xs: 'column',
                  md: 'row',
                },
              }}
            >
              <FormRow spacing={10}>
                <TextField
                  {...register('globalPullSecret.username')}
                  label='Username'
                  error={Boolean(errors.globalPullSecret?.username)}
                  errorText={errors.globalPullSecret?.username?.message}
                  width='large'
                />

                <TextField
                  {...register('globalPullSecret.password')}
                  label='Password'
                  type='password'
                  autoComplete='new-password'
                  error={Boolean(errors.globalPullSecret?.password)}
                  errorText={errors.globalPullSecret?.password?.message}
                  width='large'
                />
              </FormRow>
            </Box>

            <Box sx={{ mt: 2 }}>
              <TextField
                {...register('globalPullSecret.email')}
                label='Email (optional)'
                type='email'
                error={Boolean(errors.globalPullSecret?.email)}
                errorText={errors.globalPullSecret?.email?.message}
                helperText='Optional contact email for the registry account.'
                width='fullwidth'
              />
            </Box>
          </Box>
        </Section>

        <Section>
          <KeyValue
            {...register('nodeSelector')}
            title='Node selector'
            subTitle='Restrict platform workloads to nodes matching these Kubernetes labels.'
            noMarginTop
            keyLabel='Name'
            valueLabel='Value'
            addLabel='Add node selector'
            keySize='large'
            valueSize='large'
            compressed
            error={Boolean(errors.nodeSelector)}
            errorText={typeof errors.nodeSelector?.message === 'string' ? errors.nodeSelector.message : undefined}
            helperText='For example: node-role.kubernetes.io/platform = true'
          />
        </Section>

        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            mt: 3,
          }}
        >
          <LoadingButton type='submit' variant='contained' loading={isUpdating} disabled={!isDirty || isFetching}>
            Save Changes
          </LoadingButton>
        </Box>
      </form>
      <Modal
        open={Boolean(settingsToConfirm)}
        title='Change authentication layer'
        handleClose={() => setSettingsToConfirm(undefined)}
        handleAction={confirmAuthenticationLayerChange}
        actionButtonText='Change'
      >
        <Typography>
          Every user will log in through {settingsToConfirm?.authenticationLayer === 'dex' ? 'Dex' : 'Keycloak'}. Users
          without an account there can no longer log in to the Console and the platform apps. Follow the migration guide
          before changing the authentication layer.
        </Typography>
      </Modal>
    </FormProvider>
  )

  return <PaperLayout comp={comp} loading={isLoading} title='Platform settings' />
}
