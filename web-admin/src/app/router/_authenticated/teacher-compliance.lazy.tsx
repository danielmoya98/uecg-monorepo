import { createLazyFileRoute } from '@tanstack/react-router'
import { TeacherCompliancePage } from '@/features/teacher-compliance'

export const Route = createLazyFileRoute('/_authenticated/teacher-compliance')({
  component: TeacherCompliancePage,
})
