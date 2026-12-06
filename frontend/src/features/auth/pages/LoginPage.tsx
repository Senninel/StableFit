import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'

import { FormAlert } from '@/shared/components/FormAlert'
import { PasswordInput } from '@/shared/components/PasswordInput'
import { SubmitButton } from '@/shared/components/SubmitButton'
import { safeRedirect } from '@/shared/lib/redirect'
import { type ServerFieldErrors, withServerErrors } from '@/shared/lib/server-field-errors'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { AuthLayout } from '../components/AuthLayout'
import { AuthLink } from '../components/AuthLink'
import { useLogin } from '../hooks/useAuthMutations'
import { type LoginValues, loginSchema } from '../schema'
import { mapAuthError } from '../server-errors'

export default function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const login = useLogin()
  const [formError, setFormError] = useState<string | null>(null)
  const [serverErrors] = useState<ServerFieldErrors>(() => new Map())

  const form = useForm<LoginValues>({
    resolver: withServerErrors(zodResolver(loginSchema), serverErrors),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: { email: '', password: '' },
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    if (login.isPending) return
    setFormError(null)
    try {
      await login.mutateAsync({ data: values })
      void navigate(safeRedirect(searchParams.get('redirect')), { replace: true })
    } catch (error) {
      const mapped = mapAuthError(error, 'login')
      const fields = (['email', 'password'] as const).filter((f) => mapped.fields[f])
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
      title="Intra in cont"
      description="Continua antrenamentele si jurnalul de nutritie."
      footer={
        <>
          Nu ai cont? <AuthLink to="/register">Creeaza un cont</AuthLink>
        </>
      }
    >
      <form noValidate onSubmit={(e) => void onSubmit(e)}>
        <FieldGroup className="gap-5">
          {formError ? <FormAlert message={formError} /> : null}

          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="login-email">Email</FieldLabel>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              {...form.register('email')}
            />
            <FieldError id="login-email-error" errors={[errors.email]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="login-password">Parola</FieldLabel>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              {...form.register('password')}
            />
            <FieldError id="login-password-error" errors={[errors.password]} />
          </Field>

          <SubmitButton busy={login.isPending} busyLabel="Se verifica...">
            Intra in cont
          </SubmitButton>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
