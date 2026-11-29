import { createLazyFileRoute } from '@tanstack/react-router'
import { SessionsPage } from '@/features/sessions'

export const Route = createLazyFileRoute('/_authenticated/sessions')({
  component: SessionsPage,
})
