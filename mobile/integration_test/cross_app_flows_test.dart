// Flujos REALES que cruzan web-admin ↔ API ↔ app móvil.
//
// El lado web se ejecuta como lo hace web-admin: mismas rutas y mismos cuerpos que
// sus servicios (features/*/api/*.service.ts), con la sesión de Dirección
// (it.director). El lado móvil usa los repositorios reales de la app.
//
//   flutter test integration_test/cross_app_flows_test.dart -d windows \
//     --dart-define-from-file=integration_test/it_env.json
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/dashboard/data/models/departure_models.dart';
import 'package:uecg_app/features/dashboard/data/models/guardian_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/discipline_mobile_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/guardian_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/portero_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_card_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_discipline_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_dashboard_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_grades_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_requests_repository.dart';
import 'package:uecg_app/features/notifications/data/repositories/notifications_repository.dart';

import 'support/it_env.dart';

/// Lista de `data` (o `data.items`).
List<Map<String, dynamic>> listOf(dynamic body) {
  final d = unwrap(body);
  final raw = d is Map ? (d['items'] ?? d['data']) : d;
  return raw is List ? raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList() : const [];
}

/// Los avisos se crean por eventos en segundo plano: se reintenta unos segundos.
Future<bool> eventually(Future<bool> Function() check) async {
  for (var i = 0; i < 10; i++) {
    if (await check()) return true;
    await Future<void>.delayed(const Duration(milliseconds: 500));
  }
  return false;
}

DateTime _lastWeekday() {
  var d = DateTime.now().subtract(const Duration(days: 1));
  while (d.weekday > 5) {
    d = d.subtract(const Duration(days: 1));
  }
  return DateTime(d.year, d.month, d.day);
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  late ItSession web; // Dirección en web-admin
  late ItSession guardian;
  late ItSession student;
  late ItSession teacher;
  late ItSession porter;
  late GuardianChildModel child;
  late String yearId;
  late String classroomId;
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
    final profile = await GuardianRepository(dio: guardian.dio).getProfile();
    child = profile.children.firstWhere(
      (c) => card.fullName.toLowerCase().contains(c.firstName.toLowerCase()) && c.level == 'SECUNDARIA',
    );
    yearId = (unwrap((await web.dio.get('/academic-years/current')).data) as Map)['id'] as String;
    final classrooms = listOf((await web.dio.get('/classrooms')).data);
    classroomId = classrooms.firstWhere((c) => c['level'] == 'SECUNDARIA' && c['grade'] == 'SEGUNDO' && c['section'] == 'A')['id'] as String;
  });

  test('Justificación: tutor la pide en la app → Dirección la aprueba en el web → el tutor la ve aprobada', () async {
    final repo = GuardianRepository(dio: guardian.dio);
    final reason = '${ItEnv.mark} Justificación cruzada $stamp';
    final day = _lastWeekday();
    await repo.requestJustification(child.id, startDate: day, endDate: day, reason: reason);

    // Dirección recibe el aviso en su bandeja (antes iba a un rol inexistente).
    expect(
      await eventually(() async => (await NotificationsRepository(dio: web.dio).fetch())
          .items
          .any((n) => n.title == 'Solicitud de Justificación' && n.message.contains(child.firstName))),
      isTrue,
    );

    // Bandeja del web (AttendanceService.getPendingJustifications / reviewJustification)
    final pending = listOf((await web.dio.get('/attendance/justifications/pending')).data);
    final item = pending.firstWhere((j) => j['reason'] == reason);
    await web.dio.patch('/attendance/justifications/${item['id']}/review', data: {'approve': true});

    final mine = await repo.getJustifications(child.id);
    expect(mine.firstWhere((j) => j.reason == reason).status, 'APPROVED');

    // El tutor ve el resultado en la bandeja de la app (no solo push).
    expect(
      await eventually(() async => (await NotificationsRepository(dio: guardian.dio).fetch())
          .items
          .any((n) => n.title.startsWith('Justificación aprobada'))),
      isTrue,
    );
  });

  test('Prórroga: docente la pide en la app → Dirección la aprueba en el web → el docente queda habilitado', () async {
    final year = await TeacherGradesRepository(userId: teacher.userId, dio: teacher.dio).getCurrentYear();
    final trimester = year!.trimesters.last;
    final courses = await TeacherDashboardRepository(dio: teacher.dio).getAssignedCourses();
    final reqs = TeacherRequestsRepository(dio: teacher.dio);
    final reason = '${ItEnv.mark} Prórroga cruzada $stamp';
    await reqs.createExtensionRequest(trimesterId: trimester.id, reason: reason, teacherAssignmentId: courses.first.id);

    // Dirección recibe el aviso en su bandeja
    expect(
      await eventually(() async => (await NotificationsRepository(dio: web.dio).fetch())
          .items
          .any((n) => n.title.toLowerCase().contains('prórroga'))),
      isTrue,
    );

    final pending = listOf((await web.dio.get('/grades/extension-requests', queryParameters: {'status': 'PENDING'})).data);
    final req = pending.firstWhere((r) => r['reason'] == reason);
    await web.dio.patch('/grades/extension-requests/${req['id']}/approve', data: {
      'expiresAt': DateTime.now().add(const Duration(days: 2)).toUtc().toIso8601String(),
      'note': '${ItEnv.mark} aprobada',
    });

    final mine = await reqs.listMine();
    expect(mine.firstWhere((r) => r.reason == reason).status, 'APPROVED');
    final teacherFeed = await NotificationsRepository(dio: teacher.dio).fetch();
    expect(teacherFeed.items, isNotEmpty);

    // Limpieza: revoca la prórroga creada (GradesService.revokeExtension)
    final extensions = listOf((await web.dio.get('/grades/extensions')).data);
    for (final e in extensions.where((e) => '${e['reason'] ?? e['note'] ?? ''}'.contains(ItEnv.mark) || e['teacherId'] == teacher.userId)) {
      if (e['isActive'] == true || e['status'] == 'ACTIVE' || e['revokedAt'] == null) {
        await web.dio.patch('/grades/extensions/${e['id']}/revoke');
      }
    }
  });

  test('Incidencia: docente la reporta en la app → Dirección la ve y cambia la sanción en el web → el estudiante la ve', () async {
    final title = '${ItEnv.mark} Incidencia cruzada $stamp';
    await TeacherRequestsRepository(dio: teacher.dio).reportIncident(
      studentId: child.id,
      academicYearId: yearId,
      faultType: 'LEVE',
      title: title,
      description: 'Prueba cruzada web ↔ app.',
    );
    final records = listOf((await web.dio.get('/discipline/records', queryParameters: {'studentId': child.id})).data);
    final rec = records.firstWhere((r) => r['title'] == title);
    await web.dio.patch('/discipline/records/${rec['id']}/sanction', data: {'sanctionStatus': 'FULFILLED'});

    final mine = await StudentDisciplineRepository(dio: student.dio).getMyRecords();
    expect(mine.records.map((r) => r.title), contains(title));
  });

  test('Citación: Dirección la crea en el web → tutor la confirma en la app → Dirección la cierra', () async {
    final title = '${ItEnv.mark} Citación cruzada $stamp';
    await web.dio.post('/discipline/citations', data: {
      'studentId': child.id,
      'reason': 'ACADEMIC_PERFORMANCE',
      'title': title,
      'description': 'Reunión de seguimiento (prueba).',
      'scheduledDate': DateTime.now().add(const Duration(days: 3)).toUtc().toIso8601String(),
      'location': 'Dirección',
    });

    final repo = DisciplineMobileRepository(dio: guardian.dio);
    final citations = await repo.getMyCitations();
    final mine = citations.firstWhere((c) => c.title == title);
    expect(mine.status, 'NOTIFIED', reason: 'El aviso quedó en la bandeja del tutor');
    final feed = await NotificationsRepository(dio: guardian.dio).fetch();
    expect(feed.items.any((n) => n.message.contains(title)), isTrue);
    final confirmed = await repo.confirmCitation(mine.id, notes: 'Asistiré');
    expect(confirmed.status, 'CONFIRMED_BY_PARENT');

    final list = listOf((await web.dio.get('/discipline/citations')).data);
    final row = list.firstWhere((c) => c['title'] == title);
    expect(row['status'], 'CONFIRMED_BY_PARENT');
    await web.dio.patch('/discipline/citations/${row['id']}/resolve', data: {'attendanceMinutes': '20', 'status': 'ATTENDED'});
    final after = await repo.getMyCitations();
    expect(after.firstWhere((c) => c.title == title).status, 'ATTENDED');
  });

  test('Aviso: Dirección lo envía al curso desde el web → llega a la bandeja del tutor y del estudiante', () async {
    final audience = {'roles': <String>[], 'classroomIds': [classroomId], 'classroomTargets': ['PADRE', 'ESTUDIANTE']};
    final preview = unwrap((await web.dio.post('/notifications/broadcast/preview', data: audience)).data) as Map;
    // Seguridad: solo se envía si los destinatarios son exactamente las cuentas IT.
    if (preview['total'] != 2) {
      markTestSkipped('El curso tiene ${preview['total']} destinatarios reales: no se envía el aviso de prueba.');
      return;
    }
    final title = '${ItEnv.mark} Aviso cruzado $stamp';
    await web.dio.post('/notifications/broadcast', data: {...audience, 'title': title, 'message': 'Mensaje de prueba.', 'type': 'INFO'});

    for (final s in [guardian, student]) {
      final feed = await NotificationsRepository(dio: s.dio).fetch();
      expect(feed.items.map((n) => n.title), contains(title), reason: s.role);
    }
  });

  test('Feriado: Dirección lo crea en el web → aparece en la app del tutor → se elimina', () async {
    var date = DateTime.now().add(const Duration(days: 1));
    while (date.weekday > 5) {
      date = date.add(const Duration(days: 1));
    }
    final iso = PorteroRepository.isoDate(date);
    final name = '${ItEnv.mark} Feriado $stamp';
    final created = unwrap((await web.dio.post('/attendance/holidays', data: {'name': name, 'date': iso, 'academicYearId': yearId})).data) as Map;
    try {
      final holidays = await GuardianRepository(dio: guardian.dio).getHolidays();
      expect(holidays.map((h) => h.name), contains(name));
    } finally {
      await web.dio.delete('/attendance/holidays/${created['id']}');
    }
    final after = await GuardianRepository(dio: guardian.dio).getHolidays();
    expect(after.map((h) => h.name), isNot(contains(name)));
  });

  test('Vínculos: Dirección quita el permiso de retiro en el web → el portero lo ve bloqueado en la app', () async {
    final links = listOf((await web.dio.get('/guardian-links/student/${child.id}')).data);
    final link = links.first;
    final guardianId = link['guardianId'] as String;
    final name = (link['guardian'] as Map)['fullName'] as String;
    final phone = (link['guardian'] as Map)['phone'];
    expect(phone == null || RegExp(r'^[0-9+ ()-]{6,20}$').hasMatch('$phone'), isTrue,
        reason: 'El web recibe el teléfono del tutor legible, no cifrado (recibido: $phone)');

    final card = await StudentCardRepository(dio: student.dio).getMyCard();
    final portero = PorteroRepository(dio: porter.dio);
    try {
      await web.dio.patch('/guardian-links/student/${child.id}/guardian/$guardianId', data: {'canPickUp': false});
      final scan = await portero.verifyScan(card.token!);
      final option = scan.options.firstWhere((o) => o.type == DepartureType.tutorPickup && name.toLowerCase().split(' ').every((w) => o.name.toLowerCase().contains(w)));
      expect(option.allowed, isFalse);
    } finally {
      await web.dio.patch('/guardian-links/student/${child.id}/guardian/$guardianId', data: {'canPickUp': true});
    }
  });

  test('Carnet: Dirección lo revoca y regenera en el web → el QR viejo deja de servir en portería', () async {
    final portero = PorteroRepository(dio: porter.dio);
    final oldToken = (await StudentCardRepository(dio: student.dio).getMyCard()).token!;
    await web.dio.post('/identity/revoke/${child.id}');
    final revoked = await StudentCardRepository(dio: student.dio).getMyCard();
    expect(revoked.hasQr, isFalse);
    await expectLater(portero.verifyScan(oldToken), throwsA(isA<Exception>()));

    await web.dio.post('/identity/generate/${child.id}');
    final fresh = await StudentCardRepository(dio: student.dio).getMyCard();
    expect(fresh.hasQr, isTrue);
    final scan = await portero.verifyScan(fresh.token!);
    expect(scan.student.id, child.id);
  });

  test('Salidas: lo que registra el portero en la app lo ve Dirección en el web', () async {
    final history = listOf((await porter.dio.get('/departures/history', queryParameters: {'date': PorteroRepository.isoDate(DateTime.now())})).data);
    final web_ = listOf((await web.dio.get('/departures/history', queryParameters: {'date': PorteroRepository.isoDate(DateTime.now()), 'limit': 30})).data);
    expect(web_.length, history.length.clamp(0, 30));
  });

  test('Kárdex: el portero no puede listarlo; Dirección sí', () async {
    await expectLater(
      porter.dio.get('/discipline/records'),
      throwsA(isA<DioException>().having((e) => e.response?.statusCode, 'status', 403)),
    );
    final rows = listOf((await web.dio.get('/discipline/records', queryParameters: {'limit': 5})).data);
    expect(rows, isA<List>());
  });

  test('Búsqueda de tutor por teléfono desde el web (dato cifrado en BD)', () async {
    final links = listOf((await web.dio.get('/guardian-links/student/${child.id}')).data);
    final withPhone = links.map((l) => l['guardian'] as Map).where((g) => '${g['phone'] ?? ''}'.length >= 6).toList();
    if (withPhone.isEmpty) {
      markTestSkipped('Los tutores del alumno IT no tienen teléfono registrado.');
      return;
    }
    final digits = '${withPhone.first['phone']}'.replaceAll(RegExp(r'\D'), '');
    final found = listOf((await web.dio.get('/guardian-links/search', queryParameters: {'q': digits.substring(0, 6)})).data);
    expect(found.map((g) => g['id']), contains(withPhone.first['id']));
  });

  test('Permisos: tutor y estudiante no pueden usar endpoints de gestión del web', () async {
    for (final s in [guardian, student, porter]) {
      for (final call in <Future<Response> Function()>[
        () => s.dio.get('/attendance/justifications/pending'),
        () => s.dio.get('/grades/extension-requests'),
        () => s.dio.post('/notifications/broadcast/preview', data: {'roles': ['PADRE']}),
        () => s.dio.get('/guardian-links/student/${child.id}'),
      ]) {
        await expectLater(call(), throwsA(isA<DioException>().having((e) => e.response?.statusCode, 'status', 403)), reason: s.role);
      }
    }
  });
}
