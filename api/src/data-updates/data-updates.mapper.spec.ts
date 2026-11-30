import {
  buildCurrentSnapshot,
  computeDiff,
  toStoredPatch,
} from './data-updates.mapper';

const enc = { decrypt: (v: string | null) => (v ? v.replace(/^enc:/, '') : null) };

const student = {
  names: 'ABIGAIL',
  lastNamePaterno: 'FLORES',
  lastNameMaterno: null,
  ci: 'enc:10582105',
  complement: null,
  birthDate: new Date('2018-02-02T00:00:00.000Z'),
  gender: 'FEMENINO',
  birthDepartment: 'COCHABAMBA',
  guardians: [
    {
      relationship: 'MADRE',
      guardian: {
        names: 'ROSA',
        lastNamePaterno: 'FLORES',
        lastNameMaterno: null,
        ci: 'enc:4455667',
        phone: 'enc:70011122',
        occupation: 'COMERCIANTE',
      },
    },
  ],
};
const rude = {
  department: 'COCHABAMBA',
  zone: 'VILLA SAN JOSE',
  street: 'enc:AV. AMERICA',
  houseNumber: '12',
  cellphone: 'enc:70011122',
  phone: null,
  nativeLanguage: 'CASTELLANO',
  water: true,
  electricity: true,
  sewage: false,
};

const snapshot = () => buildCurrentSnapshot(student, rude, enc);

describe('data-updates.mapper', () => {
  describe('buildCurrentSnapshot', () => {
    it('descifra, normaliza fechas y convierte booleanos a SI/NO', () => {
      const { fields, guardians } = snapshot();
      expect(fields.ci).toBe('10582105');
      expect(fields.street).toBe('AV. AMERICA');
      expect(fields.birthDate).toBe('2018-02-02');
      expect(fields.water).toBe('SI');
      expect(fields.sewage).toBe('NO');
      expect(fields.lastNameMaterno).toBe('');
      expect(guardians[0].ci).toBe('4455667');
      expect(guardians[0].phone).toBe('70011122');
    });
  });

  describe('computeDiff', () => {
    it('sin cambios: el formulario devuelto tal cual no genera diferencias', () => {
      const snap = snapshot();
      const diff = computeDiff(snap, { ...snap.fields, guardians: snap.guardians });
      expect(diff.total).toBe(0);
      expect(diff.errors).toEqual([]);
    });

    it('ignora mayúsculas, espacios y campos ausentes', () => {
      const diff = computeDiff(snapshot(), { names: ' abigail ', zone: 'villa  san jose' });
      expect(diff.total).toBe(0);
    });

    it('detecta solo los campos modificados', () => {
      const diff = computeDiff(snapshot(), { zone: 'VILLA NUEVA', cellphone: '71234567', names: 'ABIGAIL' });
      expect(diff.changes.map((c) => c.key)).toEqual(['zone', 'cellphone']);
      expect(diff.changes[0]).toMatchObject({ from: 'VILLA SAN JOSE', to: 'VILLA NUEVA' });
      expect(diff.patch).toEqual({ zone: 'VILLA NUEVA', cellphone: '71234567' });
    });

    it('vaciar un campo con dato NO es un cambio (el formulario no borra datos)', () => {
      const diff = computeDiff(snapshot(), { names: '', street: '', zone: 'OTRA' });
      expect(diff.changes.map((c) => c.key)).toEqual(['zone']);
    });

    it('completar un campo antes vacío sí es un cambio, con origen nulo', () => {
      const diff = computeDiff(snapshot(), { lastNameMaterno: 'QUISPE', phone: '4112233' });
      expect(diff.changes).toEqual([
        expect.objectContaining({ key: 'lastNameMaterno', from: null, to: 'QUISPE' }),
        expect.objectContaining({ key: 'phone', from: null, to: '4112233' }),
      ]);
    });

    it('booleanos: acepta SI/NO y los muestra como SÍ/NO', () => {
      const diff = computeDiff(snapshot(), { sewage: 'SI', water: 'SI' });
      expect(diff.changes).toHaveLength(1);
      expect(diff.changes[0]).toMatchObject({ key: 'sewage', from: 'NO', to: 'SÍ' });
    });

    it('género: acepta M/F y compara contra el enum real', () => {
      expect(computeDiff(snapshot(), { gender: 'F' }).total).toBe(0);
      expect(computeDiff(snapshot(), { gender: 'M' }).patch).toEqual({ gender: 'MASCULINO' });
      expect(computeDiff(snapshot(), { gender: 'X' }).errors).toHaveLength(1);
    });

    it('valida formato: fecha, CI y teléfono', () => {
      expect(computeDiff(snapshot(), { birthDate: '31/12/2018' }).errors).toHaveLength(1);
      expect(computeDiff(snapshot(), { birthDate: '2999-01-01' }).errors).toHaveLength(1);
      expect(computeDiff(snapshot(), { ci: '12' }).errors).toHaveLength(1);
      expect(computeDiff(snapshot(), { cellphone: 'abc' }).errors).toHaveLength(1);
      expect(computeDiff(snapshot(), { birthDate: '2018-03-03' }).total).toBe(1);
    });

    it('ignora campos fuera del catálogo y tipos raros', () => {
      const diff = computeDiff(snapshot(), { ciHash: 'x', rudeCode: '123', zone: { a: 1 } });
      expect(diff.total).toBe(0);
    });

    it('cubre todo el RUDE: casillas, listas y textos "especifique"', () => {
      const diff = computeDiff(snapshot(), {
        hasDisability: true,
        disabilityType: 'VISUAL',
        abandonReasons: ['viaje', 'OTRA'],
        abandonOther: 'cambio de domicilio',
        frequentLanguages: 'castellano, quechua',
      });
      expect(diff.patch).toMatchObject({
        hasDisability: 'SI',
        disabilityType: 'VISUAL',
        abandonReasons: 'VIAJE, OTRA',
        abandonOther: 'cambio de domicilio',
        frequentLanguages: 'CASTELLANO, QUECHUA',
      });
      expect(diff.changes.find((c) => c.key === 'hasDisability')?.section).toBe('special');
    });

    it('una lista en otro orden no cuenta como cambio', () => {
      const current = snapshot();
      current.fields.internetAccess = 'VIVIENDA, CELULAR';
      expect(computeDiff(current, { internetAccess: ['CELULAR', 'VIVIENDA'] }).total).toBe(0);
    });

    describe('tutores', () => {
      it('empareja por C.I. y reporta solo los campos que cambian', () => {
        const diff = computeDiff(snapshot(), {
          guardians: [{ relationship: 'MADRE', names: 'ROSA', lastNamePaterno: 'FLORES', ci: '4455667', phone: '71112223', occupation: 'comerciante' }],
        });
        expect(diff.guardians).toHaveLength(1);
        expect(diff.guardians[0].kind).toBe('changed');
        expect(diff.guardians[0].changes.map((c) => c.key)).toEqual(['phone']);
        expect(diff.guardians[0].apply).toEqual({ ci: '4455667', phone: '71112223' });
        expect(diff.total).toBe(1);
      });

      it('un C.I. nuevo es un tutor nuevo (el anterior no se elimina)', () => {
        const diff = computeDiff(snapshot(), {
          guardians: [{ relationship: 'PADRE', names: 'JUAN', lastNamePaterno: 'PEREZ', ci: '9988776', phone: '', occupation: '' }],
        });
        expect(diff.guardians).toHaveLength(1);
        expect(diff.guardians[0]).toMatchObject({ kind: 'added', ci: '9988776' });
        expect(diff.guardians[0].apply).toMatchObject({ names: 'JUAN', relationship: 'PADRE' });
      });

      it('ignora la fila vacía de la plantilla', () => {
        const diff = computeDiff(snapshot(), {
          guardians: [{ relationship: 'PADRE', names: '', lastNamePaterno: '', lastNameMaterno: '', ci: '', phone: '', occupation: '' }],
        });
        expect(diff.total).toBe(0);
        expect(diff.errors).toEqual([]);
      });

      it('exige C.I. y nombres, y detecta C.I. repetidos', () => {
        expect(computeDiff(snapshot(), { guardians: [{ names: 'ANA', ci: '' }] }).errors).toHaveLength(1);
        expect(computeDiff(snapshot(), { guardians: [{ names: '', ci: '1234567' }] }).errors).toHaveLength(1);
        const dup = computeDiff(snapshot(), {
          guardians: [
            { names: 'A', ci: '1234567' },
            { names: 'B', ci: '1234567' },
          ],
        });
        expect(dup.errors).toHaveLength(1);
      });
    });

    it('toStoredPatch guarda solo lo modificado y es idempotente al recalcular', () => {
      const first = computeDiff(snapshot(), { zone: 'NUEVA', guardians: [{ names: 'ROSA', ci: '4455667', phone: '71112223' }] });
      const stored = toStoredPatch(first);
      expect(stored).toEqual({ zone: 'NUEVA', guardians: [{ ci: '4455667', phone: '71112223' }] });

      const again = computeDiff(snapshot(), stored);
      expect(again.total).toBe(first.total);
      expect(again.patch).toEqual(first.patch);
    });

    it('si el expediente ya coincide con lo propuesto, el cambio desaparece', () => {
      const stored = toStoredPatch(computeDiff(snapshot(), { zone: 'NUEVA' }));
      const edited = buildCurrentSnapshot(student, { ...rude, zone: 'NUEVA' }, enc);
      expect(computeDiff(edited, stored).total).toBe(0);
    });
  });
});
