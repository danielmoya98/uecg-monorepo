import { createLazyFileRoute } from '@tanstack/react-router'
import { SurveysPage } from '@/features/surveys'

export const Route = createLazyFileRoute('/_authenticated/surveys')({
  component: SurveysPage,
})
