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
import { MassiveBulletinsDrawer, useReportsExport } from "@/features/reports";
import { logger } from '@/shared/utils/logger'
import type { StudentRow } from '../types/student-row'

export default function StudentsPage() {
  // 1. Permisos ABAC síncronos desde TanStack Router Context
  const { can } = useRouteContext({ from: "/_authenticated" });
  const canCreateStudent = can("create:any", "Student") || can("manage:all", "all");
  const canDownloadReports = can("read:any", "Grade") || can("manage:all", "all");
  // El docente consulta a sus estudiantes; no emite credenciales, no gestiona
  // fólder/notificaciones ni da de baja (eso es de Secretaría y Dirección).
  const capabilities = {
    identity: can("create:any", "Identity") || can("manage:all", "all"),
    manage: can("write:any", "Enrollment") || can("manage:all", "all"),
    bulletin: canDownloadReports,
  };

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
  const [isMassiveExportOpen, setIsMassiveExportOpen] = useState(false);
  const [guardiansTarget, setGuardiansTarget] = useState<StudentRow | null>(null);
  const [annualTarget, setAnnualTarget] = useState<StudentRow | null>(null);
  const canManageGuardianLinks = can("manage:all", "GuardianLink") || can("manage:all", "all");
  const canReadAnnualReport =
    can("read:all", "AnnualClosure") || can("manage:all", "AnnualClosure") || can("manage:all", "all");
  const { isExporting, setIsExporting } = useReportsExport();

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

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const safeName = studentName.replace(/[^a-zA-Z0-9]/g, "_");
      link.download = `Boletin_Notas_${safeName}.pdf`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("¡Boletín de notas descargado!", { id: toastId });
    } catch (error) {
      logger.error("Error descargando libreta:", error);
      toast.error("Ocurrió un error al compilar el PDF de calificaciones.", { id: toastId });
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full relative animate-in fade-in duration-300 min-h-[calc(100vh-140px)]">
      <StudentsHeader

        currentYearName={currentYear?.year?.toString()}
        canCreateStudent={canCreateStudent}
        canDownloadReports={canDownloadReports}
        isLoaded={true}
        isFetching={isFetching}
        isPending={isPending || isExporting}
        onOpenMassiveExport={() => setIsMassiveExportOpen(true)}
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
        <StudentsTable
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          onOpenKardex={openKardex}
          onOpenWithdraw={openWithdraw}
          onActionRequest={openActionDrawer}
          onOpenCarnet={openCarnet}
          onOpenGuardians={canManageGuardianLinks ? setGuardiansTarget : undefined}
          onOpenAnnualReport={canReadAnnualReport ? setAnnualTarget : undefined}
          onDownloadBulletin={handleDownloadBulletin}
          capabilities={capabilities}
        />
      ) : (
        <StudentsGrid
          enrollments={enrollments}
          isPending={isPending}
          isFetching={isFetching}
          onOpenKardex={openKardex}
          onOpenWithdraw={openWithdraw}
          onActionRequest={openActionDrawer}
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
        isPending={notifyMutation.isPending || markPhysicalMutation.isPending}
        onConfirm={() => {
          if (actionDrawerData?.type === "MARK_PHYSICAL") {
            markPhysicalMutation.mutate(actionDrawerData.id);
          } else if (actionDrawerData?.id) {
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

      <MassiveBulletinsDrawer
        isOpen={isMassiveExportOpen}
        onClose={() => setIsMassiveExportOpen(false)}
        academicYearId={currentYear?.id || ""}
        allowedLevels={allowedLevels}
        availableClassrooms={availableClassrooms}
        onStartExport={() => setIsExporting(true)}
      />
    </div>
  );
}
