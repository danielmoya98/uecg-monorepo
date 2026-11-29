import { useDocumentTitle } from '@/shared/hooks/use-document-title'

import { AuthLayout } from '../layouts/auth-layout'

import { LoginForm } from '../components/login-form'

export function LoginPage() {
  useDocumentTitle('Iniciar sesión')
  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  )
}
