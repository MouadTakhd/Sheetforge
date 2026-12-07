// src/routes/about.tsx
import { useEffect, useRef, useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { Avatar, AvatarFallback, AvatarImage } from '@sheetforge/ui/components/avatar'
import { Badge } from '@sheetforge/ui/components/badge'
import { Button } from '@sheetforge/ui/components/button'
import { Card, CardContent } from '@sheetforge/ui/components/card'
import { FormulaBar } from '@sheetforge/ui/components/formula-bar'
import { Input } from '@sheetforge/ui/components/input'
import { Label } from '@sheetforge/ui/components/label'
import { Separator } from '@sheetforge/ui/components/separator'
import { Skeleton } from '@sheetforge/ui/components/skeleton'
import api from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { AlertMatrix, type AlertMessage } from '@sheetforge/ui/components/AlertMatrix'
import { FormErrors, ProfileFormValues, UserProfileData } from '@/interfaces'
import { AlertCircle, Camera, Loader2, LogOut, RotateCw, Trash2 } from 'lucide-react'

// Placeholder figures until the API exposes real storage usage.
const STORAGE_USED_MB = 4.2
const STORAGE_LIMIT_MB = 50

const patchHeaders = {
  headers: {
    // for api platform headers 'Content-Type': 'application/merge-patch+json',
    'Content-Type': 'application/json'

  },
}

export const Route = createFileRoute('/about')({
  beforeLoad: () => {
    const token = localStorage.getItem('sheetforge_jwt_token')
    if (!token) {
      throw redirect({ to: '/auth' })
    }
  },
  component: AccountManagementPage,
})

function AccountManagementPage() {
  const logout = useAuth((state) => state.logout)
  const setUserStore = useAuth((state) => state.setUser)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [user, setUser] = useState<UserProfileData | null>(null)
  const [formValues, setFormValues] = useState<ProfileFormValues>({
    firstName: '',
    lastName: '',
    email: '',
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [message, setMessage] = useState<AlertMessage | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isAvatarLoading, setIsAvatarLoading] = useState(false)

  useEffect(() => {
    void fetchProfile()
  }, [])

  const hasPendingChanges = user
    ? formValues.firstName.trim() !== user.firstName || formValues.lastName.trim() !== user.lastName
    : false

  async function fetchProfile() {
    setIsLoading(true)
    try {
      const response = await api.get<UserProfileData>('/me')
      setUser(response.data)
      setFormValues({ 
        firstName: response.data.firstName ?? '',
        lastName: response.data.lastName ?? '',
        email: response.data.email ?? '',
      })
      setErrors({})
    } catch (error) {
      console.error('Failed to fetch account data', error)
      setMessage({
        type: 'error',
        text: 'Unable to load account details. Please refresh and try again.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFormValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors({})
    if (message?.type !== 'success') setMessage(null)
  }

  function handleReset() {
    if (!user) return
    setFormValues({ 
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.email ?? '',
    })
    setErrors({})
    setMessage({
      type: 'info',
      text: 'Changes were reset to your current account data.',
    })
  }

  async function handleProfileSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    
    const localErrors: FormErrors = {}
    if (!formValues.firstName.trim()) localErrors.firstName = 'First name is required.'
    if (!formValues.lastName.trim()) localErrors.lastName = 'Last name is required.'
    
    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors)
      return
    }

    setIsSaving(true)
    setMessage({ type: 'pending', text: 'Saving your changes…' })

    try {
      // FIXED: Discarding read-only email attributes from explicit mutation payloads
      const response = await api.patch<UserProfileData>(
        '/me',
        { 
          firstName: formValues.firstName.trim(),
          lastName: formValues.lastName.trim()
        },
        patchHeaders,
      )
      setUser(response.data)
      setUserStore(response.data)
      setMessage({
        type: 'success',
        text: 'Your profile has been updated successfully.',
      })
    } catch (error) {
      console.error('Failed to save profile', error)
      setMessage({
        type: 'error',
        text: 'Could not save your profile changes. Please try again.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleAvatarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > 4 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Your photo must be 4 MB or smaller.' })
      return
    }

    setIsAvatarLoading(true)
    setMessage({ type: 'pending', text: 'Uploading your photo…' })
    try {
      const mediaPayload = new FormData()
      mediaPayload.append('file', file)
      mediaPayload.append('role', 'avatar');
      const mediaResponse = await api.post('/media_objects', mediaPayload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const s3Url = mediaResponse.data.contentUrl

      const response = await api.patch<UserProfileData>(
        '/me',
        { profilePicture: s3Url },
        patchHeaders,
      )
      setUser(response.data)
      setUserStore(response.data)
      console.log(user)
      setMessage({ type: 'success', text: 'Your photo has been updated.' })
    } catch (error) {
      console.error('Failed to upload profile picture', error)
      setMessage({ type: 'error', text: 'Could not upload your photo. Check your connection and try again.' })
    } finally {
      setIsAvatarLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleRemoveAvatar() {
    if (!user?.profilePicture) return
    setIsAvatarLoading(true)
    setMessage({ type: 'pending', text: 'Removing your photo…' })

    try {
      const response = await api.patch<UserProfileData>(
        '/me',
        { profilePicture: null },
        patchHeaders,
      )
      setUser(response.data)
      setUserStore(response.data)
      setMessage({ type: 'success', text: 'Your photo has been removed.' })
    } catch (error) {
      console.error('Failed to remove profile picture', error)
      setMessage({ type: 'error', text: 'Could not remove your photo. Please try again.' })
    } finally {
      setIsAvatarLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading your account">
        <div className="space-y-2 border-b pb-6">
          <Skeleton className="h-9 w-40 rounded-md" />
          <Skeleton className="h-4 w-72 rounded-md" />
        </div>
        <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
          <Skeleton className="order-2 h-80 rounded-lg lg:order-1" />
          <Skeleton className="order-1 h-80 rounded-lg lg:order-2" />
        </div>
      </div>
    )
  }

  const signOutButton = (
    <Button variant="outline" onClick={() => logout()} className="h-9 gap-2 rounded-md px-3">
      <LogOut className="h-4 w-4" aria-hidden /> Sign out
    </Button>
  )

  const pageHeader = (
    <FormulaBar
      cell="E1"
      title="Account"
      description="Manage your name, photo and sign-in."
      actions={signOutButton}
    />
  )

  if (!user) {
    return (
      <div className="flex flex-col gap-8">
        {pageHeader}
        <Card className="rounded-lg border bg-card py-0">
          <CardContent className="flex flex-col items-start gap-4 p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
              <div className="space-y-1">
                <h2 className="text-base font-bold">We couldn't load your account</h2>
                <p className="text-sm text-muted-foreground">
                  Check your connection, then try again.
                </p>
              </div>
            </div>
            <Button onClick={() => void fetchProfile()} className="h-9 gap-2 rounded-md px-4">
              <RotateCw className="h-4 w-4" aria-hidden /> Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const initials =
    `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() ||
    user.email?.[0]?.toUpperCase() ||
    '?'
  const roleLabel = user.role?.replace('ROLE_', '').toLowerCase() || 'user'
  const storagePercent = Math.round((STORAGE_USED_MB / STORAGE_LIMIT_MB) * 100)

  // One "property | value" row of the form sheet.
  const rowLabel =
    'flex items-center border-b border-grid bg-header px-4 py-2.5 text-xs font-semibold text-header-foreground sm:border-r sm:py-3'
  const rowValue = 'space-y-1.5 border-b border-grid px-4 py-3'

  return (
    <div className="flex flex-col gap-8">
      {pageHeader}

      <AlertMatrix message={message} onClose={() => setMessage(null)} />

      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
        {/* Profile form sheet */}
        <section
          aria-labelledby="profile-heading"
          className="order-2 overflow-hidden rounded-lg border bg-card lg:order-1"
        >
          <div className="border-b border-grid px-4 py-3">
            <h2 id="profile-heading" className="text-base font-bold tracking-tight">
              Profile
            </h2>
            <p className="text-sm text-muted-foreground">
              Your name appears on your exports and shared files.
            </p>
          </div>

          <form onSubmit={handleProfileSubmit} className="m-0 p-0" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr]">
              <Label htmlFor="firstName" className={rowLabel}>
                First name
              </Label>
              <div className={rowValue}>
                <Input
                  id="firstName"
                  name="firstName"
                  autoComplete="given-name"
                  value={formValues.firstName}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.firstName)}
                  aria-describedby={errors.firstName ? 'firstName-error' : undefined}
                  className="h-9 rounded-md text-sm"
                />
                {errors.firstName && (
                  <p id="firstName-error" className="text-xs font-medium text-destructive">
                    {errors.firstName}
                  </p>
                )}
              </div>

              <Label htmlFor="lastName" className={rowLabel}>
                Last name
              </Label>
              <div className={rowValue}>
                <Input
                  id="lastName"
                  name="lastName"
                  autoComplete="family-name"
                  value={formValues.lastName}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.lastName)}
                  aria-describedby={errors.lastName ? 'lastName-error' : undefined}
                  className="h-9 rounded-md text-sm"
                />
                {errors.lastName && (
                  <p id="lastName-error" className="text-xs font-medium text-destructive">
                    {errors.lastName}
                  </p>
                )}
              </div>

              <Label htmlFor="account-email" className={rowLabel}>
                Email
              </Label>
              <div className={rowValue}>
                <Input
                  id="account-email"
                  name="email"
                  type="email"
                  value={formValues.email}
                  readOnly
                  aria-describedby="account-email-help"
                  className="h-9 rounded-md bg-muted text-sm text-muted-foreground"
                />
                <p id="account-email-help" className="text-xs text-muted-foreground">
                  Contact support to change your email.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 px-4 py-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={handleReset}
                disabled={!hasPendingChanges || isSaving}
                className="h-9 rounded-md px-4"
              >
                Discard changes
              </Button>
              <Button
                type="submit"
                disabled={isSaving || !hasPendingChanges}
                className="h-9 gap-2 rounded-md px-4"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {isSaving ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          </form>
        </section>

        {/* Photo, role, storage, ID */}
        <Card className="order-1 rounded-lg border bg-card py-0 lg:order-2">
          <CardContent className="space-y-5 p-5">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="relative">
                <Avatar className="size-20 rounded-md after:rounded-md">
                  {user.profilePicture && (
                    <AvatarImage
                      src={user.profilePicture}
                      alt="Your profile photo"
                      className="rounded-md"
                    />
                  )}
                  <AvatarFallback className="rounded-md bg-selection text-2xl font-bold text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {isAvatarLoading && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-md bg-background/70">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
                    <span className="sr-only">Updating photo</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-bold tracking-tight">{user.fullName || '—'}</h2>
                <Badge
                  variant="outline"
                  className="rounded-sm border-grid bg-header font-mono text-[11px] font-medium text-header-foreground uppercase"
                >
                  {roleLabel}
                </Badge>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAvatarLoading}
                  className="h-9 gap-2 rounded-md px-3"
                >
                  <Camera className="h-4 w-4" aria-hidden />
                  {user.profilePicture ? 'Change photo' : 'Upload photo'}
                </Button>
                {user.profilePicture && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleRemoveAvatar}
                    disabled={isAvatarLoading}
                    className="h-9 gap-2 rounded-md px-3 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden /> Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">JPG or PNG, up to 4 MB.</p>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Storage</span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {STORAGE_USED_MB} / {STORAGE_LIMIT_MB} MB
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Storage used"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={storagePercent}
                className="h-1 w-full overflow-hidden rounded-sm sheet-grid"
              >
                <div className="h-full bg-primary" style={{ width: `${storagePercent}%` }} />
              </div>
              <p className="text-right font-mono text-[11px] text-muted-foreground tabular-nums">
                {storagePercent}%
              </p>
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Account ID</span>
              <span
                className="truncate font-mono text-xs tabular-nums"
                title={user.id || undefined}
              >
                {user.id || '—'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
