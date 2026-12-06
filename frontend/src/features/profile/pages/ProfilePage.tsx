import { zodResolver } from '@hookform/resolvers/zod'
import { type ReactNode, useMemo, useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import type { UserProfileDto } from '@/api/generated/model'
import { ErrorState } from '@/shared/components/ErrorState'
import { ErrorSummary } from '@/shared/components/ErrorSummary'
import { FormAlert } from '@/shared/components/FormAlert'
import { PageHeader } from '@/shared/components/PageHeader'
import { SubmitButton } from '@/shared/components/SubmitButton'
import { useMyProfile } from '@/shared/hooks/useMyProfile'
import { type ServerFieldErrors, withServerErrors } from '@/shared/lib/server-field-errors'
import { Skeleton } from '@/shared/ui/skeleton'

import { PreferredGymCard } from '../components/PreferredGymCard'
import {
  BioField,
  BodyFields,
  CaloriesField,
  GoalField,
  ScheduleField,
} from '../components/ProfileFields'
import { FIELD_ORDER, summarizeErrors } from '../form-errors'
import { useSaveProfile } from '../hooks/useProfileMutations'
import {
  createProfileSchema,
  type ProfileFormOutput,
  type ProfileFormValues,
  requiredFromSaved,
  toFormValues,
  toUpdateRequest,
} from '../schema'
import { mapProfileError } from '../server-errors'

const ID = 'profile'

function Section({
  id,
  title,
  children,
}: Readonly<{ id: string; title: string; children: ReactNode }>) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <span className="sr-only">Se incarca profilul...</span>
      {[40, 72, 32].map((h, i) => (
        <div key={i} className="flex flex-col gap-4 rounded-xl border border-border p-4 md:p-5">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="w-full" style={{ height: `${h * 2}px` }} />
        </div>
      ))}
    </div>
  )
}

export default function ProfilePage() {
  const profile = useMyProfile()

  let content: ReactNode
  if (profile.isPending) {
    content = <ProfileSkeleton />
  } else if (profile.isError) {
    content = (
      <ErrorState
        message="Nu am putut incarca profilul. Verifica conexiunea si incearca din nou."
        onRetry={() => void profile.refetch()}
      />
    )
  } else {
    content = (
      <>
        {/* Remount when a field becomes required (first saved), so the schema follows. */}
        <ProfileForm
          key={Object.values(requiredFromSaved(profile.data)).join()}
          profile={profile.data}
        />
        <PreferredGymCard profile={profile.data} />
      </>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Profil"
        description="Datele tale de antrenament. Le folosim pentru calorii si ca sa-ti gasim parteneri."
      />
      {content}
    </div>
  )
}

/**
 * Migrated from Blazor Profile.razor (edit mode). The create mode moved to onboarding and
 * logout to the account menu.
 */
function ProfileForm({ profile }: Readonly<{ profile: UserProfileDto }>) {
  const { save, isPending } = useSaveProfile()
  const [formError, setFormError] = useState<string | null>(null)
  const [serverErrors] = useState<ServerFieldErrors>(() => new Map())
  const schema = useMemo(() => createProfileSchema(requiredFromSaved(profile)), [profile])

  const form = useForm<ProfileFormValues, unknown, ProfileFormOutput>({
    resolver: withServerErrors(zodResolver(schema), serverErrors),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: toFormValues(profile),
  })
  const { errors, submitCount } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    if (isPending) return
    setFormError(null)
    try {
      await save(toUpdateRequest(values))
      form.reset(form.getValues())
      toast.success('Profil salvat.')
    } catch (error) {
      const mapped = mapProfileError(error)
      const fields = FIELD_ORDER.filter((f) => f !== 'name' && mapped.fields[f])
      for (const field of fields) {
        const message = mapped.fields[field] ?? ''
        const name = field as keyof ProfileFormValues
        serverErrors.set(field, { value: form.getValues(name), message })
        form.setError(name, { type: 'server', message })
      }
      if (fields[0]) form.setFocus(fields[0] as keyof ProfileFormValues)
      setFormError(mapped.form)
    }
  })

  const summary = submitCount > 0 ? summarizeErrors(errors, ID) : []

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
        {summary.length > 1 ? <ErrorSummary errors={summary} /> : null}
        {formError ? <FormAlert message={formError} /> : null}

        <Section id="profile-goal-heading" title="Obiectiv">
          <GoalField idPrefix={ID} />
        </Section>
        <Section id="profile-body-heading" title="Corp si nutritie">
          <BodyFields idPrefix={ID} />
          <CaloriesField idPrefix={ID} />
        </Section>
        <Section id="profile-schedule-heading" title="Program saptamanal">
          <ScheduleField idPrefix={ID} />
        </Section>
        <Section id="profile-about-heading" title="Despre tine">
          <BioField idPrefix={ID} />
        </Section>

        {/* Phones: stays above the tab bar while scrolling, so Save is always one tap away. */}
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:flex md:justify-end md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <SubmitButton busy={isPending} busyLabel="Se salveaza..." className="md:w-auto">
            Salveaza profilul
          </SubmitButton>
        </div>
      </form>
    </FormProvider>
  )
}
