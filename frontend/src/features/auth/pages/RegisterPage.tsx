import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { FormAlert } from '@/shared/components/FormAlert'
import { PasswordInput } from '@/shared/components/PasswordInput'
import { SubmitButton } from '@/shared/components/SubmitButton'
import { type ServerFieldErrors, withServerErrors } from '@/shared/lib/server-field-errors'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { AuthLayout } from '../components/AuthLayout'
import { AuthLink } from '../components/AuthLink'
import { useRegister } from '../hooks/useAuthMutations'
import { type RegisterValues, registerSchema } from '../schema'
import { mapAuthError } from '../server-errors'

export default function RegisterPage() {
  const navigate = useNavigate()
  const register = useRegister()
  const [formError, setFormError] = useState<string | null>(null)
  const [serverErrors] = useState<ServerFieldErrors>(() => new Map())

  const form = useForm<RegisterValues>({
    resolver: withServerErrors(zodResolver(registerSchema), serverErrors),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: { username: '', email: '', password: '', confirmPassword: '' },
  })
  const { errors } = form.formState

  // Once the confirmation was left, changing the password re-checks that the two still match.
  useEffect(
    () =>
      form.subscribe({
        name: 'password',
        formState: { values: true },
        callback: () => {
          if (form.getFieldState('confirmPassword').isTouched) void form.trigger('confirmPassword')
        },
      }),
    [form],
  )

  const onSubmit = form.handleSubmit(async (values) => {
    if (register.isPending) return
    setFormError(null)
    try {
      const { username, email, password } = values
      await register.mutateAsync({ data: { username, email, password } })
      toast.success('Cont creat. Bine ai venit!')
      void navigate('/', { replace: true })
    } catch (error) {
      const mapped = mapAuthError(error, 'register')
      const fields = (['username', 'email', 'password'] as const).filter((f) => mapped.fields[f])
      for (const field of fields) {
        const message = mapped.fields[field] ?? ''
        serverErrors.set(field, { value: form.getValues(field), message })
        form.setError(field, { type: 'server', message })
      }
      if (fields[0]) form.setFocus(fields[0])
      setFormError(mapped.form ?? null)
    }
  })

  return (
    <AuthLayout
      title="Creeaza un cont"
      description="Dureaza un minut. Restul datelor le completezi mai tarziu, in profil."
      footer={
        <>
          Ai deja cont? <AuthLink to="/login">Intra in cont</AuthLink>
        </>
      }
    >
      <form noValidate onSubmit={(e) => void onSubmit(e)}>
        <FieldGroup className="gap-5">
          {formError ? <FormAlert message={formError} /> : null}

          <Field data-invalid={!!errors.username}>
            <FieldLabel htmlFor="register-username">Nume de utilizator</FieldLabel>
            <Input
              id="register-username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={!!errors.username}
              aria-describedby={
                errors.username ? 'register-username-error' : 'register-username-hint'
              }
              {...form.register('username')}
            />
            {errors.username ? (
              <FieldError id="register-username-error" errors={[errors.username]} />
            ) : (
              <FieldDescription id="register-username-hint">
                Intre 3 si 50 de caractere: litere, cifre si . _ - @ +
              </FieldDescription>
            )}
          </Field>

          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="register-email">Email</FieldLabel>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'register-email-error' : undefined}
              {...form.register('email')}
            />
            <FieldError id="register-email-error" errors={[errors.email]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="register-password">Parola</FieldLabel>
            <PasswordInput
              id="register-password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              aria-describedby={
                errors.password ? 'register-password-error' : 'register-password-hint'
              }
              {...form.register('password')}
            />
            {errors.password ? (
              <FieldError id="register-password-error" errors={[errors.password]} />
            ) : (
              <FieldDescription id="register-password-hint">
                Minim 8 caractere, cu cel putin o cifra si o litera mica.
              </FieldDescription>
            )}
          </Field>

          <Field data-invalid={!!errors.confirmPassword}>
            <FieldLabel htmlFor="register-confirm-password">Confirma parola</FieldLabel>
            <PasswordInput
              id="register-confirm-password"
              autoComplete="new-password"
              toggleLabels={{
                show: 'Arata confirmarea parolei',
                hide: 'Ascunde confirmarea parolei',
              }}
              aria-invalid={!!errors.confirmPassword}
              aria-describedby={
                errors.confirmPassword ? 'register-confirm-password-error' : undefined
              }
              {...form.register('confirmPassword')}
            />
            <FieldError id="register-confirm-password-error" errors={[errors.confirmPassword]} />
          </Field>

          <SubmitButton busy={register.isPending} busyLabel="Se creeaza contul...">
            Creeaza contul
          </SubmitButton>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
