import { AttendanceMethod, AttendanceStatus, type Shift } from '../../prisma/generated/client';

/** Margen tras terminar la clase antes de reclamar la asistencia. */
export const ATTENDANCE_GRACE_MINUTES = 15;

/**
 * Registros que prueban que el docente pasó lista. El cierre automático del turno
 * y las licencias aprobadas también crean registros, sin que nadie la haya pasado.
 */
export const TAKEN_BY_TEACHER = {
  method: { not: AttendanceMethod.SYSTEM_AUTO },
  status: { not: AttendanceStatus.EXCUSED },
};

interface BlockSlot {
  dayOfWeek: number;
  classroomId: string;
  teacherAssignmentId: string;
  classPeriod: { id: string; shift: Shift };
}

/**
 * Une los periodos seguidos de la misma materia y curso: la asistencia se toma
 * una vez por bloque. El recreo no lo corta; otra materia en medio, sí.
 * `periods`: los periodos lectivos activos, ordenados por `order`.
 */
export function groupBlocks<S extends BlockSlot>(slots: S[], periods: { id: string; shift: Shift }[]): S[][] {
  const position = new Map<string, number>();
  const perShift = new Map<Shift, number>();
  for (const p of periods) {
    const n = perShift.get(p.shift) ?? 0;
    position.set(p.id, n);
    perShift.set(p.shift, n + 1);
  }
  const at = (slot: S) => position.get(slot.classPeriod.id) ?? -1;

  const blocks: S[][] = [];
  const open = new Map<string, S[]>();
  for (const slot of [...slots].sort((a, b) => at(a) - at(b))) {
    const key = `${slot.dayOfWeek}|${slot.classroomId}|${slot.teacherAssignmentId}|${slot.classPeriod.shift}`;
    const block = open.get(key);
    if (block && at(block[block.length - 1]) === at(slot) - 1) {
      block.push(slot);
      continue;
    }
    const started = [slot];
    blocks.push(started);
    open.set(key, started);
  }
  return blocks;
}

/** «1er Periodo» o «1er Periodo a 4to Periodo». */
export function blockPeriodName(block: { classPeriod: { name: string } }[]): string {
  const first = block[0].classPeriod.name;
  return block.length === 1 ? first : `${first} a ${block[block.length - 1].classPeriod.name}`;
}
