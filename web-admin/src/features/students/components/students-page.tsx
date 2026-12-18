import { ListEmptyState } from '@/shared/ui'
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
import StudentsGrid from "./StudentsGrid";
import StudentsPagination from "./StudentsPagination";

// Cajones (Drawers) consolidantes
import StudentKardexDrawer from "./StudentKardexDrawer";
import WithdrawStudentDrawer from "./WithdrawStudentDrawer";
import StudentActionDrawer from "./StudentActionDrawer";
import StudentCarnetDrawer from "./StudentCarnetDrawer";
import GuardianLinksDrawer from "./GuardianLinksDrawer";
import AnnualReportDrawer from "./AnnualReportDrawer";
import { logger } from '@/shared/utils/logger'
import type { StudentRow } from '../types/student-row'
import { studentsPagePermissions } from '../lib/students-permissions'
import { previewPdf } from '@/shared/lib/pdf-preview'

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
    searchTerm,
    setSearchTerm,
    debouncedSearch,
    page,
    setPage,
    statusFilter,
    setStatusFilter,
    levelFilter,
    setLevelFilter,
    classroomFilter,
    setClassroomFilter,
    currentYear,
    allowedLevels,
    availableClassrooms,
    enrollments,
    meta,
    isPending,
    isFetching,
    refetch,
  } = useStudentsData();

  // Estados visuales locales
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [guardiansTarget, setGuardiansTarget] = useState<StudentRow | null>(null);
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

  // 3b. Enlaces profundos desde el buscador Ctrl+K (?q, ?classroom, ?enrollment&open).
  //     Se aplican una vez por URL (ajuste de estado durante el render, sin efecto) y luego
  //     se limpian de la barra de direcciones para que recargar no vuelva a abrir el cajón.
  const deepLink = useSearch({ from: "/_authenticated/students/" });
  const navigate = useNavigate();
  const deepKey = deepLink.q || deepLink.classroom || deepLink.enrollment ? JSON.stringify(deepLink) : "";
  const [appliedKey, setAppliedKey] = useState("");
  const [pendingOpen, setPendingOpen] = useState<{ id: string; open: "kardex" | "carnet" | "annual"; q: string } | null>(null);
  if (deepKey && deepKey !== appliedKey) {
    setAppliedKey(deepKey);
    if (deepLink.classroom) {
      setLevelFilter("");
      setClassroomFilter(deepLink.classroom);
      setSearchTerm(deepLink.q ?? "");
    } else if (deepLink.q !== undefined) {
      setClassroomFilter("");
      setSearchTerm(deepLink.q);
    }
    setPendingOpen(deepLink.enrollment ? { id: deepLink.enrollment, open: deepLink.open ?? "kardex", q: deepLink.q ?? "" } : null);
  }
  useEffect(() => {
    if (deepKey) void navigate({ to: "/students", search: {}, replace: true });
  }, [deepKey, navigate]);

  // Abrir el cajón pedido cuando el estudiante ya está en la lista filtrada.
  if (pendingOpen && debouncedSearch === pendingOpen.q && !isFetching && !isPending) {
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
    const toastId = toast.loading(`Obteniendo calificaciones de ${studentName}...`);

    try {
      // Llamamos al servicio de reportes
      const { ReportsService } = await import("@/features/reports/api/reports.service");
      const bulletinData = await ReportsService.getIndividualBulletinData(enrollmentId);
      
      toast.loading(`Compilando boletín de notas de ${studentName}...`, { id: toastId });

      // Importamos de manera asíncrona la librería de PDF y la plantilla
      const { pdf } = await import("@react-pdf/renderer");
      const { BolivianLibreta } = await import("@/features/reports/components/BolivianLibreta");

      const blob = await pdf(<BolivianLibreta data={bulletinData} />).toBlob();

      const safeName = studentName.replace(/[^a-zA-Z0-9]/g, "_");
      previewPdf(blob, `Boletin_Notas_${safeName}.pdf`, `Boletín de notas · ${studentName}`);
      toast.dismiss(toastId);
    } catch (error) {
      logger.error("Error descargando libreta:", error);
      toast.error("Ocurrió un error al compilar el PDF de calificaciones.", { id: toastId });
    }
  };

  // Estado vacío: «sin resultados» si hay filtros, «sin datos» en el primer uso.
  const emptyState = (
    <ListEmptyState
      entity="estudiantes"
      filtered={searchTerm.trim() !== '' || statusFilter !== 'TODOS' || levelFilter !== '' || classroomFilter !== ''}
      onClearFilters={() => {
        setSearchTerm('')
        setStatusFilter('TODOS')
        setLevelFilter('')
        setClassroomFilter('')
      }}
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
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        levelFilter={levelFilter}
        onLevelChange={(val) => {
          setLevelFilter(val);
          setClassroomFilter("");
        }}
        classroomFilter={classroomFilter}
        onClassroomChange={setClassroomFilter}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        allowedLevels={allowedLevels}
        availableClassrooms={availableClassrooms}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {/* RENDERIZADO CONDICIONAL DE VISTAS */}
      {viewMode === "table" ? (
        <StudentsTable emptyState={emptyState}
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          onOpenKardex={openKardex}
          onOpenWithdraw={openWithdraw}
          onActionRequest={handleActionRequest}
          onOpenCarnet={openCarnet}
          onOpenGuardians={canManageGuardianLinks ? setGuardiansTarget : undefined}
          onOpenAnnualReport={canReadAnnualReport ? setAnnualTarget : undefined}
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

    </div>
  );
}
