import { createLazyFileRoute } from '@tanstack/react-router'
import { GradeComparisonPage } from '@/features/grade-comparison'

export const Route = createLazyFileRoute('/_authenticated/grade-comparison')({
  component: GradeComparisonPage,
})
