import { createLazyFileRoute } from '@tanstack/react-router'
import { ParentMeetingsPage } from '@/features/parent-meetings'

export const Route = createLazyFileRoute('/_authenticated/parent-meetings')({
  component: ParentMeetingsPage,
})
