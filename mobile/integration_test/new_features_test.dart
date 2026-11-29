// Pruebas REALES de las funciones nuevas: historial de pasillo, pases del día con
// anulación por Dirección, boletín anual y evaluación continua / cambio de nota
// del docente. El lado web usa las mismas rutas y cuerpos que web-admin.
//
//   flutter test integration_test/new_features_test.dart -d windows \
//     --dart-define-from-file=integration_test/it_env.json
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/dashboard/data/models/continuous_models.dart';
import 'package:uecg_app/features/dashboard/data/models/guardian_models.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/continuous_assessment_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/departures_mobile_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/grades_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/guardian_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/portero_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_card_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_dashboard_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_grades_repository.dart';
import 'package:uecg_app/features/notifications/data/repositories/notifications_repository.dart';

import 'support/it_env.dart';

Future<bool> eventually(Future<bool> Function() check) async {
  for (var i = 0; i < 10; i++) {
    if (await check()) return true;
    await Future<void>.delayed(const Duration(milliseconds: 500));
  }
  return false;
}

Matcher statusCode(int code) => isA<DioException>().having((e) => e.response?.statusCode, 'status', code);

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  late ItSession web; // Dirección (web-admin)
  late ItSession guardian;
  late ItSession student;
  late ItSession teacher;
  late ItSession porter;
  late GuardianChildModel child;
  late String studentToken;
  final stamp = DateTime.now().millisecondsSinceEpoch;

  setUpAll(() async {
    ItEnv.ensureConfigured();
    await SecureStorageService.init();
    web = await ItSession.of('director');
    guardian = await ItSession.of('padre');
    student = await ItSession.of('estudiante');
    teacher = await ItSession.of('docente');
    porter = await ItSession.of('portero');
    final card = await StudentCardRepository(dio: student.dio).getMyCard();
    studentToken = card.token!;
    final profile = await GuardianRepository(dio: guardian.dio).getProfile();
    child = profile.children.firstWhere(
      (c) => card.fullName.toLowerCase().contains(c.firstName.toLowerCase()) && c.level == 'SECUNDARIA',
    );
  });

  group('Historial de controles de pasillo', () {
    test('el control del portero aparece en su historial y en el web de Dirección', () async {
      final repo = PorteroRepository(dio: porter.dio);
      final reason = '${ItEnv.mark} pasillo $stamp';
      await repo.hallwayCheck(studentToken, hasHallwayPass: false, reason: reason);

      final mine = await repo.hallwayChecks();
      final row = mine.firstWhere((r) => r.reason == reason);
      expect(row.hasHallwayPass, isFalse);
      expect(row.inspector, isNotEmpty);
      expect(row.timestamp, isNotNull);

      final webRows = unwrap((await web.dio.get('/departures/hallway-checks', queryParameters: {
        'date': PorteroRepository.isoDate(DateTime.now()),
        'withoutPass': 'true',
      })).data) as List;
      expect(webRows.cast<Map>().any((r) => r['reason'] == reason), isTrue);
    });

    test('tutor y estudiante no pueden consultarlo', () async {
      for (final s in [guardian, student]) {
        await expectLater(s.dio.get('/departures/hallway-checks'), throwsA(statusCode(403)), reason: s.role);
      }
    });
  });

  group('Pases temporales del día (web de Dirección)', () {
    test('Dirección ve el pase, lo anula, el tutor recibe aviso y portería lo rechaza', () async {
      final created = await DeparturesMobileRepository(dio: guardian.dio).createTemporaryPass(
        studentId: child.id,
        guestNames: 'Lucía',
        guestLastNamePaterno: 'Rojas',
        guestCi: '5556667',
        guestPhone: '72222222',
        relationship: 'TIA',
        validUntil: DateTime.now().add(const Duration(hours: 2)),
        reason: '${ItEnv.mark} pase $stamp',
      );
      final pass = Map<String, dynamic>.from(created['pass'] as Map);

      // DeparturesService.getDayPasses (web)
      final day = unwrap((await web.dio.get('/departures/passes')).data) as Map;
      final items = (day['items'] as List).cast<Map>();
      final row = items.firstWhere((p) => p['id'] == pass['id']);
      expect(row['status'], 'ACTIVE');
      expect(row['studentName'], isNotEmpty);
      expect((day['counts'] as Map)['ACTIVE'], greaterThanOrEqualTo(1));

      // DeparturesService.cancelPass (web)
      await web.dio.patch('/departures/passes/${pass['id']}/cancel', data: {'reason': 'Llamada del tutor'});

      expect(
        await eventually(() async => (await NotificationsRepository(dio: guardian.dio).fetch())
            .items
            .any((n) => n.title.startsWith('Pase temporal anulado'))),
        isTrue,
      );
      final scan = await PorteroRepository(dio: porter.dio).verifyScan(pass['qrToken'] as String);
      expect(scan.passStatus, 'CANCELLED');
      expect(scan.hasAllowedOption, isFalse);

      // Un pase ya anulado no se vuelve a anular.
      await expectLater(web.dio.patch('/departures/passes/${pass['id']}/cancel', data: {}), throwsA(statusCode(400)));
    });

    test('el portero no administra pases (solo los verifica)', () async {
      await expectLater(porter.dio.get('/departures/passes'), throwsA(statusCode(403)));
    });
  });

  group('Boletín anual', () {
    test('el estudiante consulta el suyo', () async {
      final report = await GradesRepository(dio: student.dio).getMyAnnualReport();
      expect(report.academicYear, isNotEmpty);
      expect(report.classroom, contains('SEGUNDO'));
    });

    test('el tutor consulta el de su hijo y Dirección el de cualquiera', () async {
      final mine = await GradesRepository(dio: guardian.dio).getChildAnnualReport(child.id);
      expect(mine.classroom, isNotEmpty);
      final viaWeb = unwrap((await web.dio.get('/annual-closure/student-report/${child.id}')).data) as Map;
      expect(viaWeb['classroom'], mine.classroom);
    });

    test('un tutor NO puede ver el boletín de un estudiante ajeno', () async {
      await expectLater(
        guardian.dio.get('/annual-closure/student-report/00000000-0000-4000-8000-000000000000'),
        throwsA(statusCode(403)),
      );
    });
  });

  group('Docente: modo de calificación de la gestión', () {
    late String assignmentId;
    late TeacherTrimester trimester;
    late TeacherAcademicYear year;
    late ContinuousAssessmentRepository repo;
    String? itemId;

    setUpAll(() async {
      repo = ContinuousAssessmentRepository(dio: teacher.dio);
      final courses = await TeacherDashboardRepository(dio: teacher.dio).getAssignedCourses();
      assignmentId = courses.first.id;
      year = (await TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio).getCurrentYear())!;
      trimester = year.trimesters.firstWhere((t) => t.isOpen);
    });

    tearDownAll(() async {
      if (itemId != null) await repo.deleteItem(itemId!);
    });

    test('planilla directa: el cuaderno pedagógico no acepta actividades', () async {
      if (year.isNotebookMode) return markTestSkipped('La gestión usa el cuaderno pedagógico');
      await expectLater(
        repo.createItem(
          assignmentId: assignmentId,
          trimesterId: trimester.id,
          dimension: AssessmentDimension.saber,
          title: '${ItEnv.mark} Tarea $stamp',
          activityDate: DateTime.now(),
        ),
        throwsA(predicate((e) => e.toString().contains('planilla'))),
      );
      final mine = await ContinuousAssessmentRepository(dio: student.dio).myActivities();
      expect(mine.isNotebookMode, isFalse);
    });

    test('cuaderno pedagógico: registrar la entrega recalcula la planilla', () async {
      if (!year.isNotebookMode) return markTestSkipped('La gestión usa planilla directa');
      final title = '${ItEnv.mark} Tarea $stamp';
      await repo.createItem(
        assignmentId: assignmentId,
        trimesterId: trimester.id,
        dimension: AssessmentDimension.saber,
        title: title,
        activityDate: DateTime.now(),
        dueDate: DateTime.now().add(const Duration(days: 2)),
      );
      var board = await repo.getBoard(assignmentId, trimester.id);
      final item = board.items.firstWhere((i) => i.title == title);
      itemId = item.id;
      final me = board.students.firstWhere((s) => s.studentId == child.id);

      await repo.saveScores(item.id, [
        ContinuousScore(enrollmentId: me.enrollmentId, status: ContinuousScoreStatus.delivered, score: 80),
      ]);
      board = await repo.getBoard(assignmentId, trimester.id);
      expect(board.items.firstWhere((i) => i.id == item.id).scoreFor(me.enrollmentId)?.status, ContinuousScoreStatus.delivered);

      final avg = (await repo.getSummary(assignmentId, trimester.id))[me.enrollmentId]!;
      final sheet = await TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio).getSheet(assignmentId, trimester.id);
      expect(sheet.rows.firstWhere((r) => r.enrollmentId == me.enrollmentId).scoreOf(GradeField.saber), avg.saber);

      final mine = await ContinuousAssessmentRepository(dio: student.dio).myActivities();
      expect(mine.items.any((a) => a.id == item.id), isTrue);
    });
  });

  group('Docente: solicitud de cambio de nota', () {
    test('pide el cambio en un trimestre cerrado → Dirección lo aprueba → la nota cambia y el docente lo ve', () async {
      final grades = TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio);
      final year = await grades.getCurrentYear();
      final closed = year!.trimesters.lastWhere((t) => !t.isOpen);
      final courses = await TeacherDashboardRepository(dio: teacher.dio).getAssignedCourses();
      final sheet = await grades.getSheet(courses.first.id, closed.id);
      final row = sheet.rows.firstWhere((r) => r.studentId == child.id && r.gradeId != null,
          orElse: () => throw StateError('Falta la nota de prueba en trimestre cerrado: ejecuta seed-it-users.ts'));

      final repo = ContinuousAssessmentRepository(dio: teacher.dio);
      final reason = '${ItEnv.mark} Error al transcribir el HACER $stamp';
      final newHacer = (row.scoreOf(GradeField.hacer) ?? 0) == 35 ? 36 : 35;
      await repo.requestGradeChange(gradeId: row.gradeId!, reason: reason, hacer: newHacer);

      var mine = await repo.myChangeRequests();
      final req = mine.firstWhere((r) => r.reason == reason);
      expect(req.status, 'PENDING');
      expect(req.proposed['hacer'], newHacer);

      // Web: GradesService.getPendingChangeRequests / resolveChangeRequest
      final pending = unwrap((await web.dio.get('/grades/change-requests/pending')).data) as List;
      expect(pending.cast<Map>().any((p) => p['id'] == req.id), isTrue);
      await web.dio.patch('/grades/change-requests/${req.id}/resolve', data: {'status': 'APPROVED'});

      mine = await repo.myChangeRequests();
      expect(mine.firstWhere((r) => r.id == req.id).status, 'APPROVED');
      final updated = await grades.getSheet(courses.first.id, closed.id);
      expect(updated.rows.firstWhere((r) => r.gradeId == row.gradeId).scoreOf(GradeField.hacer), newHacer);
    });
  });
}
