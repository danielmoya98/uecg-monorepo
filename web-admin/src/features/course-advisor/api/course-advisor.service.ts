import { api } from '@/shared/api/client'
import type { CourseOverview, CourseStudentDetail } from '../types/course-advisor.types'

export const CourseAdvisorService = {
  students: async (classroomId: string) => (await api.get(`/my-classroom/${classroomId}`)).data as CourseOverview,
  student: async (enrollmentId: string) => (await api.get(`/my-classroom/students/${enrollmentId}`)).data as CourseStudentDetail,
  addNote: async (enrollmentId: string, note: string) =>
    (await api.post(`/my-classroom/students/${enrollmentId}/notes`, { note })).data as { id: string },
}
