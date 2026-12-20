import { createLazyFileRoute } from '@tanstack/react-router'
import { MyClassroomPage } from '@/features/course-advisor'

export const Route = createLazyFileRoute('/_authenticated/my-classroom')({
  component: MyClassroomPage,
})
