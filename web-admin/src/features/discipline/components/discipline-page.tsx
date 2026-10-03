import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  FileText,
  UserCheck,
  AlertTriangle,
  Clock,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Filter,
} from 'lucide-react';
import { DisciplineService } from '../api/discipline.service';
import { EnrollmentsService } from '@/features/enrollments/api/enrollments.service';
import type {
  DisciplinaryRecord,
  ParentCitation,
  DisciplinaryFaultType,
  DisciplinarySanctionStatus,
  CitationReason,
  CitationStatus,
} from '../types/discipline.types';
import { DrawerShell, DrawerHeader } from '@/shared/ui/drawer-shell';
import { SwissTableContainer } from '@/shared/ui/swiss-table-container';

export default function DisciplinePage() {
  const [activeTab, setActiveTab] = useState<'kardex' | 'citations'>('kardex');

  // Estados de datos
  const [records, setRecords] = useState<DisciplinaryRecord[]>([]);
  const [citations, setCitations] = useState<ParentCitation[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [search, setSearch] = useState('');
  const [faultFilter, setFaultFilter] = useState<string>('ALL');
  const [citationStatusFilter, setCitationStatusFilter] = useState<string>('ALL');

  // Drawers y Modales
  const [isRecordDrawerOpen, setIsRecordDrawerOpen] = useState(false);
  const [isCitationDrawerOpen, setIsCitationDrawerOpen] = useState(false);
  const [selectedCitationForResolve, setSelectedCitationForResolve] =
    useState<ParentCitation | null>(null);

  // Datos para selectors de estudiantes
  const [enrolledStudents, setEnrolledStudents] = useState<any[]>([]);

  // Formulario de Falta
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [faultType, setFaultType] = useState<DisciplinaryFaultType>('LEVE');
  const [incidentDate, setIncidentDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [faultDescription, setFaultDescription] = useState('');
  const [reparatoryAction, setReparatoryAction] = useState('');
  const [submittingRecord, setSubmittingRecord] = useState(false);

  // Formulario de Citación
  const [citationStudentId, setCitationStudentId] = useState('');
  const [citationGuardianId, setCitationGuardianId] = useState('');
  const [citationReason, setCitationReason] =
    useState<CitationReason>('DISCIPLINARY_FAULT');
  const [citationDetail, setCitationDetail] = useState('');
  const [citationDate, setCitationDate] = useState('');
  const [citationLocation, setCitationLocation] = useState(
    'Oficina de Regencia y Convivencia Escolar'
  );
  const [submittingCitation, setSubmittingCitation] = useState(false);

  // Formulario de Acta de Compromiso
  const [meetingMinutes, setMeetingMinutes] = useState('');
  const [resolveStatus, setResolveStatus] = useState<CitationStatus>('RESOLVED');
  const [submittingResolution, setSubmittingResolution] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recs, cits] = await Promise.all([
        DisciplineService.getRecords(),
        DisciplineService.getCitations(),
      ]);
      setRecords(recs);
      setCitations(cits);
    } catch (err) {
      console.error('Error cargando datos de regencia:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadStudents = async () => {
    if (enrolledStudents.length > 0) return;
    try {
      const res = await EnrollmentsService.getAll({
        page: 1,
        limit: 150,
        status: 'INSCRITO',
      });
      const items = res?.data || res?.items || (Array.isArray(res) ? res : []);
      setEnrolledStudents(items);
    } catch (err) {
      console.error('Error cargando lista de estudiantes:', err);
    }
  };

  useEffect(() => {
    loadData();
    loadStudents();
  }, []);

  // Filtrado de Kárdex
  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const sName =
        `${r.student?.firstName || ''} ${r.student?.lastName || ''} ${r.student?.rudeCode || ''}`.toLowerCase();
      const matchSearch = !search || sName.includes(search.toLowerCase());
      const matchFault = faultFilter === 'ALL' || r.faultType === faultFilter;
      return matchSearch && matchFault;
    });
  }, [records, search, faultFilter]);

  // Filtrado de Citaciones
  const filteredCitations = useMemo(() => {
    return citations.filter((c) => {
      const sName =
        `${c.serialNumber} ${c.student?.firstName || ''} ${c.student?.lastName || ''} ${c.guardian?.user?.firstName || ''}`.toLowerCase();
      const matchSearch = !search || sName.includes(search.toLowerCase());
      const matchStatus =
        citationStatusFilter === 'ALL' || c.status === citationStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [citations, search, citationStatusFilter]);

  // Handlers
  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !faultDescription.trim()) return;

    setSubmittingRecord(true);
    try {
      await DisciplineService.createRecord({
        studentId: selectedStudentId,
        incidentDate,
        faultType,
        description: faultDescription.trim(),
        reparatoryAction: reparatoryAction.trim() || undefined,
      });
      setIsRecordDrawerOpen(false);
      setSelectedStudentId('');
      setFaultDescription('');
      setReparatoryAction('');
      await loadData();
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          'Error al registrar falta disciplinaria.'
      );
    } finally {
      setSubmittingRecord(false);
    }
  };

  const handleCreateCitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !citationStudentId ||
      !citationGuardianId ||
      !citationDetail.trim() ||
      !citationDate
    ) {
      alert('Por favor complete todos los campos obligatorios de la citación.');
      return;
    }

    setSubmittingCitation(true);
    try {
      await DisciplineService.createCitation({
        studentId: citationStudentId,
        guardianId: citationGuardianId,
        reason: citationReason,
        detailedReason: citationDetail.trim(),
        scheduledAt: citationDate,
        location: citationLocation.trim() || undefined,
      });
      setIsCitationDrawerOpen(false);
      setCitationStudentId('');
      setCitationGuardianId('');
      setCitationDetail('');
      setCitationDate('');
      await loadData();
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          'Error al emitir citación digital.'
      );
    } finally {
      setSubmittingCitation(false);
    }
  };

  const handleResolveCitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCitationForResolve || !meetingMinutes.trim()) return;

    setSubmittingResolution(true);
    try {
      await DisciplineService.resolveCitation(selectedCitationForResolve.id, {
        status: resolveStatus,
        meetingMinutes: meetingMinutes.trim(),
      });
      setSelectedCitationForResolve(null);
      setMeetingMinutes('');
      await loadData();
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          'Error al redactar el acta de la citación.'
      );
    } finally {
      setSubmittingResolution(false);
    }
  };

  const handleUpdateSanctionStatus = async (
    recordId: string,
    newStatus: DisciplinarySanctionStatus
  ) => {
    try {
      await DisciplineService.updateSanctionStatus(recordId, newStatus);
      await loadData();
    } catch (err) {
      console.error('Error al actualizar estado de sanción:', err);
    }
  };

  // Tutores del estudiante seleccionado en el modal de citación
  const selectedStudentForCitation = useMemo(() => {
    return enrolledStudents.find(
      (en) => (en.student?.id || en.studentId) === citationStudentId
    );
  }, [enrolledStudents, citationStudentId]);

  return (
    <div className="flex flex-col gap-6 w-full pb-16 animate-in fade-in duration-300">
      {/* HEADER PRINCIPAL */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-uecg-line pb-4">
        <div>
          <div className="flex items-center gap-2 text-uecg-primary font-bold text-xs uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4 text-uecg-red" />
            <span>Módulo de Regencia & Convivencia Escolar</span>
          </div>
          <h1 className="text-2xl font-black text-uecg-black tracking-tight mt-1">
            Kárdex Disciplinario & Citaciones
          </h1>
          <p className="text-xs text-uecg-secondary mt-1 max-w-2xl">
            Gestión integral de faltas normadas, seguimiento de acciones
            reparatorias, citaciones con acuse digital y actas de compromiso.
          </p>
        </div>

        {/* BOTONES DE ACCIÓN */}
        <div className="flex items-center gap-2">
          {activeTab === 'kardex' ? (
            <button
              onClick={() => setIsRecordDrawerOpen(true)}
              className="px-4 py-2 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm active:translate-y-px"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Falta</span>
            </button>
          ) : (
            <button
              onClick={() => setIsCitationDrawerOpen(true)}
              className="px-4 py-2 bg-uecg-red hover:bg-uecg-red/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm active:translate-y-px"
            >
              <Plus className="w-4 h-4" />
              <span>Emitir Citación</span>
            </button>
          )}
        </div>
      </div>

      {/* TABS DE NAVEGACIÓN */}
      <div className="flex items-center border-b border-uecg-line gap-2">
        <button
          onClick={() => setActiveTab('kardex')}
          className={`px-5 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'kardex'
              ? 'border-uecg-primary text-uecg-primary bg-uecg-primary/5'
              : 'border-transparent text-uecg-secondary hover:text-uecg-black'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Kárdex Disciplinario</span>
          <span className="ml-1.5 px-2 py-0.5 text-[10px] bg-uecg-surface text-uecg-primary font-mono border border-uecg-line">
            {records.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('citations')}
          className={`px-5 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'citations'
              ? 'border-uecg-red text-uecg-red bg-uecg-red/5'
              : 'border-transparent text-uecg-secondary hover:text-uecg-black'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Citaciones a Padres</span>
          <span className="ml-1.5 px-2 py-0.5 text-[10px] bg-uecg-surface text-uecg-red font-mono border border-uecg-line">
            {citations.length}
          </span>
        </button>
      </div>

      {/* BARRA DE BÚSQUEDA Y FILTROS */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-3 border border-uecg-line">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-uecg-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={
              activeTab === 'kardex'
                ? 'Buscar por estudiante, RUDE o descripción...'
                : 'Buscar por N° correlativo CIT, estudiante o apoderado...'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-uecg-line focus:outline-none focus:border-uecg-primary font-mono"
          />
        </div>

        {activeTab === 'kardex' ? (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-uecg-secondary" />
            <select
              value={faultFilter}
              onChange={(e) => setFaultFilter(e.target.value)}
              className="text-xs border border-uecg-line px-2 py-1.5 bg-white font-mono focus:outline-none"
            >
              <option value="ALL">Todas las Faltas</option>
              <option value="LEVE">Faltas Leves</option>
              <option value="GRAVE">Faltas Graves</option>
              <option value="MUY_GRAVE">Faltas Muy Graves</option>
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-uecg-secondary" />
            <select
              value={citationStatusFilter}
              onChange={(e) => setCitationStatusFilter(e.target.value)}
              className="text-xs border border-uecg-line px-2 py-1.5 bg-white font-mono focus:outline-none"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="PENDING">🟡 Pendientes de Acuse</option>
              <option value="CONFIRMED">🟢 Confirmadas por Tutor</option>
              <option value="RESOLVED">🔵 Resueltas (Con Acta)</option>
              <option value="NO_SHOW">🔴 No Asistió</option>
            </select>
          </div>
        )}
      </div>

      {/* CONTENIDO DE TAB 1: KÁRDEX DISCIPLINARIO */}
      {activeTab === 'kardex' && (
        <SwissTableContainer isFetching={loading}>
          {loading ? (
            <div className="p-12 text-center text-xs text-uecg-secondary">
              Cargando kárdex disciplinario...
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="p-12 text-center text-xs text-uecg-secondary">
              No se encontraron registros de faltas disciplinarias.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface/50 text-[11px] font-bold uppercase tracking-wider text-uecg-secondary">
                  <th className="py-2.5 px-3">Fecha</th>
                  <th className="py-2.5 px-3">Estudiante / Curso</th>
                  <th className="py-2.5 px-3">Tipificación</th>
                  <th className="py-2.5 px-3">Hecho / Descripción</th>
                  <th className="py-2.5 px-3">Acción Reparatoria</th>
                  <th className="py-2.5 px-3">Cumplimiento</th>
                  <th className="py-2.5 px-3">Registrado Por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line text-xs font-mono">
                {filteredRecords.map((r) => {
                  const classroom =
                    r.student?.enrollments?.[0]?.classroom?.name || 'S/C';
                  return (
                    <tr key={r.id} className="hover:bg-uecg-surface/25 transition-colors">
                      <td className="py-3 px-3 text-uecg-secondary whitespace-nowrap">
                        {r.incidentDate}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <div className="font-bold text-uecg-black">
                          {r.student?.firstName} {r.student?.lastName}
                        </div>
                        <div className="text-[10px] text-uecg-secondary font-mono">
                          RUDE: {r.student?.rudeCode} • {classroom}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[10px] font-bold tracking-wider ${
                            r.faultType === 'LEVE'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : r.faultType === 'GRAVE'
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'bg-red-100 text-red-800 border border-red-300'
                          }`}
                        >
                          {r.faultType}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-sans max-w-xs text-xs text-uecg-black">
                        {r.description}
                      </td>
                      <td className="py-3 px-3 font-sans text-xs text-uecg-secondary">
                        {r.reparatoryAction || 'Ninguna especificada'}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={r.sanctionStatus}
                          onChange={(e) =>
                            handleUpdateSanctionStatus(
                              r.id,
                              e.target.value as DisciplinarySanctionStatus
                            )
                          }
                          className={`text-[10px] font-bold px-2 py-1 border rounded-none cursor-pointer ${
                            r.sanctionStatus === 'FULFILLED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : r.sanctionStatus === 'UNFULFILLED'
                              ? 'bg-red-50 text-red-800 border-red-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                          }`}
                        >
                          <option value="PENDING">PENDIENTE</option>
                          <option value="FULFILLED">CUMPLIDA</option>
                          <option value="UNFULFILLED">INCUMPLIDA</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-[11px] font-sans text-uecg-secondary">
                        {r.registeredBy
                          ? `${r.registeredBy.firstName} ${r.registeredBy.lastName}`
                          : 'Regencia'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </SwissTableContainer>
      )}

      {/* CONTENIDO DE TAB 2: CITACIONES A PADRES */}
      {activeTab === 'citations' && (
        <SwissTableContainer isFetching={loading}>
          {loading ? (
            <div className="p-12 text-center text-xs text-uecg-secondary">
              Cargando citaciones a padres...
            </div>
          ) : filteredCitations.length === 0 ? (
            <div className="p-12 text-center text-xs text-uecg-secondary">
              No se encontraron citaciones emitidas.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface/50 text-[11px] font-bold uppercase tracking-wider text-uecg-secondary">
                  <th className="py-2.5 px-3">Correlativo</th>
                  <th className="py-2.5 px-3">Estudiante & Tutor</th>
                  <th className="py-2.5 px-3">Motivo</th>
                  <th className="py-2.5 px-3">Cita Programada</th>
                  <th className="py-2.5 px-3">Acuse Digital (Padre)</th>
                  <th className="py-2.5 px-3">Acciones / Acta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line text-xs font-mono">
                {filteredCitations.map((c) => {
                  const isPending = c.status === 'PENDING';
                  const isConfirmed = c.status === 'CONFIRMED';
                  const isResolved = c.status === 'RESOLVED';

                  return (
                    <tr key={c.id} className="hover:bg-uecg-surface/25 transition-colors">
                      <td className="py-3 px-3 font-bold text-uecg-primary whitespace-nowrap">
                        {c.serialNumber}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <div className="font-bold text-uecg-black">
                          {c.student?.firstName} {c.student?.lastName}
                        </div>
                        <div className="text-[11px] text-uecg-secondary">
                          Tutor: {c.guardian?.user?.firstName}{' '}
                          {c.guardian?.user?.lastName}
                        </div>
                        {c.guardian?.user?.phone && (
                          <div className="text-[10px] text-uecg-secondary font-mono">
                            Tel: {c.guardian?.user?.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 bg-uecg-surface border border-uecg-line mb-1">
                          {c.reason}
                        </span>
                        <div className="text-xs text-uecg-black line-clamp-2">
                          {c.detailedReason}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-sans whitespace-nowrap">
                        <div className="font-bold text-uecg-black">
                          {new Date(c.scheduledAt).toLocaleDateString()}
                        </div>
                        <div className="text-[11px] text-uecg-secondary font-mono">
                          {new Date(c.scheduledAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                        <div className="text-[10px] text-uecg-secondary">
                          {c.location}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-sans">
                        {isPending && (
                          <div className="flex items-center gap-1.5 text-amber-700 bg-amber-50 px-2 py-1 border border-amber-200 w-fit">
                            <Clock className="w-3.5 h-3.5 animate-spin" />
                            <span className="text-[10px] font-bold uppercase">
                              Esperando Acuse
                            </span>
                          </div>
                        )}
                        {isConfirmed && (
                          <div>
                            <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2 py-1 border border-emerald-200 w-fit">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span className="text-[10px] font-bold uppercase">
                                Asistencia Confirmada
                              </span>
                            </div>
                            {c.parentNotes && (
                              <p className="text-[10px] text-emerald-800 italic mt-1 font-sans">
                                "{c.parentNotes}"
                              </p>
                            )}
                          </div>
                        )}
                        {isResolved && (
                          <div className="flex items-center gap-1.5 text-blue-700 bg-blue-50 px-2 py-1 border border-blue-200 w-fit">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-bold uppercase">
                              Acta Firmada
                            </span>
                          </div>
                        )}
                        {c.status === 'NO_SHOW' && (
                          <div className="flex items-center gap-1.5 text-red-700 bg-red-50 px-2 py-1 border border-red-200 w-fit">
                            <XCircle className="w-3.5 h-3.5" />
                            <span className="text-[10px] font-bold uppercase">
                              No Asistió
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {!isResolved ? (
                          <button
                            onClick={() => {
                              setSelectedCitationForResolve(c);
                              setMeetingMinutes(c.meetingMinutes || '');
                            }}
                            className="px-2.5 py-1.5 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>Redactar Acta</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setSelectedCitationForResolve(c);
                              setMeetingMinutes(c.meetingMinutes || '');
                            }}
                            className="px-2.5 py-1.5 border border-uecg-line hover:bg-uecg-surface text-uecg-black text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Ver Acta</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </SwissTableContainer>
      )}

      {/* DRAWER: REGISTRAR FALTA DISCIPLINARIA */}
      <DrawerShell
        isOpen={isRecordDrawerOpen}
        onClose={() => setIsRecordDrawerOpen(false)}
        maxWidth="max-w-[480px]"
        header={
          <DrawerHeader
            title="Registrar Falta Disciplinaria"
            kicker="KÁRDEX ESCOLAR"
            onClose={() => setIsRecordDrawerOpen(false)}
            variant="default"
          />
        }
      >
        <form onSubmit={handleCreateRecord} className="p-6 flex flex-col gap-4 text-xs font-sans">
          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Estudiante *
            </label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary"
              required
            >
              <option value="">Seleccione estudiante...</option>
              {enrolledStudents.map((en) => {
                const s = en.student || en;
                const cName = en.classroom?.name || '';
                return (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} (RUDE: {s.rudeCode || 'S/R'}) {cName ? `— ${cName}` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
                Tipo de Falta *
              </label>
              <select
                value={faultType}
                onChange={(e) =>
                  setFaultType(e.target.value as DisciplinaryFaultType)
                }
                className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary"
              >
                <option value="LEVE">LEVE</option>
                <option value="GRAVE">GRAVE</option>
                <option value="MUY_GRAVE">MUY GRAVE</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
                Fecha del Hecho *
              </label>
              <input
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary font-mono"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Descripción de la Falta *
            </label>
            <textarea
              rows={4}
              value={faultDescription}
              onChange={(e) => setFaultDescription(e.target.value)}
              placeholder="Describa objetivamente los hechos acontecidos..."
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Acción Reparatoria / Sanción Pedagógica
            </label>
            <textarea
              rows={2}
              value={reparatoryAction}
              onChange={(e) => setReparatoryAction(e.target.value)}
              placeholder="Ej. Limpieza comunitaria de biblioteca, trabajo de investigación, etc."
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary"
            />
          </div>

          <div className="pt-4 border-t border-uecg-line flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsRecordDrawerOpen(false)}
              className="px-4 py-2 border border-uecg-line text-xs font-bold uppercase tracking-wider text-uecg-black hover:bg-uecg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingRecord}
              className="px-4 py-2 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{submittingRecord ? 'Guardando...' : 'Asentar Falta'}</span>
            </button>
          </div>
        </form>
      </DrawerShell>

      {/* DRAWER: EMITIR CITACIÓN A PADRES */}
      <DrawerShell
        isOpen={isCitationDrawerOpen}
        onClose={() => setIsCitationDrawerOpen(false)}
        maxWidth="max-w-[500px]"
        header={
          <DrawerHeader
            title="Emitir Citación Digital a Tutor"
            kicker="REGENCIA & DIRECCIÓN"
            onClose={() => setIsCitationDrawerOpen(false)}
            variant="danger"
          />
        }
      >
        <form onSubmit={handleCreateCitation} className="p-6 flex flex-col gap-4 text-xs font-sans">
          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Estudiante *
            </label>
            <select
              value={citationStudentId}
              onChange={(e) => {
                const sId = e.target.value;
                setCitationStudentId(sId);
                // Preseleccionar tutor si existe
                const match = enrolledStudents.find(
                  (en) => (en.student?.id || en.studentId) === sId
                );
                const gId = match?.student?.guardians?.[0]?.guardianId || '';
                setCitationGuardianId(gId);
              }}
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-red"
              required
            >
              <option value="">Seleccione estudiante...</option>
              {enrolledStudents.map((en) => {
                const s = en.student || en;
                const cName = en.classroom?.name || '';
                return (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} (RUDE: {s.rudeCode || 'S/R'}) {cName ? `— ${cName}` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Apoderado / Tutor Destinatario *
            </label>
            <select
              value={citationGuardianId}
              onChange={(e) => setCitationGuardianId(e.target.value)}
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-red"
              required
            >
              <option value="">Seleccione apoderado...</option>
              {selectedStudentForCitation?.student?.guardians?.map((gPivot: any) => {
                const g = gPivot.guardian || gPivot;
                const u = g.user || {};
                return (
                  <option key={g.id || gPivot.guardianId} value={g.id || gPivot.guardianId}>
                    {u.firstName || g.names} {u.lastName || g.lastNamePaterno} ({gPivot.relationship || 'Tutor'})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
                Motivo *
              </label>
              <select
                value={citationReason}
                onChange={(e) =>
                  setCitationReason(e.target.value as CitationReason)
                }
                className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-red"
              >
                <option value="DISCIPLINARY_FAULT">Falta Disciplinaria</option>
                <option value="ACADEMIC_PERFORMANCE">Rendimiento Académico</option>
                <option value="UNJUSTIFIED_ABSENCES">Inasistencias Reiteradas</option>
                <option value="URGENT_ADMINISTRATIVE">Trámite Administrativo</option>
                <option value="OTHER">Otro Motivo</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
                Fecha y Hora de la Cita *
              </label>
              <input
                type="datetime-local"
                value={citationDate}
                onChange={(e) => setCitationDate(e.target.value)}
                className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-red font-mono"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Lugar de la Cita
            </label>
            <input
              type="text"
              value={citationLocation}
              onChange={(e) => setCitationLocation(e.target.value)}
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-red"
            />
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Detalle y Justificación de la Citación *
            </label>
            <textarea
              rows={4}
              value={citationDetail}
              onChange={(e) => setCitationDetail(e.target.value)}
              placeholder="Explique el motivo puntual para conocimiento del padre..."
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-red"
              required
            />
          </div>

          <div className="p-3 bg-red-50 border border-red-200 text-[11px] text-red-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p>
              Al emitir la citación, se generará un código correlativo oficial y
              se enviará una notificación Push inmediata al teléfono del tutor
              con opción de acuse digital.
            </p>
          </div>

          <div className="pt-4 border-t border-uecg-line flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsCitationDrawerOpen(false)}
              className="px-4 py-2 border border-uecg-line text-xs font-bold uppercase tracking-wider text-uecg-black hover:bg-uecg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingCitation}
              className="px-4 py-2 bg-uecg-red hover:bg-uecg-red/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{submittingCitation ? 'Emitiendo...' : 'Emitir Citación'}</span>
            </button>
          </div>
        </form>
      </DrawerShell>

      {/* MODAL / DRAWER: REDACTAR ACTA DE COMPROMISO TRAS REUNIÓN */}
      <DrawerShell
        isOpen={!!selectedCitationForResolve}
        onClose={() => setSelectedCitationForResolve(null)}
        maxWidth="max-w-[540px]"
        header={
          <DrawerHeader
            title={`Acta de Compromiso: ${selectedCitationForResolve?.serialNumber}`}
            kicker="CONCLUSIÓN DE AUDIENCIA"
            onClose={() => setSelectedCitationForResolve(null)}
            variant="blue"
          />
        }
      >
        <form onSubmit={handleResolveCitation} className="p-6 flex flex-col gap-4 text-xs font-sans">
          <div className="p-3 bg-uecg-surface border border-uecg-line flex flex-col gap-1">
            <div className="font-bold text-uecg-black">
              Estudiante: {selectedCitationForResolve?.student?.firstName}{' '}
              {selectedCitationForResolve?.student?.lastName}
            </div>
            <div className="text-uecg-secondary">
              Tutor:{' '}
              {selectedCitationForResolve?.guardian?.user?.firstName}{' '}
              {selectedCitationForResolve?.guardian?.user?.lastName}
            </div>
            <div className="text-uecg-secondary">
              Motivo: {selectedCitationForResolve?.reason}
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Resultado de la Reunión *
            </label>
            <select
              value={resolveStatus}
              onChange={(e) => setResolveStatus(e.target.value as CitationStatus)}
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary"
            >
              <option value="RESOLVED">
                🔵 REUNIÓN CONCRETADA Y ACTA SUSCRITA
              </option>
              <option value="NO_SHOW">🔴 APODERADO NO SE PRESENTÓ</option>
              <option value="CANCELLED">⚪ CITACIÓN CANCELADA</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-[11px] mb-1">
              Acta de Conclusiones y Compromisos Asumidos *
            </label>
            <textarea
              rows={8}
              value={meetingMinutes}
              onChange={(e) => setMeetingMinutes(e.target.value)}
              placeholder="Redacte los acuerdos suscritos entre regencia/dirección y el tutor. Especifique compromisos del alumno y del hogar..."
              className="w-full border border-uecg-line p-2 text-xs bg-white focus:outline-none focus:border-uecg-primary font-sans leading-relaxed"
              required
            />
          </div>

          <div className="pt-4 border-t border-uecg-line flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedCitationForResolve(null)}
              className="px-4 py-2 border border-uecg-line text-xs font-bold uppercase tracking-wider text-uecg-black hover:bg-uecg-surface"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={submittingResolution}
              className="px-4 py-2 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {submittingResolution ? 'Guardando...' : 'Guardar y Archivar Acta'}
              </span>
            </button>
          </div>
        </form>
      </DrawerShell>
    </div>
  );
}
