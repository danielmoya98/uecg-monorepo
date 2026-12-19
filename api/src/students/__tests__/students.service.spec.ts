import { Test, TestingModule } from '@nestjs/testing';
import { StudentsService } from '../students.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/services/encryption.service';
import { BadRequestException, ConflictException } from '@nestjs/common';
import * as xlsx from 'xlsx';

jest.mock('xlsx', () => ({
  read: jest.fn(() => ({
    SheetNames: ['Sheet1'],
    Sheets: { Sheet1: {} },
  })),
  utils: {
    sheet_to_json: jest.fn(),
  },
}));

describe('StudentsService - Pruebas Unitarias', () => {
  let service: StudentsService;

  const mockPrisma = {
    $transaction: jest.fn((cb) => cb(mockPrisma)),
    $queryRaw: jest.fn(),
    enrollment: {
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    classroom: {
      findUnique: jest.fn(),
    },
    student: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    guardian: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    studentGuardian: {
      upsert: jest.fn(),
    },
    academicYear: {
      findFirst: jest.fn(),
      // La importación verifica la gestión: por defecto, abierta.
      findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', year: 2026 }),
    },
    rudeRecord: {
      create: jest.fn(),
    },
  };

  const mockEncryptionService = {
    generateCiIndex: jest.fn((val) => `hash_${val}`),
    encrypt: jest.fn((val) => `encrypted_${val}`),
    decrypt: jest.fn((val) => (val ? val.replace('encrypted_', '') : val)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EncryptionService, useValue: mockEncryptionService },
      ],
    }).compile();

    service = module.get<StudentsService>(StudentsService);

    jest.clearAllMocks();
  });

  describe('registerFullRude (Registro Completo RUDE)', () => {
    const validDto = {
      classroomId: 'classroom-1',
      academicYearId: 'year-2026',
      enrollmentType: 'NUEVO' as const,
      names: 'Carlos',
      lastNamePaterno: 'Salazar',
      lastNameMaterno: 'Miranda',
      birthDate: '2012-04-15',
      gender: 'MASCULINO' as const,
      birthCountry: 'BOLIVIA',
      documentType: 'CI',
      ci: '8765432',
      guardians: [
        {
          relationship: 'MADRE',
          ci: '2345678',
          lastNamePaterno: 'Gomez',
          names: 'Maria',
          phone: '67890123',
        },
      ],
      rudeData: {
        department: 'LA_PAZ',
        province: 'Murillo',
        municipality: 'La Paz',
        street: 'Calle 15',
        cellphone: '71234567',
        transportType: 'A pie',
        transportTime: '15 minutos',
        livesWith: 'PADRE Y MADRE',
        nativeLanguage: 'Castellano',
      },
    };

    it('debe lanzar BadRequestException si el curso no existe', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]); // curso no existe

      await expect(service.registerFullRude(validDto)).rejects.toThrow(
        new BadRequestException('El curso no existe'),
      );
    });

    it('debe lanzar ConflictException si el curso ha alcanzado el límite de cupos', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'classroom-1', capacity: 35, grade: 'Primero', section: 'A', academic_year_id: 'year-2026' },
      ]);
      mockPrisma.enrollment.count.mockResolvedValue(35); // cupos llenos

      await expect(service.registerFullRude(validDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('debe lanzar ConflictException si el estudiante ya está inscrito en la gestión', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'classroom-1', capacity: 35, grade: 'Primero', section: 'A', academic_year_id: 'year-2026' },
      ]);
      mockPrisma.enrollment.count.mockResolvedValue(20);
      mockPrisma.student.findUnique.mockResolvedValue({ id: 'student-1' });
      mockPrisma.student.update.mockResolvedValue({ id: 'student-1' });
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'enroll-99' }); // ya inscrito

      await expect(service.registerFullRude(validDto)).rejects.toThrow(
        new ConflictException(
          'Este estudiante ya se encuentra inscrito en la gestión actual.',
        ),
      );
    });

    it('reinscripción: actualiza al estudiante y al tutor existentes sin borrar con campos vacíos', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'classroom-1', capacity: 35, grade: 'Primero', section: 'A', academic_year_id: 'year-2026' },
      ]);
      mockPrisma.enrollment.count.mockResolvedValue(20);
      mockPrisma.student.findUnique.mockResolvedValue({ id: 'student-1', rudeCode: 'OLD123' });
      mockPrisma.student.update.mockResolvedValue({ id: 'student-1' });
      mockPrisma.enrollment.findUnique.mockResolvedValue(null);
      mockPrisma.guardian.findUnique.mockResolvedValue({ id: 'guardian-1' });
      mockPrisma.guardian.update.mockResolvedValue({ id: 'guardian-1' });
      mockPrisma.studentGuardian.upsert.mockResolvedValue({});
      mockPrisma.enrollment.create.mockResolvedValue({ id: 'enroll-2' });
      mockPrisma.rudeRecord.create.mockResolvedValue({});

      await service.registerFullRude({
        ...validDto,
        certOficialia: '',
        birthLocality: 'SUCRE',
        guardians: [{ ...validDto.guardians[0], occupation: '' }],
      } as any);

      expect(mockPrisma.student.create).not.toHaveBeenCalled();
      const studentData = mockPrisma.student.update.mock.calls[0][0].data;
      expect(studentData).toMatchObject({ names: 'Carlos', birthLocality: 'SUCRE', rudeCode: 'OLD123' });
      expect(studentData).not.toHaveProperty('certOficialia');
      const guardianData = mockPrisma.guardian.update.mock.calls[0][0].data;
      expect(guardianData).toMatchObject({ names: 'Maria' });
      expect(guardianData).not.toHaveProperty('occupation');
      expect(mockPrisma.guardian.create).not.toHaveBeenCalled();
    });

    it('debe registrar el estudiante, tutores, matrícula y RUDE correctamente', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'classroom-1', capacity: 35, grade: 'Primero', section: 'A', academic_year_id: 'year-2026' },
      ]);
      mockPrisma.enrollment.count.mockResolvedValue(20);
      mockPrisma.student.findUnique.mockResolvedValue(null); // nuevo estudiante
      mockPrisma.student.create.mockResolvedValue({ id: 'student-123' });
      mockPrisma.enrollment.findUnique.mockResolvedValue(null);
      mockPrisma.guardian.findUnique.mockResolvedValue(null);
      mockPrisma.guardian.create.mockResolvedValue({ id: 'guardian-456' });
      mockPrisma.studentGuardian.upsert.mockResolvedValue({});
      mockPrisma.enrollment.create.mockResolvedValue({ id: 'enroll-789' });
      mockPrisma.rudeRecord.create.mockResolvedValue({});

      const result = await service.registerFullRude(validDto);

      expect(result).toEqual({
        message: 'Inscripción y Formulario RUDE procesados con éxito',
        studentId: 'student-123',
        enrollmentId: 'enroll-789',
      });

      expect(mockPrisma.student.create).toHaveBeenCalled();
      expect(mockPrisma.guardian.create).toHaveBeenCalled();
      expect(mockPrisma.enrollment.create).toHaveBeenCalled();
      expect(mockPrisma.rudeRecord.create).toHaveBeenCalled();
    });
  });

  describe('importStudentsFromExcel (Importación por Excel)', () => {
    const mockFile = {
      buffer: Buffer.from('mockexceldata'),
    } as Express.Multer.File;

    it('debe lanzar BadRequestException si el archivo no se proporciona', async () => {
      await expect(
        service.importStudentsFromExcel(
          null as unknown as Express.Multer.File,
          'year-1',
          'INSCRITO',
          'class-1',
        ),
      ).rejects.toThrow(
        new BadRequestException('No se proporcionó ningún archivo'),
      );
    });

    it('debe lanzar BadRequestException si el classroomId no se proporciona', async () => {
      await expect(
        service.importStudentsFromExcel(
          mockFile,
          'year-1',
          'INSCRITO',
          null as unknown as string,
        ),
      ).rejects.toThrow(
        new BadRequestException('Debe seleccionar un curso destino'),
      );
    });

    it('debe lanzar BadRequestException si el Excel está vacío', async () => {
      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce([]); // vacío

      await expect(
        service.importStudentsFromExcel(
          mockFile,
          'year-1',
          'INSCRITO',
          'class-1',
        ),
      ).rejects.toThrow(new BadRequestException('El archivo Excel está vacío'));
    });

    it('rechaza importar a una gestión cerrada', async () => {
      mockPrisma.academicYear.findUnique.mockResolvedValueOnce({ status: 'CLOSED', year: 2027 });
      await expect(
        service.importStudentsFromExcel(mockFile, 'year-2027', 'INSCRITO', 'class-1'),
      ).rejects.toThrow('La gestión 2027 está cerrada: no se pueden importar inscripciones.');
    });

    it('no inscribe a otra persona si el CI ya pertenece a un estudiante con otro nombre', async () => {
      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce([
        {
          CI_Estudiante: '9988776',
          Nombres: 'Pedro',
          Apellido_Paterno: 'Mamani',
          Fecha_Nacimiento: '2014-06-20',
          Genero: 'M',
          CI_Tutor: '1122334',
          Nombres_Tutor: 'Javier Mamani',
        },
      ]);
      mockPrisma.student.findUnique.mockResolvedValueOnce({
        id: 'student-1',
        names: 'LUCIA',
        lastNamePaterno: 'QUISPE',
      });

      const result = await service.importStudentsFromExcel(
        mockFile,
        'year-2026',
        'INSCRITO',
        'class-1',
      );

      expect(result.successCount).toBe(0);
      expect(result.errors[0]).toContain('El CI ya pertenece a LUCIA QUISPE, no a PEDRO MAMANI');
      expect(mockPrisma.enrollment.create).not.toHaveBeenCalled();
    });

    it('debe procesar e importar estudiantes exitosamente desde el Excel', async () => {
      const mockRows = [
        {
          CI_Estudiante: '9988776',
          Nombres: 'Pedro',
          Apellido_Paterno: 'Mamani',
          Apellido_Materno: 'Chavez',
          Fecha_Nacimiento: '2014-06-20',
          Genero: 'M',
          RUDE: '8073014520260012',
          CI_Tutor: '1122334',
          Nombres_Tutor: 'Javier Mamani',
          Celular_Tutor: '76543210',
          Parentesco: 'PADRE',
        },
      ];

      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce(mockRows);

      mockPrisma.student.findUnique.mockResolvedValue(null);
      mockPrisma.student.create.mockResolvedValue({ id: 'student-99' });
      mockPrisma.guardian.findUnique.mockResolvedValue(null);
      mockPrisma.guardian.create.mockResolvedValue({ id: 'guardian-99' });
      mockPrisma.studentGuardian.upsert.mockResolvedValue({});

      // Bloqueo de cupo de aula destino
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'class-1', capacity: 30, grade: 'Primero', section: 'A', academic_year_id: 'year-2026' },
      ]);
      mockPrisma.enrollment.count.mockResolvedValue(10);
      mockPrisma.enrollment.findUnique.mockResolvedValue(null);
      mockPrisma.enrollment.create.mockResolvedValue({ id: 'enroll-99' });
      mockPrisma.rudeRecord.create.mockResolvedValue({});

      const result = await service.importStudentsFromExcel(
        mockFile,
        'year-2026',
        'INSCRITO',
        'class-1',
      );

      expect(result.successCount).toBe(1);
      expect(result.errorCount).toBe(0);
      expect(result.errors.length).toBe(0);
      expect(result.pendingRudeCount).toBe(1);
      expect(mockPrisma.enrollment.create.mock.calls[0][0].data).toMatchObject({
        status: 'INSCRITO',
        enrollmentType: 'NUEVO',
      });
      expect(mockPrisma.student.create.mock.calls[0][0].data.birthDate).toEqual(
        new Date('2014-06-20T00:00:00.000Z'),
      );
      expect(mockPrisma.student.create).toHaveBeenCalled();
      expect(mockPrisma.guardian.create).toHaveBeenCalled();
      expect(mockPrisma.enrollment.create).toHaveBeenCalled();
    });

    it('la revisión previa marca cada fila y no guarda nada', async () => {
      const base = { CI: '1', Nombre: 'Ana', Fecha_Nacimiento: '2014-06-20', Sexo: 'F', CI_Tutor: '9', Tutor: 'Rosa' };
      const rows = [
        base, // ya inscrita
        { ...base, CI: '2', Nombre: 'Luis', Sexo: 'M' }, // ficha de otro año: pasa con aviso
        { ...base, CI: '2', Nombre: 'Luis', Sexo: 'M' }, // repetida
        { ...base, CI: '3', Nombre: 'Juan', Sexo: '' }, // falta un dato
        { ...base, CI: '4', Nombre: 'Eva' }, // sin cupo
      ];
      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce(rows).mockReturnValueOnce([Object.keys(base)]);
      mockPrisma.classroom.findUnique.mockResolvedValue({ capacity: 11, academicYearId: 'year-1' });
      mockPrisma.enrollment.count.mockResolvedValue(10);
      mockPrisma.student.findMany.mockResolvedValue([
        { ciHash: 'hash_1', rudeCode: null, names: 'ANA', lastNamePaterno: null, enrollments: [{ id: 'e' }] },
        { ciHash: 'hash_2', rudeCode: null, names: 'LUIS', lastNamePaterno: null, enrollments: [] },
      ]);

      const result = await service.previewImport(mockFile, 'year-1', 'REVISION_SIE', 'class-1');

      expect(result.mapping).toMatchObject({ CI_Estudiante: 'CI', Nombres: 'Nombre', Nombres_Tutor: 'Tutor' });
      expect(result).toMatchObject({ total: 5, errorCount: 4, warningCount: 1, freeSeats: 1 });
      expect(result.rows.map((r) => r.errors.join('|'))).toEqual([
        'Ya está inscrito en esta gestión',
        '',
        'El CI se repite: ya está en la fila 3',
        'Falta: Genero',
        'No queda cupo en el curso',
      ]);
      expect(mockPrisma.student.create).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('importa con la relación de columnas elegida', async () => {
      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce([{ Alumno: 'ANA' }]);
      const result = await service.importStudentsFromExcel(mockFile, 'year-1', 'INSCRITO', 'class-1', '{"Nombres":"Alumno"}');
      expect(result.errors[0]).toContain('Fila 2: Faltan datos obligatorios');
    });

    it('rechaza un estado de lote no permitido', async () => {
      await expect(
        service.importStudentsFromExcel(mockFile, 'year-1', 'RETIRADO', 'class-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('rechaza la fila sin fecha de nacimiento en vez de inventarla', async () => {
      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce([
        { CI_Estudiante: '1', Nombres: 'ANA', Genero: 'F', CI_Tutor: '2', Nombres_Tutor: 'ROSA' },
      ]);
      const result = await service.importStudentsFromExcel(mockFile, 'year-1', 'INSCRITO', 'class-1');
      expect(result.successCount).toBe(0);
      expect(result.errors[0]).toContain('Fecha_Nacimiento');
    });

    it('debe manejar errores en filas individuales del Excel e incluirlas en el reporte', async () => {
      const mockRows = [
        {
          CI_Estudiante: '9988776',
          // Nombres falta, lo que generará error en esta fila
          Apellido_Paterno: 'Mamani',
        },
      ];

      (xlsx.utils.sheet_to_json as any).mockReturnValueOnce(mockRows);

      const result = await service.importStudentsFromExcel(
        mockFile,
        'year-2026',
        'INSCRITO',
        'class-1',
      );

      expect(result.successCount).toBe(0);
      expect(result.errorCount).toBe(1);
      expect(result.errors[0]).toContain('Faltan datos obligatorios');
    });
  });
});
