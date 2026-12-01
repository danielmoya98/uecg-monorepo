import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateEnrollmentDto } from '../dto/create-enrollment.dto';

const base = {
  classroomId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  enrollmentType: 'NUEVO',
  documentType: 'CI',
  names: 'Ana',
  lastNamePaterno: 'Rojas',
  gender: 'FEMENINO',
  birthDate: '2015-05-10',
  birthCountry: 'BOLIVIA',
};
const fieldsWithErrors = (extra: Record<string, unknown>) =>
  validateSync(plainToInstance(CreateEnrollmentDto, { ...base, ...extra })).map((e) => e.property);

describe('CreateEnrollmentDto · CI y fecha de nacimiento', () => {
  it('acepta CI con complemento y extensión, o sin CI', () => {
    expect(fieldsWithErrors({ ci: '1234567-1A LP' })).not.toContain('ci');
    expect(fieldsWithErrors({ ci: '' })).not.toContain('ci');
    expect(fieldsWithErrors({})).not.toContain('ci');
  });

  it('rechaza CI con símbolos o marcado', () => {
    expect(fieldsWithErrors({ ci: '<b>x' })).toContain('ci');
    expect(fieldsWithErrors({ ci: '12' })).toContain('ci');
  });

  it('rechaza una fecha de nacimiento que no es fecha', () => {
    expect(fieldsWithErrors({ birthDate: 'no-es-fecha' })).toContain('birthDate');
  });
});
