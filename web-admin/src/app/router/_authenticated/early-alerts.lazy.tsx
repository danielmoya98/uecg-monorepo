import { createLazyFileRoute } from '@tanstack/react-router'
import { EarlyAlertsPage } from '@/features/early-alerts'

export const Route = createLazyFileRoute('/_authenticated/early-alerts')({
  component: EarlyAlertsPage,
})
