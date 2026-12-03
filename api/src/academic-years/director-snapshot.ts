import { AcademicStatus, Prisma } from '../../prisma/generated/client';

type Tx = Prisma.TransactionClient;

/**
 * Las planillas de una gestión cerrada imprimen al director que la cerró, no al
 * de hoy. Antes de que cambie el titular, las gestiones cerradas que aún no lo
 * tienen guardado se quedan con el nombre del saliente.
 */
export async function keepOutgoingDirectorOnClosedYears(tx: Tx): Promise<void> {
  const institution = await tx.institution.findFirst({
    select: { director: { select: { fullName: true } } },
  });
  const name = institution?.director?.fullName;
  if (!name) return;
  await tx.academicYear.updateMany({
    where: { status: AcademicStatus.CLOSED, directorName: null },
    data: { directorName: name },
  });
}

/** Director que firma las planillas de una gestión: el de su cierre, o el actual si sigue abierta. */
export function directorNameFor(
  year: { status: string; directorName?: string | null } | null | undefined,
  currentDirectorName: string | null | undefined,
): string | null {
  if (year?.status === AcademicStatus.CLOSED && year.directorName) return year.directorName;
  return currentDirectorName ?? null;
}
