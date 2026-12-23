import { FilterChips, ListEmptyState } from '@/shared/ui'
import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { useEffect, useState } from "react";
import { useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";

// Hooks SRP co-localizados
import { useStudentsData } from "../hooks/use-students-data";
import { useStudentMutations } from "../hooks/use-student-mutations";
import { useStudentDrawers } from "../hooks/use-student-drawers";

// Componentes presentacionales
import { StudentsHeader } from "./StudentsHeader";
import StudentsFilters from "./StudentsFilters";
import StudentsTable from "./StudentsTable";
import { StudentsBatchBar } from "./students-batch-bar";
import { useBatchSelection } from "@/shared/hooks";
import StudentsGrid from "./StudentsGrid";
import StudentsPagination from "./StudentsPagination";

// Cajones (Drawers) consolidantes
import StudentKardexDrawer from "./StudentKardexDrawer";
import WithdrawStudentDrawer from "./WithdrawStudentDrawer";
import StudentActionDrawer from "./StudentActionDrawer";
import StudentCarnetDrawer from "./StudentCarnetDrawer";
import GuardianLinksDrawer from "./GuardianLinksDrawer";
import AnnualReportDrawer from "./AnnualReportDrawer";
import { HistoryDrawer, type HistoryTarget } from "@/features/audit";
import { ObservationsDrawer, canSeeObservations, type ObservationTarget } from "@/features/student-observations";
import { WhatsappDialog, canWriteWhatsapp, type WhatsappTarget } from "@/features/whatsapp-messages";
import type { StudentRow } from '../types/student-row'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import { GENDER_OPTIONS, levelLabel, optionLabel, SHIFT_OPTIONS, STATUS_OPTIONS } from '../lib/student-filter-options'
import { studentsPagePermissions } from '../lib/students-permissions'
import { exportPdf } from '@/shared/lib/downloads'

export default function StudentsPage() {
  // 1. Permisos ABAC síncronos desde TanStack Router Context
  const { can } = useRouteContext({ from: "/_authenticated" });
  // El docente consulta a sus estudiantes; no emite credenciales, no gestiona
  // fólder/notificaciones ni da de baja (eso es de Secretaría y Dirección).
  const { canCreateStudent: canCreate, capabilities } = studentsPagePermissions(can);
  // En una gestión cerrada no se inscribe a nadie: solo consulta.
  const { isClosed } = useWorkingYear();
  const canCreateStudent = canCreate && !isClosed;

  // 2. Inyección de Estado y Consultas (TanStack Query)
  const {
    list,
    currentYear,
    allowedLevels,
    availableClassrooms,
    classrooms,
    enrollments,
    meta,
    isPending,
    isFetching,
    refetch,
  } = useStudentsData();
  const { values: filters, page, setPage } = list;

  // Acciones en lote: la selección vive aquí para no perderse al cambiar de página o de vista.
  const selection = useBatchSelection<StudentRow>(enrollments);
  const hasBatchActions = capabilities.manage || capabilities.identity || capabilities.bulletin;

  // Estados visuales locales
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [guardiansTarget, setGuardiansTarget] = useState<StudentRow | null>(null);
  const [historyTarget, setHistoryTarget] = useState<HistoryTarget | null>(null);
  const openHistory = (row: StudentRow) => {
    const id = row.studentId ?? row.student?.id;
    if (id) setHistoryTarget({ type: "student", id, name: row.studentName });
  };
  const [observed, setObserved] = useState<ObservationTarget | null>(null);
  const openObservations = canSeeObservations(can)
    ? (row: StudentRow) => setObserved({ enrollmentId: row.id, fullName: row.studentName })
    : undefined;
  const [whatsapp, setWhatsapp] = useState<WhatsappTarget | null>(null);
  const openWhatsapp = canWriteWhatsapp(can)
    ? (row: StudentRow) => {
        const studentId = row.studentId ?? row.student?.id;
        if (studentId) setWhatsapp({ studentId, studentName: row.studentName });
      }
    : undefined;
  const [annualTarget, setAnnualTarget] = useState<StudentRow | null>(null);
  const canManageGuardianLinks = can("manage:all", "GuardianLink") || can("manage:all", "all");
  const canReadAnnualReport =
    can("read:all", "AnnualClosure") || can("manage:all", "AnnualClosure") || can("manage:all", "all");

  // 3. Orquestador de drawers
  const {
    isKardexOpen,
    selectedEnrollmentId,
    openKardex,
    closeKardex,
    isWithdrawDrawerOpen,
    withdrawData,
    openWithdraw,
    closeWithdraw,
    actionDrawerData,
    openActionDrawer,
    closeActionDrawer,
    carnetData,
    openCarnet,
    closeCarnet,
  } = useStudentDrawers();

  // 3b. Enlaces del buscador Ctrl+K que abren un cajón (?enrollment&open). La búsqueda y los
  //     filtros se quedan en la URL; lo que abre el cajón se quita una vez aplicado, para que
  //     recargar no lo vuelva a abrir.
  const deepLink = useSearch({ from: "/_authenticated/students/" });
  const navigate = useNavigate();
  const deepKey = deepLink.enrollment ? `${deepLink.enrollment}|${deepLink.open ?? ""}` : "";
  const [appliedKey, setAppliedKey] = useState("");
  const [pendingOpen, setPendingOpen] = useState<{ id: string; open: "kardex" | "carnet" | "annual" } | null>(null);
  if (deepKey !== appliedKey) {
    setAppliedKey(deepKey);
    if (deepLink.enrollment) setPendingOpen({ id: deepLink.enrollment, open: deepLink.open ?? "kardex" });
  }
  useEffect(() => {
    if (!deepKey) return;
    void navigate({
      to: "/students",
      search: (prev) => ({ ...prev, enrollment: undefined, open: undefined }),
      replace: true,
    });
  }, [deepKey, navigate]);

  // Abrir el cajón pedido cuando el estudiante ya está en la lista filtrada.
  if (pendingOpen && !isFetching && !isPending) {
    const row = enrollments.find((e: { id: string }) => e.id === pendingOpen.id);
    setPendingOpen(null);
    if (!row) toast.error("No se encontró al estudiante en la gestión activa.");
    else if (pendingOpen.open === "carnet") openCarnet(row);
    else if (pendingOpen.open === "annual") setAnnualTarget(row);
    else openKardex(row.id);
  }

  // 4. Inyección de Mutaciones (Server State Actions)
  const { notifyMutation, markPhysicalMutation } = useStudentMutations({
    onSuccessAction: closeActionDrawer,
    refetchTable: refetch,
  });

  // El folder físico se marca o desmarca al instante (con «Deshacer»); notificar a los
  // padres sí pide confirmación porque avisa al tutor (DECISIONES_UX §2.2).
  const handleActionRequest = (id: string, name: string, type: "MARK_PHYSICAL" | "NOTIFY") => {
    if (type !== "MARK_PHYSICAL") return openActionDrawer(id, name, type);
    const row = enrollments.find((e: StudentRow) => e.id === id);
    markPhysicalMutation.mutate({ enrollmentId: id, studentName: name, received: !row?.hasPhysicalFolder });
  };

  // 5. LÓGICA DE DESCARGA DE BOLETÍN INDIVIDUAL (Optimizada con Carga Diferida)
  const handleDownloadBulletin = async (enrollmentId: string, studentName: string) => {
    await exportPdf({
      title: `Boletín de notas · ${studentName}`,
      errorMessage: "Ocurrió un error al compilar el PDF de calificaciones.",
      run: async () => {
        const { ReportsService } = await import("@/features/reports/api/reports.service");
        const bulletinData = await ReportsService.getIndividualBulletinData(enrollmentId);

        // La librería de PDF y la plantilla se cargan solo al usarlas.
        const { pdf } = await import("@react-pdf/renderer");
        const { BolivianLibreta } = await import("@/features/reports/components/BolivianLibreta");
        const blob = await pdf(<BolivianLibreta data={bulletinData} />).toBlob();
        return { blob, fileName: `Boletin_Notas_${studentName.replace(/[^a-zA-Z0-9]/g, "_")}.pdf` };
      },
    });
  };

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» en el primer uso.
  const classroomName = (id: string) => {
    const c = classrooms.find((x) => x.id === id);
    return c ? classroomLabel(c) : "No está en esta gestión";
  };

  const emptyState = (
    <ListEmptyState
      entity="estudiantes"
      filtered={list.isFiltered}
      onClearFilters={list.clear}
      noDataDescription="Inscribe al primero o importa la lista desde el Excel del SIE."
      createAction={canCreateStudent ? { label: 'Importar desde Excel', to: '/students/import' } : undefined}
    />
  );

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)]">
      <StudentsHeader

        currentYearName={currentYear?.year?.toString()}
        canCreateStudent={canCreateStudent}
        isLoaded={true}
        isFetching={isFetching}
        isPending={isPending}
      />

      <StudentsFilters
        searchTerm={list.text}
        onSearchChange={list.setText}
        values={filters}
        onChange={list.set}
        allowedLevels={allowedLevels}
        availableClassrooms={availableClassrooms}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      <FilterChips
        total={meta.total}
        entity={["estudiante", "estudiantes"]}
        isFetching={isFetching}
        onClearAll={list.clear}
        chips={[
          list.q && { key: "q", label: "Búsqueda", value: list.q, onRemove: list.clearText },
          filters.level && {
            key: "level",
            label: "Nivel",
            value: levelLabel(filters.level),
            onRemove: () => list.set({ level: "" }),
          },
          filters.classroom && {
            key: "classroom",
            label: "Curso",
            value: classroomName(filters.classroom),
            onRemove: () => list.set({ classroom: "" }),
          },
          filters.shift && {
            key: "shift",
            label: "Turno",
            value: optionLabel(SHIFT_OPTIONS, filters.shift),
            onRemove: () => list.set({ shift: "" }),
          },
          filters.status !== "TODOS" && {
            key: "status",
            label: "Estado",
            value: optionLabel(STATUS_OPTIONS, filters.status),
            onRemove: () => list.set({ status: "" }),
          },
          filters.gender && {
            key: "gender",
            label: "Género",
            value: optionLabel(GENDER_OPTIONS, filters.gender),
            onRemove: () => list.set({ gender: "" }),
          },
          filters.folder && {
            key: "folder",
            label: "Folder físico",
            value: filters.folder === "delivered" ? "Entregado" : "Pendiente",
            onRemove: () => list.set({ folder: "" }),
          },
        ]}
      />

      {/* RENDERIZADO CONDICIONAL DE VISTAS */}
      {viewMode === "table" ? (
        <StudentsTable sort={list.sort} emptyState={emptyState}
          selection={hasBatchActions ? selection : undefined}
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          onOpenKardex={openKardex}
          onOpenWithdraw={openWithdraw}
          onActionRequest={handleActionRequest}
          onOpenCarnet={openCarnet}
          onOpenGuardians={canManageGuardianLinks ? setGuardiansTarget : undefined}
          onOpenAnnualReport={canReadAnnualReport ? setAnnualTarget : undefined}
          onOpenHistory={can("read:all", "Audit") ? openHistory : undefined}
          onOpenObservations={openObservations}
          onOpenWhatsapp={openWhatsapp}
          onDownloadBulletin={handleDownloadBulletin}
          capabilities={capabilities}
        />
      ) : (
        <StudentsGrid emptyState={emptyState}
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          onOpenKardex={openKardex}
          onOpenWithdraw={openWithdraw}
          onActionRequest={handleActionRequest}
          onOpenCarnet={openCarnet}
          onOpenGuardians={canManageGuardianLinks ? setGuardiansTarget : undefined}
          onOpenAnnualReport={canReadAnnualReport ? setAnnualTarget : undefined}
          onOpenHistory={can("read:all", "Audit") ? openHistory : undefined}
          onOpenObservations={openObservations}
          onOpenWhatsapp={openWhatsapp}
          onDownloadBulletin={handleDownloadBulletin}
          capabilities={capabilities}
        />
      )}

      <StudentsPagination
        page={page}
        totalPages={meta.totalPages}
        totalItems={meta.total}
        onPageChange={setPage}
      />

      {hasBatchActions && viewMode === "table" && (
        <StudentsBatchBar selection={selection} capabilities={capabilities} year={currentYear?.year} />
      )}

      {/* PORTALES DE DIÁLOGOS Y CAJONES (DRAWERS) */}
      <StudentKardexDrawer
        isOpen={isKardexOpen}
        onClose={closeKardex}
        enrollmentId={selectedEnrollmentId}
      />

      <WithdrawStudentDrawer
        isOpen={isWithdrawDrawerOpen}
        onClose={closeWithdraw}
        enrollment={withdrawData}
      />

      <StudentActionDrawer
        isOpen={actionDrawerData !== null}
        onClose={closeActionDrawer}
        studentName={actionDrawerData?.name || ""}
        actionType={actionDrawerData?.type || null}
        isPending={notifyMutation.isPending}
        onConfirm={() => {
          if (actionDrawerData?.id) {
            notifyMutation.mutate(actionDrawerData.id);
          }
        }}
      />

      <StudentCarnetDrawer
        academicYear={currentYear ? { id: currentYear.id, year: currentYear.year, status: 'ACTIVE' } : undefined}
        isOpen={!!carnetData}
        onClose={closeCarnet}
        enrollment={carnetData}
      />

      <AnnualReportDrawer
        isOpen={!!annualTarget}
        onClose={() => setAnnualTarget(null)}
        enrollment={annualTarget}
      />
      <GuardianLinksDrawer
        isOpen={!!guardiansTarget}
        onClose={() => setGuardiansTarget(null)}
        enrollment={guardiansTarget}
      />
      <HistoryDrawer target={historyTarget} onClose={() => setHistoryTarget(null)} />
      <WhatsappDialog target={whatsapp} onClose={() => setWhatsapp(null)} />
      <ObservationsDrawer target={observed} onClose={() => setObserved(null)} />

    </div>
  );
}
