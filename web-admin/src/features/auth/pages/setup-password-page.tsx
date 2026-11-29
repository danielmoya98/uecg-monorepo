import { useDocumentTitle } from '@/shared/hooks/use-document-title'

import { SetupLayout } from '../layouts/setup-layout'

import { SetupPasswordForm } from '../components/setup-password-form'

export function SetupPasswordPage() {
  useDocumentTitle('Configuración de seguridad')
  return (
    <SetupLayout>
      <SetupPasswordForm />
    </SetupLayout>
  )
}
