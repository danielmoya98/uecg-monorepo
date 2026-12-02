// Pruebas de integración REALES de la capa de datos de la app contra la API.
//
// Sin mocks: cada repositorio de la app habla con la API local (Postgres + Redis)
// usando sesiones reales de las cuentas it.<rol>@uecg.test. Incluye flujos entre
// roles (tutor → portero → tutor, docente → estudiante).
//
//   cd api && npx tsx scripts/seed-it-users.ts
//   cd mobile && flutter test integration_test/api_integration_test.dart -d windows \
//     --dart-define-from-file=integration_test/it_env.json
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/auth/data/auth_repository.dart';
import 'package:uecg_app/features/dashboard/data/models/departure_models.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/data/models/guardian_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/attendance_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/departures_mobile_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/discipline_mobile_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/grades_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/guardian_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/institution_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/portero_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_attendance_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_card_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_discipline_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_dashboard_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_grades_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_requests_repository.dart';
import 'package:uecg_app/features/notifications/data/repositories/notifications_repository.dart';
import 'package:uecg_app/features/timetables/data/repositories/timetables_repository.dart';
import 'package:dio/dio.dart';

import 'support/it_env.dart';

/// Lunes a viernes anterior a hoy (para justificar una falta pasada).
DateTime _lastWeekday() {
  var d = DateTime.now().subtract(const Duration(days: 1));
  while (d.weekday > 5) {
    d = d.subtract(const Duration(days: 1));
  }
  return DateTime(d.year, d.month, d.day);
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  late ItSession student;
  late ItSession guardian;
  late ItSession teacher;
  late ItSession porter;

  // Datos compartidos entre grupos.
  late String studentQrToken;
  late GuardianChildModel itChild;

  setUpAll(() async {
    ItEnv.ensureConfigured();
    await SecureStorageService.init();
    student = await ItSession.of('estudiante');
    guardian = await ItSession.of('padre');
    teacher = await ItSession.of('docente');
    porter = await ItSession.of('portero');
  });

  // ───────────────────────────────────────────────────────────────────────
  group('Autenticación', () {
    test('contraseña incorrecta devuelve un mensaje legible', () async {
      final repo = AuthRepository(dio: Dio(BaseOptions(baseUrl: ItEnv.apiUrl)));
      await expectLater(
        repo.login(ItEnv.email('portero'), '${ItEnv.password}-mal'),
        throwsA(predicate((e) => e.toString().contains('Credenciales incorrectas'))),
      );
    });

    test('login real del repositorio guarda la sesión y devuelve el rol', () async {
      final repo = AuthRepository(dio: Dio(BaseOptions(baseUrl: ItEnv.apiUrl)));
      Map<String, dynamic>? user;
      for (var i = 0; i < 3 && user == null; i++) {
        try {
          user = await repo.login(ItEnv.email('director'), ItEnv.password);
        } catch (e) {
          if (!e.toString().contains('Demasiados intentos')) rethrow;
          await Future<void>.delayed(const Duration(seconds: 62));
        }
      }
      expect(user?['role'], 'DIRECTOR');
      expect(await SecureStorageService.getToken(), isNotEmpty);
      await SecureStorageService.deleteToken();
    }, timeout: const Timeout(Duration(minutes: 4)));

    test('perfil y sesiones activas del usuario', () async {
      final profile = await porter.dio.get('/users/profile');
      expect(unwrap(profile.data)['email'], ItEnv.email('portero'));
      final sessions = await porter.dio.get('/auth/sessions');
      final list = (unwrap(sessions.data) as Map)['sessions'] as List;
      expect(list, isNotEmpty);
      expect(list.where((s) => s['isCurrent'] == true), hasLength(1));
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  group('Sesiones y vinculación web por QR', () {
    test('el docente autoriza un login web, ve la sesión nueva y la cierra', () async {
      final auth = AuthRepository(dio: teacher.dio);
      final web = Dio(BaseOptions(baseUrl: ItEnv.apiUrl));
      final challenge = unwrap((await web.post('/auth/qr-challenge')).data) as Map;
      final challengeId = (challenge['challengeId'] ?? challenge['id']).toString();
      // Solo quien creó el desafío puede consultarlo: la web guarda este token.
      final pollToken = challenge['pollToken'].toString();

      expect(await auth.authorizeWebQr(challengeId), isTrue);

      final status = unwrap((await web.post(
        '/auth/qr-challenge/$challengeId/status',
        data: {'pollToken': pollToken},
      )).data) as Map;
      expect(status['status'], 'AUTHORIZED');

      final sessions = await auth.getUserSessions();
      expect(sessions, isNotEmpty, reason: 'El modal de dispositivos debe listar las sesiones');
      final others = sessions.where((s) => s['isCurrent'] != true).toList();
      expect(others, isNotEmpty);
      final newest = others.reduce((a, b) => '${a['createdAt']}'.compareTo('${b['createdAt']}') >= 0 ? a : b);
      expect(await auth.revokeSession(newest['id'].toString()), isTrue);
      final after = await auth.getUserSessions();
      expect(after.map((s) => s['id']), isNot(contains(newest['id'])));
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  group('Estudiante', () {
    test('carnet digital con QR vigente', () async {
      final card = await StudentCardRepository(dio: student.dio).getMyCard();
      expect(card.hasQr, isTrue, reason: 'El seed activa el QR del alumno IT');
      expect(card.fullName, isNotEmpty);
      expect(card.level, 'SECUNDARIA');
      studentQrToken = card.token!;
    });

    test('boletín de notas', () async {
      final report = await GradesRepository(dio: student.dio).getMyGrades();
      expect(report.studentFullName, isNotEmpty);
      expect(report.trimesters, isNotEmpty);
      expect(report.subjects, isNotEmpty);
    });

    test('resumen de asistencia del mes', () async {
      final summary = await StudentAttendanceRepository(dio: student.dio).getMySummary();
      expect(summary.total, greaterThanOrEqualTo(0));
      expect(summary.present + summary.late + summary.absent + summary.excused, summary.total);
    });

    test('horario semanal y de hoy', () async {
      final repo = TimetablesRepository(dio: student.dio);
      final week = await repo.getMySchedule();
      expect(week, isNotEmpty, reason: 'El curso del alumno tiene horario cargado');
      await repo.getTodaySchedule();
    });

    test('registros disciplinarios propios', () async {
      final d = await StudentDisciplineRepository(dio: student.dio).getMyRecords();
      expect(d.total, d.records.length);
    });

    test('notificaciones', () async {
      final feed = await NotificationsRepository(dio: student.dio).fetch();
      expect(feed.unreadCount, greaterThanOrEqualTo(0));
    });

    test('un estudiante no puede operar la portería', () async {
      await expectLater(
        PorteroRepository(dio: student.dio).dailySummary(),
        throwsA(predicate((e) => !e.toString().contains('No se pudo cargar el resumen'))),
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  group('Tutor (padre)', () {
    late GuardianRepository repo;

    setUpAll(() async {
      repo = GuardianRepository(dio: guardian.dio);
      final card = await StudentCardRepository(dio: student.dio).getMyCard();
      final profile = await repo.getProfile();
      itChild = profile.children.firstWhere(
        (c) => card.fullName.toLowerCase().contains(c.firstName.toLowerCase()) && c.level == 'SECUNDARIA',
      );
    });

    test('perfil con hijos vinculados', () async {
      final profile = await repo.getProfile();
      expect(profile.children, isNotEmpty);
      expect(profile.children.map((c) => c.id), contains(itChild.id));
    });

    test('contacto de la institución y feriados', () async {
      final contact = await repo.getInstitutionContact();
      expect(contact?.name, isNotEmpty);
      await repo.getHolidays();
    });

    test('seguimiento del hijo: asistencia, disciplina, horario y notas', () async {
      final att = await repo.getAttendanceSummary(itChild.id);
      expect(att.total, greaterThanOrEqualTo(0));
      await repo.getDiscipline(itChild.id);
      final schedule = await repo.getChildSchedule(itChild.id);
      expect(schedule, isNotEmpty);
      final grades = await GradesRepository(dio: guardian.dio).getStudentGradesForGuardian(itChild.id);
      expect(grades.subjects, isNotEmpty);
    });

    test('no puede ver datos de un estudiante que no es su hijo', () async {
      await expectLater(
        repo.getAttendanceSummary('00000000-0000-4000-8000-000000000000'),
        throwsA(isA<Exception>()),
      );
    });

    test('citaciones', () async {
      final citations = await DisciplineMobileRepository(dio: guardian.dio).getMyCitations();
      expect(citations, isA<List>());
    });

    test('solicita una justificación y aparece como pendiente', () async {
      final day = _lastWeekday();
      final reason = '${ItEnv.mark} Cita médica de control';
      await repo.requestJustification(itChild.id, startDate: day, endDate: day, reason: reason);
      final list = await repo.getJustifications(itChild.id);
      final created = list.where((j) => j.reason == reason).toList();
      expect(created, isNotEmpty);
      expect(created.first.status, 'PENDING');
    });

    test('activa y desactiva el retiro autónomo (secundaria)', () async {
      final original = itChild.allowsAutonomousDeparture;
      expect(await repo.setAutonomousDeparture(itChild.id, !original), !original);
      expect(await repo.setAutonomousDeparture(itChild.id, original), original);
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  group('Docente', () {
    late String assignmentId;
    late String trimesterId;
    late String yearId;

    test('cursos asignados', () async {
      final courses = await TeacherDashboardRepository(dio: teacher.dio).getAssignedCourses();
      expect(courses, isNotEmpty, reason: 'El seed asigna materias al docente IT');
      expect(courses.first.level, 'SECUNDARIA');
      assignmentId = courses.first.id;
    });

    test('gestión actual con trimestres', () async {
      final year = await TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio).getCurrentYear();
      expect(year, isNotNull);
      expect(year!.trimesters, isNotEmpty);
      yearId = year.id;
      trimesterId = (year.trimesters.where((t) => t.isOpen).firstOrNull ?? year.trimesters.first).id;
    });

    test('planilla de notas con los alumnos del curso', () async {
      final sheet = await TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio).getSheet(assignmentId, trimesterId);
      expect(sheet.fromCache, isFalse);
      expect(sheet.rows, isNotEmpty);
      expect(sheet.rows.map((r) => r.studentId), contains(itChild.id));
    });

    test('guarda una nota y la lee de vuelta (o queda en cola si el trimestre está cerrado)', () async {
      final repo = TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio);
      final year = await repo.getCurrentYear();
      final trimester = year!.trimesters.firstWhere((t) => t.id == trimesterId);
      final sheet = await repo.getSheet(assignmentId, trimesterId);
      final row = sheet.rows.firstWhere((r) => r.studentId == itChild.id);
      // Valores válidos por dimensión (SER 0-10, SABER 0-45, HACER 0-40, AUTO 0-5).
      const values = {GradeField.ser: 8, GradeField.saber: 33, GradeField.hacer: 30, GradeField.auto: 4};
      final payload = {
        row.enrollmentId: {for (final f in row.scores.keys) f.apiKey: values[f]},
      };
      if (trimester.isOpen) {
        final saved = await repo.saveGrades(assignmentId: assignmentId, trimesterId: trimesterId, grades: payload, publish: false);
        expect(saved, isTrue, reason: 'Con trimestre abierto la API debe aceptar la planilla');
        final after = await repo.getSheet(assignmentId, trimesterId);
        final updated = after.rows.firstWhere((r) => r.studentId == itChild.id);
        expect(updated.scores[GradeField.saber], 33);
        expect(updated.scores[GradeField.auto], 4);
      } else {
        // Trimestre cerrado: la API rechaza con un motivo legible y nada queda en cola.
        await expectLater(
          repo.saveGrades(assignmentId: assignmentId, trimesterId: trimesterId, grades: payload, publish: false),
          throwsA(isA<Exception>()),
        );
        expect(await repo.pendingCount(), 0);
      }
    });

    test('solicita prórroga de notas y la cancela', () async {
      final repo = TeacherRequestsRepository(dio: teacher.dio);
      final reason = '${ItEnv.mark} Prueba de integración de prórroga';
      await repo.createExtensionRequest(trimesterId: trimesterId, reason: reason, teacherAssignmentId: assignmentId);
      var mine = await repo.listMine();
      final created = mine.firstWhere((r) => r.reason == reason);
      expect(created.status, 'PENDING');
      await repo.cancel(created.id);
      mine = await repo.listMine();
      expect(mine.firstWhere((r) => r.id == created.id).status, 'CANCELLED');
    });

    test('reporta una incidencia y el estudiante la ve en su historial', () async {
      final title = '${ItEnv.mark} Uso de celular en clase';
      await TeacherRequestsRepository(dio: teacher.dio).reportIncident(
        studentId: itChild.id,
        academicYearId: yearId,
        faultType: 'LEVE',
        title: title,
        description: 'Registro creado por la prueba de integración móvil.',
      );
      final records = await StudentDisciplineRepository(dio: student.dio).getMyRecords();
      expect(records.records.map((r) => r.title), contains(title));
    });

    test('agenda del día y configuración de asistencia', () async {
      final today = DateTime.now();
      final iso = PorteroRepository.isoDate(today);
      final blocks = await AttendanceRepository(dio: teacher.dio).getDailySchedule(iso);
      expect(blocks, isA<List>());
      await TimetablesRepository(dio: teacher.dio).getTodaySchedule();
      final settings = await InstitutionRepository(dio: teacher.dio).getAttendanceSettings();
      expect(settings, isNotNull);
    });
  });

  // ───────────────────────────────────────────────────────────────────────
  group('Portero', () {
    late PorteroRepository repo;
    late PorteroDailySummary before;

    setUpAll(() async {
      repo = PorteroRepository(dio: porter.dio);
      before = await repo.dailySummary();
    });

    test('resumen del día', () async {
      expect(before.date, PorteroRepository.isoDate(DateTime.now()));
      expect(before.total, before.byType.values.fold<int>(0, (a, b) => a + b));
    });

    test('verifica el carnet del estudiante con reglas y tutores', () async {
      final scan = await repo.verifyScan(studentQrToken);
      expect(scan.isTemporaryPass, isFalse);
      expect(scan.student.id, itChild.id);
      expect(scan.student.level, 'SECUNDARIA');
      expect(scan.options.where((o) => o.type == DepartureType.tutorPickup), isNotEmpty);
    });

    test('un QR inválido se rechaza con mensaje', () async {
      await expectLater(repo.verifyScan('qr-falso-123'), throwsA(isA<Exception>()));
    });

    test('registra la salida con un tutor autorizado y aparece en el historial', () async {
      final scan = await repo.verifyScan(studentQrToken);
      final tutor = scan.options.firstWhere((o) => o.type == DepartureType.tutorPickup && o.allowed);
      final receipt = await repo.recordDeparture(
        studentId: scan.student.id,
        type: DepartureType.tutorPickup,
        pickedUpByName: tutor.name,
        relationship: tutor.relationship,
        notes: '${ItEnv.mark} salida con tutor',
      );
      expect(receipt.id, isNotEmpty);
      final history = await repo.history();
      expect(history.items.map((r) => r.id), contains(receipt.id));
      final row = history.items.firstWhere((r) => r.id == receipt.id);
      expect(row.type, DepartureType.tutorPickup);
      expect(row.verifiedBy, isNotEmpty);
    });

    test('pase temporal: tutor lo crea → portero lo usa → tutor recibe aviso → no se reutiliza', () async {
      final passes = DeparturesMobileRepository(dio: guardian.dio);
      final created = await passes.createTemporaryPass(
        studentId: itChild.id,
        guestNames: 'Rosa',
        guestLastNamePaterno: 'Quispe',
        guestCi: '7654321',
        guestPhone: '70000000',
        relationship: 'ABUELA',
        validUntil: DateTime.now().add(const Duration(hours: 3)),
        reason: '${ItEnv.mark} recojo por abuela',
      );
      final pass = Map<String, dynamic>.from(created['pass'] as Map);
      final qr = pass['qrToken'] as String;

      final scan = await repo.verifyScan(qr);
      expect(scan.isTemporaryPass, isTrue);
      expect(scan.passStatus, 'ACTIVE');
      final option = scan.options.single;
      expect(option.allowed, isTrue);
      expect(option.ci, '7654321');

      final receipt = await repo.recordDeparture(
        studentId: scan.student.id,
        type: DepartureType.temporaryPass,
        pickedUpByName: option.name,
        relationship: option.relationship,
        pickedUpByCi: option.ci,
        temporaryPassId: option.passId,
      );
      expect(receipt.guardiansNotified, greaterThanOrEqualTo(1), reason: 'El tutor IT tiene cuenta: debe recibir aviso en la app');

      final feed = await NotificationsRepository(dio: guardian.dio).fetch();
      expect(feed.items.any((n) => n.title.contains('Pase Temporal')), isTrue);

      final again = await repo.verifyScan(qr);
      expect(again.passStatus, 'USED');
      expect(again.options.single.allowed, isFalse);
      await expectLater(
        repo.recordDeparture(
          studentId: scan.student.id,
          type: DepartureType.temporaryPass,
          pickedUpByName: option.name,
          relationship: option.relationship,
          temporaryPassId: option.passId,
        ),
        throwsA(predicate((e) => e.toString().contains('utilizado') || e.toString().contains('caducado'))),
      );

      final mine = await passes.getMyTemporaryPasses(studentId: itChild.id);
      expect(mine.cast<Map>().firstWhere((p) => p['id'] == pass['id'])['status'], 'USED');
    });

    test('el tutor puede cancelar un pase antes de usarlo y ya no sirve en portería', () async {
      final passes = DeparturesMobileRepository(dio: guardian.dio);
      final created = await passes.createTemporaryPass(
        studentId: itChild.id,
        guestNames: 'Tomás',
        guestLastNamePaterno: 'Flores',
        guestCi: '1234567',
        guestPhone: '71111111',
        relationship: 'TIO',
        validUntil: DateTime.now().add(const Duration(hours: 2)),
        reason: '${ItEnv.mark} pase a cancelar',
      );
      final pass = Map<String, dynamic>.from(created['pass'] as Map);
      await passes.cancelTemporaryPass(pass['id'] as String);
      final scan = await repo.verifyScan(pass['qrToken'] as String);
      expect(scan.passStatus, 'CANCELLED');
      expect(scan.hasAllowedOption, isFalse);
    });

    test('control de pasillo queda registrado', () async {
      final check = await repo.hallwayCheck(studentQrToken, hasHallwayPass: true, reason: '${ItEnv.mark} baño');
      expect(check.student.id, itChild.id);
      expect(check.hasHallwayPass, isTrue);
      expect(check.expectedSubject, isNotEmpty);
    });

    test('el resumen refleja las salidas y controles registrados', () async {
      final after = await repo.dailySummary();
      expect(after.total, before.total + 2);
      expect(after.count(DepartureType.tutorPickup), before.count(DepartureType.tutorPickup) + 1);
      expect(after.count(DepartureType.temporaryPass), before.count(DepartureType.temporaryPass) + 1);
      expect(after.hallwayChecks, before.hallwayChecks + 1);
      expect(after.lastDeparture, isNotNull);
      expect(after.byHour.values.fold<int>(0, (a, b) => a + b), after.total);
    });

    test('historial paginado', () async {
      final page = await repo.history(limit: 1);
      expect(page.items.length, 1);
      expect(page.total, greaterThanOrEqualTo(2));
      expect(page.hasMore, isTrue);
    });

    test('un portero no puede ver notas', () async {
      await expectLater(GradesRepository(dio: porter.dio).getMyGrades(), throwsA(isA<Exception>()));
    });
  });
}
