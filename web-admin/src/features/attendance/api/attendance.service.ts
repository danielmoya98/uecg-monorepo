import { api } from '@/shared/api/client'
import type {
  ScanPayload,
  MonitorQuery,
  ManualAttendancePayload,
  DailyBlock,
  AttendanceSettings,
  AttendanceRecord,
  MonitorResponse,
  PendingJustification,
  StudentJustification,
  TodaySummary,
} from '../types/attendance.types'

export const AttendanceService = {
  scanQR: async (payload: ScanPayload) => {
    const response = await api.post('/attendance/scan', payload)
    return response.data
  },

  getClassPeriods: async () => {
    const response = await api.get('/class-periods')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getClassrooms: async () => {
    const response = await api.get('/classrooms', { params: { scope: 'all' } })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getMonitor: async (query: MonitorQuery): Promise<MonitorResponse> => {
    const response = await api.get('/attendance/monitor', { params: query })
    const body = response.data
    // El interceptor del API puede entregar solo el arreglo de estudiantes
    // (perdiendo `summary`), así que se reconstruye aquí.
    const students: MonitorResponse['data'] = Array.isArray(body)
      ? body
      : Array.isArray(body?.data)
        ? body.data
        : []
    if (body && !Array.isArray(body) && body.summary) {
      return { data: students, summary: body.summary }
    }
    return {
      data: students,
      summary: {
        total: students.length,
        present: students.filter((s) => s.status === 'PRESENT').length,
        late: students.filter((s) => s.status === 'LATE').length,
        absent: students.filter((s) => s.status === 'ABSENT').length,
        pending: students.filter((s) => !s.status || s.status === 'PENDING').length,
      },
    }
  },

  markManual: async (payload: ManualAttendancePayload) => {
    const response = await api.post('/attendance/manual', payload)
    return response.data
  },

  getSettings: async (): Promise<AttendanceSettings> => {
    const response = await api.get('/institutions/attendance-settings')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getStudentDebts: async (enrollmentId: string): Promise<AttendanceRecord[]> => {
    const response = await api.get(`/attendance/history/${enrollmentId}`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getTodaySummary: async (): Promise<TodaySummary> => {
    const response = await api.get('/attendance/today-summary')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getPendingJustifications: async (): Promise<PendingJustification[]> => {
    const response = await api.get('/attendance/justifications/pending')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getStudentJustifications: async (enrollmentId: string): Promise<StudentJustification[]> => {
    const response = await api.get(`/attendance/justifications/${enrollmentId}`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getJustificationDocument: async (id: string): Promise<Blob> => {
    const response = await api.get(`/attendance/justifications/${id}/document`, { responseType: 'blob' })
    return response.data
  },

  removeJustificationDocument: async (id: string) => {
    await api.delete(`/attendance/justifications/${id}/document`)
  },

  reviewJustification: async (id: string, approve: boolean) => {
    const response = await api.patch(`/attendance/justifications/${id}/review`, {
      approve,
    })
    return response.data
  },

  justify: async (
    recordId: string,
    justification: string,
  ): Promise<{ outOfTime?: boolean }> => {
    const response = await api.patch(`/attendance/justify/${recordId}`, {
      justification,
    })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  /** Falta más antigua aún dentro del plazo de 5 días hábiles (art. 26.III). */
  getJustificationWindow: async (): Promise<{
    today: string
    earliestDate: string
    workingDays: number
  }> => {
    const response = await api.get('/attendance/justifications/window')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getDailySchedule: async (date: string): Promise<DailyBlock[]> => {
    const response = await api.get(`/attendance/schedule?date=${date}&scope=all`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  getClassroomAttendance: async (
    classroomId: string,
    classPeriodId: string,
    date: string,
  ) => {
    const response = await api.get(
      `/attendance/classroom?classroomId=${classroomId}&classPeriodId=${classPeriodId}&date=${date}`,
    )
    return response.data.data !== undefined ? response.data.data : response.data
  },

  saveBulk: async (payload: unknown) => {
    const response = await api.post('/attendance/bulk', payload)
    return response.data
  },
}
