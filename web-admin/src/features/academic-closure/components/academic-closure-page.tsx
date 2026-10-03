import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  Calculator,
  CalendarCheck2,
  ArrowRightCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Award,
  Search,
  FileCheck2,
} from 'lucide-react';
import { AcademicClosureService } from '../api/academic-closure.service';
import { AcademicYearsService } from '@/features/academic-years/api/academic-years.service';
import { ClassroomsService } from '@/features/classrooms/api/classrooms.service';
import type {
  AnnualSheetResponse,
  MigrationResult,
  PromotionStatus,
} from '../types/academic-closure.types';
import { SwissTableContainer } from '@/shared/ui/swiss-table-container';
import { DrawerShell, DrawerHeader } from '@/shared/ui/drawer-shell';

export default function AcademicClosurePage() {
  const [activeTab, setActiveTab] = useState<
    'averages' | 'recovery' | 'dictamen' | 'migration'
  >('averages');

  // Estados de configuración de contexto
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>('');

  // Estados de datos
  const [sheetData, setSheetData] = useState<AnnualSheetResponse | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [search, setSearch] = useState('');

  // Estados de Examen de Recuperación (Diciembre)
  const [selectedForRecovery, setSelectedForRecovery] = useState<{
    enrollmentId: string;
    studentName: string;
    subjectId: string;
    subjectName: string;
    currentAverage: number;
  } | null>(null);
  const [decemberScoreInput, setDecemberScoreInput] = useState<number>(51);
  const [recoveryNotes, setRecoveryNotes] = useState<string>('');
  const [submittingRecovery, setSubmittingRecovery] = useState(false);

  // Estados de Dictamen de Promoción
  const [dictaminating, setDictaminating] = useState(false);

  // Estados de Migración
  const [targetYearId, setTargetYearId] = useState<string>('');
  const [migrating, setMigrating] = useState(false);
  const [migrationResult, setMigrationResult] =
    useState<MigrationResult | null>(null);

  // Carga inicial de gestiones escolares
  useEffect(() => {
    const loadYears = async () => {
      try {
        const res = await AcademicYearsService.getAll(1, 20, '');
        const items = res?.data || [];
        setAcademicYears(items);
        const active = items.find((y: any) => y.status === 'ACTIVE') || items[0];
        if (active) {
          setSelectedYearId(active.id);
        }
      } catch (err) {
        console.error('Error cargando gestiones escolares:', err);
      }
    };
    loadYears();
  }, []);

  // Carga de aulas al cambiar la gestión seleccionada
  useEffect(() => {
    if (!selectedYearId) return;
    const loadClassrooms = async () => {
      try {
        const res = await ClassroomsService.getAll(
          1,
          50,
          undefined,
          selectedYearId
        );
        const items = res?.data || [];
        setClassrooms(items);
        if (items.length > 0) {
          setSelectedClassroomId(items[0].id);
        } else {
          setSelectedClassroomId('');
          setSheetData(null);
        }
      } catch (err) {
        console.error('Error cargando aulas:', err);
      }
    };
    loadClassrooms();
  }, [selectedYearId]);

  // Carga de la sábana anual al cambiar aula
  const loadSheet = async () => {
    if (!selectedClassroomId) return;
    setLoadingSheet(true);
    try {
      const data = await AcademicClosureService.getAnnualSheet(
        selectedClassroomId
      );
      setSheetData(data);
    } catch (err) {
      console.error('Error cargando sábana anual:', err);
      setSheetData(null);
    } finally {
      setLoadingSheet(false);
    }
  };

  useEffect(() => {
    loadSheet();
  }, [selectedClassroomId]);

  // 1. Cálculo de Promedios Anuales
  const handleCalculateAverages = async () => {
    if (!selectedYearId) return;
    setCalculating(true);
    try {
      await AcademicClosureService.calculateAnnualAverages({
        academicYearId: selectedYearId,
        classroomId: selectedClassroomId || undefined,
      });
      await loadSheet();
      alert('Promedios anuales calculados exitosamente.');
    } catch (err: any) {
      alert(
        err?.response?.data?.message || 'Error al calcular promedios anuales.'
      );
    } finally {
      setCalculating(false);
    }
  };

  // 2. Registro de Examen de Diciembre
  const handleSaveDecemberExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForRecovery) return;
    setSubmittingRecovery(true);
    try {
      await AcademicClosureService.recordDecemberExam({
        enrollmentId: selectedForRecovery.enrollmentId,
        subjectId: selectedForRecovery.subjectId,
        decemberScore: decemberScoreInput,
        notes: recoveryNotes.trim() || undefined,
      });
      setSelectedForRecovery(null);
      setDecemberScoreInput(51);
      setRecoveryNotes('');
      await loadSheet();
      alert('Examen de recuperación asentado exitosamente.');
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          'Error al registrar examen de recuperación.'
      );
    } finally {
      setSubmittingRecovery(false);
    }
  };

  // 3. Emisión de Dictamen de Promoción
  const handleGenerateDictamen = async () => {
    if (!selectedYearId) return;
    setDictaminating(true);
    try {
      const res = await AcademicClosureService.generatePromotionDictamen({
        academicYearId: selectedYearId,
        classroomId: selectedClassroomId || undefined,
      });
      await loadSheet();
      alert(
        `Dictamen de promoción generado:\n• Promovidos: ${res.promotedCount}\n• Retenidos: ${res.retainedCount}\n• Egresados: ${res.graduatedCount}`
      );
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          'Error al generar dictamen de promoción.'
      );
    } finally {
      setDictaminating(false);
    }
  };

  // 4. Migración a Siguiente Gestión
  const handleMigrate = async () => {
    if (!selectedYearId || !targetYearId) {
      alert('Por favor seleccione la gestión origen y la gestión destino.');
      return;
    }
    if (selectedYearId === targetYearId) {
      alert('La gestión origen y destino no pueden ser la misma.');
      return;
    }

    if (
      !confirm(
        '¿Está seguro de ejecutar la migración automática de matrículas a la nueva gestión? Esta acción creará las inscripciones de los alumnos promovidos y retenidos en el ciclo lectivo seleccionado.'
      )
    ) {
      return;
    }

    setMigrating(true);
    try {
      const res = await AcademicClosureService.migrateEnrollments({
        sourceAcademicYearId: selectedYearId,
        targetAcademicYearId: targetYearId,
        targetStatus: 'INSCRITO',
      });
      setMigrationResult(res);
      alert(`Migración completada con éxito: ${res.totalMigrated} estudiantes matriculados.`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Error en la migración de matrículas.');
    } finally {
      setMigrating(false);
    }
  };

  // Estudiantes que requieren reforzamiento en diciembre
  const recoveryCandidates = useMemo(() => {
    if (!sheetData) return [];
    const list: Array<{
      enrollmentId: string;
      studentName: string;
      subjectId: string;
      subjectName: string;
      t1: number | null;
      t2: number | null;
      t3: number | null;
      annualAverage: number;
      decemberScore: number | null;
      finalScore: number | null;
      isApproved: boolean;
    }> = [];

    for (const student of sheetData.students) {
      for (const grade of student.gradesBySubject) {
        if (grade.needsDecemberExam || (grade.annualAverage !== null && grade.annualAverage < 51)) {
          list.push({
            enrollmentId: student.enrollmentId,
            studentName: student.fullName,
            subjectId: grade.subjectId,
            subjectName: grade.subjectName,
            t1: grade.t1,
            t2: grade.t2,
            t3: grade.t3,
            annualAverage: grade.annualAverage ?? 0,
            decemberScore: grade.decemberScore,
            finalScore: grade.finalScore,
            isApproved: grade.isApproved,
          });
        }
      }
    }
    return list;
  }, [sheetData]);

  // Filtro de estudiantes por nombre
  const filteredStudents = useMemo(() => {
    if (!sheetData) return [];
    if (!search.trim()) return sheetData.students;
    const q = search.toLowerCase();
    return sheetData.students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        (s.rudeCode && s.rudeCode.toLowerCase().includes(q))
    );
  }, [sheetData, search]);

  // Estadísticas del curso
  const stats = useMemo(() => {
    if (!sheetData) return { total: 0, promoted: 0, retained: 0, graduated: 0 };
    const total = sheetData.students.length;
    let promoted = 0;
    let retained = 0;
    let graduated = 0;

    for (const s of sheetData.students) {
      if (s.promotionStatus === 'PROMOVIDO') promoted++;
      if (s.promotionStatus === 'RETENIDO') retained++;
      if (s.promotionStatus === 'EGRESADO') graduated++;
    }

    return { total, promoted, retained, graduated };
  }, [sheetData]);

  return (
    <div className="flex flex-col gap-6 w-full pb-16 animate-in fade-in duration-300">
      {/* HEADER PRINCIPAL */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-uecg-line pb-4">
        <div>
          <div className="flex items-center gap-2 text-uecg-primary font-bold text-xs uppercase tracking-wider">
            <GraduationCap className="w-4 h-4 text-uecg-primary" />
            <span>Planificación Académica & Normativa Ley 070</span>
          </div>
          <h1 className="text-2xl font-black text-uecg-black tracking-tight mt-1">
            Cierre de Gestión & Promoción Anual
          </h1>
          <p className="text-xs text-uecg-secondary mt-1 max-w-2xl">
            Cálculo automático de promedios anuales (T1+T2+T3)/3, exámenes
            extraordinarios de recuperación de diciembre, dictámenes de
            promoción y motor de migración a la gestión siguiente.
          </p>
        </div>

        {/* SELECTORES DE CONTEXTO */}
        <div className="flex items-center gap-3 bg-white p-2 border border-uecg-line">
          <div>
            <label className="block text-[10px] font-bold uppercase text-uecg-secondary">
              Gestión:
            </label>
            <select
              value={selectedYearId}
              onChange={(e) => setSelectedYearId(e.target.value)}
              className="text-xs font-mono font-bold border-none bg-transparent focus:outline-none cursor-pointer"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.year} ({y.status})
                </option>
              ))}
            </select>
          </div>

          <div className="h-6 w-px bg-uecg-line" />

          <div>
            <label className="block text-[10px] font-bold uppercase text-uecg-secondary">
              Curso / Paralelo:
            </label>
            <select
              value={selectedClassroomId}
              onChange={(e) => setSelectedClassroomId(e.target.value)}
              className="text-xs font-mono font-bold border-none bg-transparent focus:outline-none cursor-pointer"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.grade} {c.level} "{c.section}"
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* TABS DE FASES */}
      <div className="flex items-center border-b border-uecg-line gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('averages')}
          className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'averages'
              ? 'border-uecg-primary text-uecg-primary bg-uecg-primary/5'
              : 'border-transparent text-uecg-secondary hover:text-uecg-black'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>1. Promedios Anuales (Ley 070)</span>
        </button>

        <button
          onClick={() => setActiveTab('recovery')}
          className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'recovery'
              ? 'border-uecg-primary text-uecg-primary bg-uecg-primary/5'
              : 'border-transparent text-uecg-secondary hover:text-uecg-black'
          }`}
        >
          <CalendarCheck2 className="w-4 h-4" />
          <span>2. Recuperatorios (Diciembre)</span>
          {recoveryCandidates.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-red-100 text-red-800 font-bold border border-red-300">
              {recoveryCandidates.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('dictamen')}
          className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'dictamen'
              ? 'border-uecg-primary text-uecg-primary bg-uecg-primary/5'
              : 'border-transparent text-uecg-secondary hover:text-uecg-black'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>3. Dictamen de Promoción</span>
        </button>

        <button
          onClick={() => setActiveTab('migration')}
          className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'migration'
              ? 'border-uecg-primary text-uecg-primary bg-uecg-primary/5'
              : 'border-transparent text-uecg-secondary hover:text-uecg-black'
          }`}
        >
          <ArrowRightCircle className="w-4 h-4" />
          <span>4. Motor de Migración de Matrículas</span>
        </button>
      </div>

      {/* TAB 1: PROMEDIOS ANUALES */}
      {activeTab === 'averages' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 border border-uecg-line">
            <div className="relative flex-1 w-full sm:max-w-md">
              <Search className="w-4 h-4 text-uecg-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar por estudiante o RUDE..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-uecg-line focus:outline-none focus:border-uecg-primary font-mono"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCalculateAverages}
                disabled={calculating}
                className="px-4 py-2 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm active:translate-y-px disabled:opacity-50"
              >
                <Calculator className="w-4 h-4" />
                <span>
                  {calculating ? 'Calculando...' : 'Consolidar Promedios Anuales'}
                </span>
              </button>
            </div>
          </div>

          <SwissTableContainer isFetching={loadingSheet}>
            {!sheetData ? (
              <div className="p-12 text-center text-xs text-uecg-secondary">
                Seleccione un curso para ver la sábana anual.
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-12 text-center text-xs text-uecg-secondary">
                No hay estudiantes en este curso.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-uecg-line bg-uecg-surface/60 text-[11px] font-bold uppercase tracking-wider text-uecg-secondary">
                      <th className="py-2.5 px-3 sticky left-0 bg-uecg-surface z-10 border-r border-uecg-line min-w-[220px]">
                        Estudiante (RUDE)
                      </th>
                      {sheetData.subjects.map((sub) => (
                        <th
                          key={sub.id}
                          className="py-2.5 px-3 text-center border-r border-uecg-line min-w-[140px]"
                        >
                          <div className="font-bold text-uecg-black truncate">
                            {sub.name}
                          </div>
                          <div className="text-[9px] text-uecg-secondary font-mono">
                            T1 • T2 • T3 • PROM
                          </div>
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-center min-w-[120px]">
                        Situación Final
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-uecg-line font-mono text-[11px]">
                    {filteredStudents.map((st) => (
                      <tr
                        key={st.enrollmentId}
                        className="hover:bg-uecg-surface/30 transition-colors"
                      >
                        <td className="py-2.5 px-3 sticky left-0 bg-white z-10 border-r border-uecg-line font-sans">
                          <div className="font-bold text-uecg-black text-xs">
                            {st.fullName}
                          </div>
                          <div className="text-[10px] text-uecg-secondary font-mono">
                            RUDE: {st.rudeCode || 'S/R'}
                          </div>
                        </td>

                        {sheetData.subjects.map((sub) => {
                          const g = st.gradesBySubject.find(
                            (x) => x.subjectId === sub.id
                          );
                          const isReprobado =
                            g?.annualAverage !== null &&
                            g?.annualAverage !== undefined &&
                            g.annualAverage < 51;

                          return (
                            <td
                              key={sub.id}
                              className={`py-2 px-2 text-center border-r border-uecg-line ${
                                isReprobado ? 'bg-red-50/50' : ''
                              }`}
                            >
                              <div className="flex items-center justify-center gap-1.5 text-[10px]">
                                <span className="text-uecg-secondary">
                                  {g?.t1 ?? '-'}
                                </span>
                                <span className="text-uecg-line">/</span>
                                <span className="text-uecg-secondary">
                                  {g?.t2 ?? '-'}
                                </span>
                                <span className="text-uecg-line">/</span>
                                <span className="text-uecg-secondary">
                                  {g?.t3 ?? '-'}
                                </span>
                              </div>
                              <div className="mt-1">
                                {g?.annualAverage !== null &&
                                g?.annualAverage !== undefined ? (
                                  <span
                                    className={`inline-block px-1.5 py-0.5 font-bold text-[10px] ${
                                      g.annualAverage >= 51
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-red-100 text-red-800 border border-red-300'
                                    }`}
                                  >
                                    PROM: {g.annualAverage}
                                  </span>
                                ) : (
                                  <span className="text-uecg-secondary text-[10px]">
                                    S/N
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        <td className="py-2.5 px-3 text-center font-sans">
                          {renderPromotionBadge(st.promotionStatus)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SwissTableContainer>
        </div>
      )}

      {/* TAB 2: EXÁMENES DE RECUPERACIÓN (DICIEMBRE) */}
      {activeTab === 'recovery' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold uppercase tracking-wider">
                Instancia Extraordinaria de Diciembre (Ley 070)
              </div>
              <p className="mt-1">
                Los estudiantes con promedio anual menor a 51 puntos tienen
                derecho a rendir la evaluación extraordinaria de reforzamiento en
                diciembre. La nota mínima legal de aprobación es 51 puntos.
              </p>
            </div>
          </div>

          <SwissTableContainer isFetching={loadingSheet}>
            {recoveryCandidates.length === 0 ? (
              <div className="p-12 text-center text-xs text-uecg-secondary">
                🎉 No hay estudiantes con materias reprobadas en este curso.
                Todos alcanzaron el umbral aprobatorio (\(\ge 51\)).
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-uecg-line bg-uecg-surface/60 text-[11px] font-bold uppercase tracking-wider text-uecg-secondary">
                    <th className="py-2.5 px-3">Estudiante</th>
                    <th className="py-2.5 px-3">Asignatura</th>
                    <th className="py-2.5 px-3 text-center">T1 • T2 • T3</th>
                    <th className="py-2.5 px-3 text-center">Promedio Anual</th>
                    <th className="py-2.5 px-3 text-center">
                      Examen Diciembre
                    </th>
                    <th className="py-2.5 px-3 text-center">Nota Definitiva</th>
                    <th className="py-2.5 px-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-uecg-line font-mono text-[11px]">
                  {recoveryCandidates.map((c, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-uecg-surface/30 transition-colors"
                    >
                      <td className="py-3 px-3 font-sans font-bold text-uecg-black">
                        {c.studentName}
                      </td>
                      <td className="py-3 px-3 font-sans text-uecg-black">
                        {c.subjectName}
                      </td>
                      <td className="py-3 px-3 text-center text-uecg-secondary">
                        {c.t1 ?? '-'} • {c.t2 ?? '-'} • {c.t3 ?? '-'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 bg-red-100 text-red-800 font-bold border border-red-300">
                          {c.annualAverage} PTS
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold">
                        {c.decemberScore !== null &&
                        c.decemberScore !== undefined ? (
                          <span
                            className={
                              c.decemberScore >= 51
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }
                          >
                            {c.decemberScore} PTS
                          </span>
                        ) : (
                          <span className="text-uecg-secondary font-normal italic">
                            Pendiente
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-bold">
                        {c.finalScore !== null &&
                        c.finalScore !== undefined ? (
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold ${
                              c.finalScore >= 51
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {c.finalScore} PTS (
                            {c.isApproved ? 'APROBADO' : 'REPROBADO'})
                          </span>
                        ) : (
                          <span className="text-uecg-secondary">--</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-sans">
                        <button
                          onClick={() => {
                            setSelectedForRecovery({
                              enrollmentId: c.enrollmentId,
                              studentName: c.studentName,
                              subjectId: c.subjectId,
                              subjectName: c.subjectName,
                              currentAverage: c.annualAverage,
                            });
                            setDecemberScoreInput(c.decemberScore ?? 51);
                          }}
                          className="px-2.5 py-1 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm"
                        >
                          Asentar Nota
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SwissTableContainer>
        </div>
      )}

      {/* TAB 3: DICTAMEN DE PROMOCIÓN */}
      {activeTab === 'dictamen' && (
        <div className="flex flex-col gap-4">
          {/* TARJETAS DE ESTADÍSTICAS */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="p-4 bg-white border border-uecg-line">
              <div className="text-[10px] font-bold uppercase text-uecg-secondary">
                Población Total
              </div>
              <div className="text-2xl font-black text-uecg-black mt-1">
                {stats.total}
              </div>
            </div>
            <div className="p-4 bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-bold uppercase text-emerald-800">
                Promovidos (Aprobados)
              </div>
              <div className="text-2xl font-black text-emerald-800 mt-1">
                {stats.promoted}
              </div>
            </div>
            <div className="p-4 bg-red-50 border border-red-200">
              <div className="text-[10px] font-bold uppercase text-red-800">
                Retenidos (Repiten Curso)
              </div>
              <div className="text-2xl font-black text-red-800 mt-1">
                {stats.retained}
              </div>
            </div>
            <div className="p-4 bg-blue-50 border border-blue-200">
              <div className="text-[10px] font-bold uppercase text-blue-800">
                Bachilleres Egresados
              </div>
              <div className="text-2xl font-black text-blue-800 mt-1">
                {stats.graduated}
              </div>
            </div>
          </div>

          <div className="flex justify-end bg-white p-3 border border-uecg-line">
            <button
              onClick={handleGenerateDictamen}
              disabled={dictaminating}
              className="px-4 py-2 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>
                {dictaminating ? 'Dictaminando...' : 'Emitir Dictamen de Promoción'}
              </span>
            </button>
          </div>

          <SwissTableContainer isFetching={loadingSheet}>
            {!sheetData ? (
              <div className="p-12 text-center text-xs text-uecg-secondary">
                Cargando datos del dictamen...
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-uecg-line bg-uecg-surface/60 text-[11px] font-bold uppercase tracking-wider text-uecg-secondary">
                    <th className="py-2.5 px-3">Estudiante</th>
                    <th className="py-2.5 px-3">RUDE</th>
                    <th className="py-2.5 px-3">Situación Final Dictaminada</th>
                    <th className="py-2.5 px-3">Observaciones Legales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-uecg-line font-mono text-[11px]">
                  {sheetData.students.map((st) => (
                    <tr
                      key={st.enrollmentId}
                      className="hover:bg-uecg-surface/30 transition-colors"
                    >
                      <td className="py-3 px-3 font-sans font-bold text-uecg-black">
                        {st.fullName}
                      </td>
                      <td className="py-3 px-3 text-uecg-secondary">
                        {st.rudeCode || 'S/R'}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        {renderPromotionBadge(st.promotionStatus)}
                      </td>
                      <td className="py-3 px-3 font-sans text-xs text-uecg-secondary">
                        {st.promotionNotes || 'Sin observaciones registradas'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </SwissTableContainer>
        </div>
      )}

      {/* TAB 4: MOTOR DE MIGRACIÓN DE MATRÍCULAS */}
      {activeTab === 'migration' && (
        <div className="flex flex-col gap-6">
          <div className="p-6 bg-white border border-uecg-line flex flex-col gap-4">
            <div>
              <div className="text-sm font-black uppercase text-uecg-black">
                Asistente de Migración Automática a la Siguiente Gestión
              </div>
              <p className="text-xs text-uecg-secondary mt-1">
                Promueve y pre-matricula automáticamente a los estudiantes a sus
                cursos correspondientes en la nueva gestión lectiva.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-uecg-line">
              <div className="p-4 bg-uecg-surface/50 border border-uecg-line">
                <label className="block text-[10px] font-bold uppercase text-uecg-secondary mb-1">
                  Gestión Origen (Con Dictamen):
                </label>
                <div className="font-bold text-sm text-uecg-black">
                  {academicYears.find((y) => y.id === selectedYearId)?.year ||
                    'Seleccione año'}
                </div>
              </div>

              <div className="p-4 bg-white border border-uecg-line">
                <label className="block text-[10px] font-bold uppercase text-uecg-primary mb-1">
                  Gestión Destino (Ciclo Siguiente) *:
                </label>
                <select
                  value={targetYearId}
                  onChange={(e) => setTargetYearId(e.target.value)}
                  className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary font-bold"
                >
                  <option value="">Seleccione gestión destino...</option>
                  {academicYears
                    .filter((y) => y.id !== selectedYearId && y.status !== 'CLOSED')
                    .map((y) => (
                      <option key={y.id} value={y.id}>
                        Gestión {y.year} ({y.status})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="p-4 bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-3">
              <HelpCircle className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold uppercase tracking-wider">
                  Reglas de la Migración Automática
                </div>
                <ul className="list-disc pl-4 mt-1 space-y-1 text-[11px]">
                  <li>
                    <strong>Alumnos Promovidos:</strong> Pasan al grado superior
                    en el mismo paralelo (ej. 1ro Primaria A \(\to\) 2do Primaria
                    A; 6to Primaria A \(\to\) 1ro Secundaria A).
                  </li>
                  <li>
                    <strong>Alumnos Retenidos:</strong> Permanecen en el mismo
                    grado y nivel para repetir el curso en la nueva gestión.
                  </li>
                  <li>
                    <strong>Bachilleres (6to Secundaria):</strong> Pasan a
                    estado EGRESADO y no se crea matrícula en cursos regulares.
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={handleMigrate}
                disabled={migrating || !targetYearId}
                className="px-6 py-3 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm disabled:opacity-50"
              >
                <ArrowRightCircle className="w-5 h-5" />
                <span>
                  {migrating
                    ? 'Ejecutando Migración...'
                    : 'Ejecutar Migración de Matrículas'}
                </span>
              </button>
            </div>
          </div>

          {/* REPORTE DE RESULTADOS DE LA MIGRACIÓN */}
          {migrationResult && (
            <div className="p-6 bg-white border-2 border-emerald-500 flex flex-col gap-4 animate-in fade-in duration-300">
              <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs uppercase tracking-wider">
                <CheckCircle2 className="w-5 h-5" />
                <span>Migración Concluida Exitosamente</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase text-emerald-800">
                    Total Matriculados
                  </div>
                  <div className="text-xl font-black text-emerald-900 mt-1">
                    {migrationResult.totalMigrated}
                  </div>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase text-emerald-800">
                    Promovidos a Grado Superior
                  </div>
                  <div className="text-xl font-black text-emerald-900 mt-1">
                    {migrationResult.promotedMigrated}
                  </div>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold uppercase text-amber-800">
                    Retenidos en Mismo Grado
                  </div>
                  <div className="text-xl font-black text-amber-900 mt-1">
                    {migrationResult.retainedMigrated}
                  </div>
                </div>
                <div className="p-3 bg-blue-50 border border-blue-200">
                  <div className="text-[10px] font-bold uppercase text-blue-800">
                    Bachilleres Egresados
                  </div>
                  <div className="text-xl font-black text-blue-900 mt-1">
                    {migrationResult.graduatedSkipped}
                  </div>
                </div>
              </div>

              {migrationResult.warnings.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <div className="font-bold uppercase text-[10px]">
                    Advertencias de cursos no encontrados:
                  </div>
                  <ul className="list-disc pl-4 mt-1 text-[11px]">
                    {migrationResult.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* DRAWER PARA ASENTAR EXAMEN DE DICIEMBRE */}
      <DrawerShell
        isOpen={!!selectedForRecovery}
        onClose={() => setSelectedForRecovery(null)}
        maxWidth="max-w-[440px]"
        header={
          <DrawerHeader
            title="Examen Extraordinario de Diciembre"
            kicker="REFORZAMIENTO FIN DE AÑO"
            onClose={() => setSelectedForRecovery(null)}
            variant="default"
          />
        }
      >
        <form
          onSubmit={handleSaveDecemberExam}
          className="p-6 flex flex-col gap-4 text-xs font-sans"
        >
          <div className="p-3 bg-uecg-surface border border-uecg-line flex flex-col gap-1">
            <div className="font-bold text-uecg-black text-xs">
              Estudiante: {selectedForRecovery?.studentName}
            </div>
            <div className="text-uecg-secondary">
              Materia: {selectedForRecovery?.subjectName}
            </div>
            <div className="text-red-700 font-bold">
              Promedio Anual Reprobatorio: {selectedForRecovery?.currentAverage}{' '}
              PTS
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Nota del Examen de Diciembre (0 - 100) *
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={decemberScoreInput}
              onChange={(e) =>
                setDecemberScoreInput(parseInt(e.target.value) || 0)
              }
              className="w-full border border-uecg-line p-2 text-sm bg-white font-mono font-bold focus:outline-none focus:border-uecg-primary"
              required
            />
            <p className="text-[10px] text-uecg-secondary mt-1">
              Si la nota es \(\ge 51\), la calificación definitiva anual se
              fijará en 51 PTS (Aprobado).
            </p>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Observaciones Pedagógicas (Opcional)
            </label>
            <textarea
              rows={3}
              value={recoveryNotes}
              onChange={(e) => setRecoveryNotes(e.target.value)}
              placeholder="Detalle temas evaluados, modalidad de la prueba o compromisos..."
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary"
            />
          </div>

          <div className="pt-4 border-t border-uecg-line flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedForRecovery(null)}
              className="px-4 py-2 border border-uecg-line text-xs font-bold uppercase tracking-wider text-uecg-black hover:bg-uecg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingRecovery}
              className="px-4 py-2 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submittingRecovery ? 'Guardando...' : 'Guardar Calificación'}
              </span>
            </button>
          </div>
        </form>
      </DrawerShell>
    </div>
  );
}

function renderPromotionBadge(status: PromotionStatus) {
  switch (status) {
    case 'PROMOVIDO':
      return (
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
          ✅ PROMOVIDO
        </span>
      );
    case 'RETENIDO':
      return (
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-red-100 text-red-800 border border-red-300">
          ⚠️ RETENIDO
        </span>
      );
    case 'EGRESADO':
      return (
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
          🎓 EGRESADO
        </span>
      );
    case 'RETIRADO':
      return (
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-zinc-100 text-zinc-700 border border-zinc-300">
          RETIRADO
        </span>
      );
    case 'ABANDONO':
      return (
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
          ABANDONO
        </span>
      );
    default:
      return (
        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
          PENDIENTE
        </span>
      );
  }
}
