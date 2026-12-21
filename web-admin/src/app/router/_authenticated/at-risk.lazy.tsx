import { createLazyFileRoute } from '@tanstack/react-router'
import { TeacherRiskPage } from '@/features/early-alerts'

export const Route = createLazyFileRoute('/_authenticated/at-risk')({
  component: TeacherRiskPage,
})
