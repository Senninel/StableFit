import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeftIcon, LogOutIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ErrorState } from '@/shared/components/ErrorState'
import { ErrorSummary } from '@/shared/components/ErrorSummary'
import { FormAlert } from '@/shared/components/FormAlert'
import { Logo } from '@/shared/components/Logo'
import { SubmitButton } from '@/shared/components/SubmitButton'
import { ThemeToggle } from '@/shared/components/ThemeToggle'
import { type CurrentUser, useCurrentUser } from '@/shared/hooks/useCurrentUser'
import { useLogout } from '@/shared/hooks/useLogout'
import { isMissingProfile, useMyProfile } from '@/shared/hooks/useMyProfile'
import { type ServerFieldErrors, withServerErrors } from '@/shared/lib/server-field-errors'
import { Button } from '@/shared/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Skeleton } from '@/shared/ui/skeleton'

import { BodyFields, CaloriesField, GoalField, ScheduleField } from '../components/ProfileFields'
import { summarizeErrors } from '../form-errors'
import { useCreateProfile } from '../hooks/useProfileMutations'
import {
  EMPTY_PROFILE_FORM,
  type OnboardingOutput,
  type OnboardingValues,
  onboardingSchema,
  type ProfileField,
  toUpdateRequest,
} from '../schema'
import { mapProfileError } from '../server-errors'
import { getStep, ONBOARDING_STEPS, stepOfField } from '../steps'

const ID = 'onboarding'

/** Signed in without a profile. Users who already have one never see this page. */
export default function OnboardingPage() {
  const profile = useMyProfile()
  const { data: user } = useCurrentUser()

  let content
  if (profile.isSuccess) return <Navigate to="/" replace />
  if (profile.isPending || !user) {
    content = (
      <div className="flex flex-col gap-4" aria-busy="true">
        <span className="sr-only">Se incarca...</span>
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    )
  } else if (!isMissingProfile(profile.error)) {
    content = (
      <ErrorState
        message="Nu am putut verifica profilul. Verifica conexiunea si incearca din nou."
        onRetry={() => void profile.refetch()}
      />
    )
  } else {
    content = <OnboardingWizard user={user} />
  }

  return <OnboardingLayout>{content}</OnboardingLayout>
}

function OnboardingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { logout, isPending } = useLogout()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-between gap-2 px-4 md:h-16">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              aria-busy={isPending}
              aria-label="Iesi din cont"
              className="min-w-11 px-2 sm:px-3"
              onClick={() => void logout()}
            >
              <LogOutIcon aria-hidden="true" className="size-5" />
              <span className="hidden sm:inline">Iesi din cont</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 p-4 pb-0 md:py-8">{children}</main>
    </div>
  )
}

function OnboardingWizard({ user }: Readonly<{ user: CurrentUser }>) {
  const navigate = useNavigate()
  const { create, isPending } = useCreateProfile()
  const [step, setStep] = useState(0)
  const [attempted, setAttempted] = useState<ReadonlySet<number>>(() => new Set())
  const [formError, setFormError] = useState<string | null>(null)
  const [serverErrors] = useState<ServerFieldErrors>(() => new Map())
  const headingRef = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  const form = useForm<OnboardingValues, unknown, OnboardingOutput>({
    resolver: withServerErrors(zodResolver(onboardingSchema), serverErrors),
    mode: 'onTouched',
    shouldFocusError: true,
    // Name starts as the username: one less thing to type.
    defaultValues: { ...EMPTY_PROFILE_FORM, name: user.username },
  })

  const current = getStep(step)
  const isLast = step === ONBOARDING_STEPS.length - 1

  // Move focus to the new step's heading so screen readers announce it (not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])

  const goNext = async () => {
    setAttempted((prev) => new Set(prev).add(step))
    const valid = await form.trigger([...current.fields], { shouldFocus: true })
    if (valid) setStep((s) => s + 1)
  }

  const submit = form.handleSubmit(
    async (values) => {
      if (isPending) return
      setFormError(null)
      try {
        await create({
          ...toUpdateRequest(values),
          username: user.username,
          email: user.email,
          name: values.name,
        })
        toast.success('Profil creat. Spor la antrenament!')
        void navigate('/', { replace: true })
      } catch (error) {
        const mapped = mapProfileError(error)
        const fields = (Object.keys(mapped.fields) as ProfileField[]).sort(
          (a, b) => stepOfField(a) - stepOfField(b),
        )
        for (const field of fields) {
          const message = mapped.fields[field] ?? ''
          serverErrors.set(field, { value: form.getValues(field), message })
          form.setError(field, { type: 'server', message })
        }
        const first = fields[0]
        if (first) {
          setStep(stepOfField(first))
          setAttempted((prev) => new Set(prev).add(stepOfField(first)))
          // Wait for the step's fields to mount before focusing.
          requestAnimationFrame(() => form.setFocus(first))
        }
        setFormError(mapped.form)
      }
    },
    () => setAttempted((prev) => new Set(prev).add(step)),
  )

  const errors = form.formState.errors
  const summary = attempted.has(step) ? summarizeErrors(errors, ID, current.fields) : []
  const nameError = errors.name

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          if (isLast) return void submit(e)
          e.preventDefault()
          void goNext()
        }}
      >
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-muted-foreground">
            Pas {step + 1} din {ONBOARDING_STEPS.length}
          </p>
          <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary-tint transition-transform duration-200 ease-out motion-reduce:transition-none"
              style={{
                width: '100%',
                transform: `translateX(-${100 - ((step + 1) / ONBOARDING_STEPS.length) * 100}%)`,
              }}
            />
          </div>
        </div>

        <header>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold outline-none">
            {current.title}
          </h1>
          <p className="mt-1 text-base text-muted-foreground">{current.description}</p>
        </header>

        {summary.length > 1 ? <ErrorSummary errors={summary} /> : null}
        {formError ? <FormAlert message={formError} /> : null}

        <div className="flex flex-col gap-5">
          {step === 0 ? <GoalField idPrefix={ID} cards /> : null}
          {step === 1 ? <BodyFields idPrefix={ID} /> : null}
          {step === 2 ? <ScheduleField idPrefix={ID} /> : null}
          {step === 3 ? (
            <>
              <Field data-invalid={!!nameError}>
                <FieldLabel htmlFor={`${ID}-name`}>Numele afisat</FieldLabel>
                <Input
                  id={`${ID}-name`}
                  autoComplete="name"
                  aria-invalid={!!nameError}
                  aria-describedby={nameError ? `${ID}-name-error` : `${ID}-name-hint`}
                  {...form.register('name')}
                />
                {nameError ? (
                  <FieldError id={`${ID}-name-error`} errors={[nameError]} />
                ) : (
                  <FieldDescription id={`${ID}-name-hint`}>
                    Asa te vad partenerii de antrenament.
                  </FieldDescription>
                )}
              </Field>
              <CaloriesField idPrefix={ID} />
            </>
          ) : null}
        </div>

        {/* Phones: pinned to the bottom, so Continua never jumps when an error appears. */}
        <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-border bg-background/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          {step > 0 ? (
            <Button type="button" variant="outline" size="lg" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeftIcon aria-hidden="true" />
              Inapoi
            </Button>
          ) : null}
          {isLast ? (
            <SubmitButton busy={isPending} busyLabel="Se creeaza profilul..." className="flex-1">
              Creeaza profilul
            </SubmitButton>
          ) : (
            <Button type="submit" size="lg" className="flex-1">
              Continua
            </Button>
          )}
        </div>
      </form>
    </FormProvider>
  )
}
