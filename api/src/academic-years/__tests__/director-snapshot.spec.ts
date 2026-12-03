import { directorNameFor, keepOutgoingDirectorOnClosedYears } from '../director-snapshot';

describe('Director que firma las planillas de cada gestión', () => {
  it('una gestión cerrada usa al director de su cierre aunque hoy sea otro', () => {
    expect(directorNameFor({ status: 'CLOSED', directorName: 'Lic. 2026' }, 'Lic. 2027')).toBe('Lic. 2026');
  });

  it('una gestión abierta usa al director actual', () => {
    expect(directorNameFor({ status: 'ACTIVE', directorName: null }, 'Lic. Actual')).toBe('Lic. Actual');
  });

  it('una gestión cerrada antes de guardarse el nombre cae al actual', () => {
    expect(directorNameFor({ status: 'CLOSED', directorName: null }, 'Lic. Actual')).toBe('Lic. Actual');
  });

  it('sin director (vacante) no imprime nombre', () => {
    expect(directorNameFor({ status: 'ACTIVE' }, null)).toBeNull();
  });

  it('antes de cambiar el titular, las gestiones cerradas sin nombre se quedan con el saliente', async () => {
    const tx = {
      institution: { findFirst: jest.fn().mockResolvedValue({ director: { fullName: 'Lic. Saliente' } }) },
      academicYear: { updateMany: jest.fn() },
    };
    await keepOutgoingDirectorOnClosedYears(tx as never);
    expect(tx.academicYear.updateMany).toHaveBeenCalledWith({
      where: { status: 'CLOSED', directorName: null },
      data: { directorName: 'Lic. Saliente' },
    });
  });

  it('con el cargo vacante no toca nada', async () => {
    const tx = {
      institution: { findFirst: jest.fn().mockResolvedValue({ director: null }) },
      academicYear: { updateMany: jest.fn() },
    };
    await keepOutgoingDirectorOnClosedYears(tx as never);
    expect(tx.academicYear.updateMany).not.toHaveBeenCalled();
  });
});
