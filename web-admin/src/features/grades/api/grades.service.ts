import { api } from '@/shared/api/client'
import type {
  StudentGradeRowData,
  UpsertGradePayload,
  BulkGradesPayload,
  ChangeRequest,
  ChangeRequestPayload,
  ContinuousAssessmentItem,
  ContinuousAssessmentScore,
  CreateContinuousItemPayload,
  RecordContinuousScoresPayload,
  ContinuousSummaryResponse,
  GradeSubmissionExtension,
  CreateGradeExtensionPayload,
  GradeExtensionRequest,
  CreateExtensionRequestPayload,
  PreSieMatrixResponse,
  PreSieStudentRow,
  PreSieSubjectScore,
  PreSieConsistencyIssue,
  AssessmentDimension,
} from '../types/grades.types'

interface ApiAverages {
  isConsolidated?: boolean
  scoreSer: number | null
  scoreSaber: number | null
  scoreHacer: number | null
  scoreAuto: number | null
}

interface ApiContinuousItem {
  id: string
  teacherAssignmentId: string
  trimesterId: string
  dimension: AssessmentDimension
  title: string
  description?: string | null
  maxScore: number
  activityDate: string
  createdAt: string
  scores?: Array<{ id: string; enrollmentId: string; score: number; isExempt?: boolean; notes?: string | null }>
}

interface ApiContinuousStudent {
  enrollmentId: string
  studentId: string
  fullName: string
}

/** Algunas rutas devuelven { data } y otras el objeto directo (según el interceptor). */
const unwrap = <T,>(body: unknown): T => {
  const b = body as { data?: unknown } | null | undefined
  return (b?.data !== undefined ? b.data : body) as T
}

const fetchContinuousWorkspace = async (
  teacherAssignmentId: string,
  trimesterId: string,
): Promise<{ items: ApiContinuousItem[]; students: ApiContinuousStudent[] }> => {
  const response = await api.get(
    `/grades/continuous/items/assignment/${teacherAssignmentId}/trimester/${trimesterId}`,
  )
  const body = unwrap<{ items?: ApiContinuousItem[]; students?: ApiContinuousStudent[] } | null>(response.data)
  return { items: body?.items ?? [], students: body?.students ?? [] }
}

const toItem = (i: ApiContinuousItem): ContinuousAssessmentItem => ({
  id: i.id,
  teacherAssignmentId: i.teacherAssignmentId,
  trimesterId: i.trimesterId,
  dimension: i.dimension,
  title: i.title,
  description: i.description,
  maxScore: i.maxScore,
  dueDate: i.activityDate,
  createdAt: i.createdAt,
  _count: { scores: i.scores?.length ?? 0 },
})

// Forma cruda de GET /grades/pre-sie (nombres de campo de la API, con variantes antiguas).
type PreSieStatus = PreSieStudentRow['overallStatus']
interface RawPreSieSubject {
  subjectId?: string
  id?: string
  subjectName?: string
  name?: string
  teacherName?: string
  assignmentId: string
}
type RawPreSieCell = Partial<PreSieSubjectScore>
interface RawPreSieRow {
  enrollmentId: string
  studentId: string
  rude?: string
  rudeCode?: string
  fullName: string
  studentStatus?: string
  status?: PreSieStatus
  overallStatus?: PreSieStatus
  subjectsGrades?: Record<string, RawPreSieCell>
  subjects?: Record<string, RawPreSieCell>
}
interface RawPreSieMatrix {
  classroom?: { id?: string; courseTitle?: string }
  classroomName?: string
  gradeLevel?: string
  section?: string
  trimester?: { id?: string; name?: string }
  trimesterName?: string
  subjects?: RawPreSieSubject[]
  matrix?: RawPreSieRow[]
  students?: RawPreSieRow[]
  issues?: PreSieConsistencyIssue[]
  consistencySummary?: { issues?: PreSieConsistencyIssue[] }
  summary?: { totalStudents?: number }
}

const toScore = (v: RawPreSieCell | undefined): PreSieSubjectScore => ({
  scoreSer: v?.scoreSer ?? null,
  scoreSaber: v?.scoreSaber ?? null,
  scoreHacer: v?.scoreHacer ?? null,
  scoreAuto: v?.scoreAuto ?? null,
  totalScore: v?.totalScore ?? null,
  recoveryScore: v?.recoveryScore ?? null,
  finalScore: v?.finalScore ?? null,
  status: v?.status ?? 'CONFORME',
  notes: v?.notes ?? [],
})

// El API devuelve { classroom, trimester, subjects, summary, issues, matrix };
// la pantalla trabaja con PreSieMatrixResponse, así que se adapta aquí.
function adaptPreSieMatrix(raw: RawPreSieMatrix | null | undefined, classroomId: string, trimesterId: string): PreSieMatrixResponse {
  const subjects = (raw?.subjects ?? []).map((s) => ({
    id: s.subjectId ?? s.id ?? '',
    name: s.subjectName ?? s.name ?? '',
    teacherName: s.teacherName ?? '',
    assignmentId: s.assignmentId,
  }))
  const students: PreSieStudentRow[] = (raw?.matrix ?? raw?.students ?? []).map((m) => ({
    enrollmentId: m.enrollmentId,
    studentId: m.studentId,
    rudeCode: m.rude ?? m.rudeCode ?? undefined,
    fullName: m.fullName,
    studentStatus: m.studentStatus ?? 'INSCRITO',
    overallStatus: m.status ?? m.overallStatus ?? 'CONFORME',
    subjects: Object.fromEntries(
      Object.entries(m.subjectsGrades ?? m.subjects ?? {}).map(([k, v]) => [k, toScore(v)]),
    ),
  }))
  const issues = raw?.issues ?? raw?.consistencySummary?.issues ?? []
  const summary = raw?.summary ?? {}
  const criticalCount = issues.filter((i) => i.severity === 'CRITICO').length
  const warningCount = issues.filter((i) => i.severity === 'ADVERTENCIA').length
  const totalGradesExpected = students.length * subjects.length
  const compliantGrades = students.reduce(
    (acc, st) => acc + Object.values(st.subjects).filter((sc) => sc.status === 'CONFORME').length,
    0,
  )

  return {
    classroomId: raw?.classroom?.id ?? classroomId,
    classroomName: raw?.classroom?.courseTitle ?? raw?.classroomName ?? '',
    gradeLevel: raw?.gradeLevel ?? '',
    section: raw?.section ?? '',
    trimesterId: raw?.trimester?.id ?? trimesterId,
    trimesterName: raw?.trimester?.name ?? raw?.trimesterName ?? '',
    subjects,
    students,
    consistencySummary: {
      overallStatus:
        criticalCount > 0 ? 'CRITICO' : warningCount > 0 ? 'ADVERTENCIA' : 'CONFORME',
      totalStudents: summary.totalStudents ?? students.length,
      totalGradesExpected,
      compliantGrades,
      warningCount,
      criticalCount,
      issues,
    },
  }
}

export const GradesService = {
  getGradesByAssignment: async (
    assignmentId: string,
    trimesterId: string,
  ): Promise<StudentGradeRowData[]> => {
    const response = await api.get(`/grades/assignment/${assignmentId}/trimester/${trimesterId}`)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  upsertGrade: async (payload: UpsertGradePayload): Promise<unknown> => {
    const response = await api.put('/grades', payload)
    return response.data
  },

  updateBulkGrades: async (payload: BulkGradesPayload): Promise<{ message: string }> => {
    const response = await api.patch('/grades/bulk', payload)
    return response.data
  },

  createChangeRequest: async (payload: ChangeRequestPayload): Promise<unknown> => {
    const response = await api.post('/grades/change-requests', payload)
    return response.data
  },

  getPendingRequests: async (): Promise<ChangeRequest[]> => {
    const response = await api.get('/grades/change-requests/pending')
    return response.data.data !== undefined ? response.data.data : response.data
  },

  resolveChangeRequest: async (
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string,
  ): Promise<unknown> => {
    const response = await api.patch(`/grades/change-requests/${requestId}/resolve`, {
      status,
      rejectionReason,
    })
    return response.data
  },

  // === EVALUACIÓN CONTINUA (CUADERNO PEDAGÓGICO) ===
  // La API entrega actividades + notas + estudiantes en una sola respuesta
  // (`GET /grades/continuous/items/assignment/:a/trimester/:t`); aquí se adapta
  // a los tipos que consume la interfaz.
  getContinuousItems: async (
    teacherAssignmentId: string,
    trimesterId: string,
    dimension?: AssessmentDimension,
  ): Promise<ContinuousAssessmentItem[]> => {
    const { items } = await fetchContinuousWorkspace(teacherAssignmentId, trimesterId)
    const mapped = items.map(toItem)
    return dimension ? mapped.filter((i) => i.dimension === dimension) : mapped
  },

  createContinuousItem: async (
    payload: CreateContinuousItemPayload,
  ): Promise<ContinuousAssessmentItem> => {
    const { dueDate, ...rest } = payload
    const activityDate = (dueDate ?? new Date().toISOString()).slice(0, 10)
    const response = await api.post('/grades/continuous/items', { ...rest, activityDate })
    return unwrap(response.data)
  },

  deleteContinuousItem: async (itemId: string): Promise<void> => {
    await api.delete(`/grades/continuous/items/${itemId}`)
  },

  /** Una fila por estudiante inscrito (con o sin nota registrada) para la actividad. */
  getItemScores: async (item: ContinuousAssessmentItem): Promise<ContinuousAssessmentScore[]> => {
    const { items, students } = await fetchContinuousWorkspace(
      item.teacherAssignmentId,
      item.trimesterId,
    )
    const raw = items.find((i) => i.id === item.id)
    return students.map((st) => {
      const saved = raw?.scores?.find((sc) => sc.enrollmentId === st.enrollmentId)
      return {
        id: saved?.id ?? `${item.id}:${st.enrollmentId}`,
        continuousItemId: item.id,
        enrollmentId: st.enrollmentId,
        score: saved ? saved.score : null,
        isExempt: saved?.isExempt ?? false,
        feedback: saved?.notes ?? null,
        enrollment: {
          id: st.enrollmentId,
          // La API entrega el nombre ya compuesto (paterno materno nombres).
          student: { id: st.studentId, names: '', lastNamePaterno: st.fullName, lastNameMaterno: '' },
        },
      }
    })
  },

  /**
   * Guarda las notas. Las filas sin nota ni exención no se envían; los exentos
   * se registran con `isExempt` y no entran en el promedio.
   */
  recordItemScores: async (
    itemId: string,
    payload: RecordContinuousScoresPayload,
  ): Promise<void> => {
    const scores = payload.scores
      .filter((s) => s.isExempt || (s.score !== null && s.score !== undefined))
      .map((s) =>
        s.isExempt
          ? { enrollmentId: s.enrollmentId, isExempt: true, notes: s.feedback }
          : { enrollmentId: s.enrollmentId, score: s.score as number, isExempt: false, notes: s.feedback },
      )
    if (scores.length === 0) return
    await api.put(`/grades/continuous/items/${itemId}/scores`, { scores })
  },

  syncContinuousToTrimester: async (
    teacherAssignmentId: string,
    trimesterId: string,
  ): Promise<{ message: string; updatedCount: number }> => {
    const response = await api.post('/grades/continuous/sync', {
      teacherAssignmentId,
      trimesterId,
    })
    const data = unwrap<{ message?: string; count?: number; updatedCount?: number } | null>(response.data)
    return {
      message: data?.message ?? 'Planilla consolidada',
      updatedCount: data?.count ?? data?.updatedCount ?? 0,
    }
  },

  getContinuousSummary: async (
    teacherAssignmentId: string,
    trimesterId: string,
  ): Promise<ContinuousSummaryResponse> => {
    const [{ items, students }, averagesRes] = await Promise.all([
      fetchContinuousWorkspace(teacherAssignmentId, trimesterId),
      api.get(`/grades/continuous/summary/assignment/${teacherAssignmentId}/trimester/${trimesterId}`),
    ])
    const averages = unwrap<Record<string, ApiAverages>>(averagesRes.data) ?? {}
    const count = (d: AssessmentDimension) => items.filter((i) => i.dimension === d).length
    return {
      teacherAssignmentId,
      trimesterId,
      itemsCount: {
        SER: count('SER'),
        SABER: count('SABER'),
        HACER: count('HACER'),
        AUTOEVALUACION: count('AUTOEVALUACION'),
      },
      studentSummaries: students.map((st) => {
        const a = averages[st.enrollmentId]
        const ser = a?.scoreSer ?? 0
        const saber = a?.scoreSaber ?? 0
        const hacer = a?.scoreHacer ?? 0
        const auto = a?.scoreAuto ?? 0
        return {
          enrollmentId: st.enrollmentId,
          studentName: st.fullName,
          serAvg: ser,
          saberAvg: saber,
          hacerAvg: hacer,
          autoAvg: auto,
          totalCalculated: ser + saber + hacer + auto,
          isConsolidated: a?.isConsolidated ?? false,
        }
      }),
    }
  },

  // === PRÓRROGAS INDIVIDUALES (EXTENSIONS) ===
  getExtensions: async (params?: {
    teacherId?: string
    trimesterId?: string
    status?: string
  }): Promise<GradeSubmissionExtension[]> => {
    const response = await api.get('/grades/extensions', { params })
    return response.data.data !== undefined ? response.data.data : response.data
  },

  createExtension: async (
    payload: CreateGradeExtensionPayload,
  ): Promise<GradeSubmissionExtension> => {
    const response = await api.post('/grades/extensions', payload)
    return response.data.data !== undefined ? response.data.data : response.data
  },

  // ── Solicitudes de prórroga (docente → Dirección) ──
  createExtensionRequest: async (
    payload: CreateExtensionRequestPayload,
  ): Promise<GradeExtensionRequest> => {
    const response = await api.post('/grades/extension-requests', payload)
    return response.data
  },

  getMyExtensionRequests: async (): Promise<GradeExtensionRequest[]> => {
    const response = await api.get('/grades/extension-requests/mine')
    const body = response.data
    return Array.isArray(body) ? body : (body?.data ?? [])
  },

  cancelExtensionRequest: async (id: string): Promise<void> => {
    await api.patch(`/grades/extension-requests/${id}/cancel`)
  },

  getExtensionRequests: async (status?: string): Promise<GradeExtensionRequest[]> => {
    const response = await api.get('/grades/extension-requests', {
      params: status ? { status } : undefined,
    })
    const body = response.data
    return Array.isArray(body) ? body : (body?.data ?? [])
  },

  approveExtensionRequest: async (
    id: string,
    payload: { expiresAt: string; note?: string },
  ): Promise<void> => {
    await api.patch(`/grades/extension-requests/${id}/approve`, payload)
  },

  rejectExtensionRequest: async (id: string, note: string): Promise<void> => {
    await api.patch(`/grades/extension-requests/${id}/reject`, { note })
  },

  revokeExtension: async (id: string): Promise<void> => {
    await api.patch(`/grades/extensions/${id}/revoke`)
  },

  checkActiveExtension: async (params: {
    teacherId?: string
    teacherAssignmentId?: string
    trimesterId: string
  }): Promise<{ hasActiveExtension: boolean; extension?: GradeSubmissionExtension }> => {
    // La API expone las prórrogas vigentes del docente en sesión (`my-active`).
    const response = await api.get('/grades/extensions/my-active')
    const body = response.data.data !== undefined ? response.data.data : response.data
    const list: GradeSubmissionExtension[] = Array.isArray(body) ? body : []
    const extension = list.find(
      (e) =>
        e.trimesterId === params.trimesterId &&
        (!e.teacherAssignmentId ||
          !params.teacherAssignmentId ||
          e.teacherAssignmentId === params.teacherAssignmentId),
    )
    return { hasActiveExtension: !!extension, extension }
  },

  // === MATRIZ ESPEJO PRE-SIE ===
  getPreSieMatrix: async (
    classroomId: string,
    trimesterId: string,
  ): Promise<PreSieMatrixResponse> => {
    const response = await api.get(`/grades/pre-sie/classroom/${classroomId}/trimester/${trimesterId}`)
    const raw = response.data?.data !== undefined ? response.data.data : response.data
    return adaptPreSieMatrix(raw, classroomId, trimesterId)
  },
}

