import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/features/dashboard/data/models/attendance_block_model.dart';
import 'package:uecg_app/features/dashboard/data/repositories/attendance_repository.dart';

import '../../support/fake_adapter.dart';

BulkAttendancePayload _payload(String date) => BulkAttendancePayload(
      classroomId: 'c1',
      classPeriodIds: const ['p1'],
      date: date,
      records: const [
        {'enrollmentId': 'e1', 'status': 'PRESENTE'},
      ],
    );

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('la cola sin conexión es de cada docente', () async {
    final offline = FakeAdapter(FakeAdapter.offline);
    await AttendanceRepository(dio: dioWith(offline), userId: 'ana').saveBulkAttendance(_payload('2026-11-20'));

    expect(await AttendanceRepository(dio: dioWith(offline), userId: 'ana').getPendingOfflineCount(), 1);
    expect(await AttendanceRepository(dio: dioWith(offline), userId: 'beto').getPendingOfflineCount(), 0);

    // Beto sincroniza en el mismo teléfono: no envía nada de Ana.
    final online = FakeAdapter((_) => (status: 201, body: {'success': true}));
    final r = await AttendanceRepository(dio: dioWith(online), userId: 'beto').syncOfflineQueue();
    expect(r.synced, 0);
    expect(online.requests, isEmpty);
  });

  test('un rechazo del servidor sale de la cola y queda explicado; la caída de red se reintenta', () async {
    final offline = FakeAdapter(FakeAdapter.offline);
    final repo = AttendanceRepository(dio: dioWith(offline), userId: 'ana');
    await repo.saveBulkAttendance(_payload('2026-11-20'));
    await repo.saveBulkAttendance(_payload('2026-11-21'));

    var call = 0;
    final mixed = FakeAdapter((o) {
      call++;
      if (call == 1) {
        return (status: 403, body: {'success': false, 'error': {'message': 'No dictas clases en este curso.'}});
      }
      throw DioException(requestOptions: o, type: DioExceptionType.connectionError);
    });
    final result = await AttendanceRepository(dio: dioWith(mixed), userId: 'ana').syncOfflineQueue();

    expect(result.synced, 0);
    expect(result.pending, 1);
    expect(result.rejected.single, contains('2026-11-20'));
    expect(result.rejected.single, contains('No dictas clases'));
    expect(await repo.getRejected(), hasLength(1));
    expect(await repo.getPendingOfflineCount(), 1);

    await repo.clearRejected();
    expect(await repo.getRejected(), isEmpty);
  });

  test('la cola antigua (sin usuario) se adopta una sola vez', () async {
    SharedPreferences.setMockInitialValues({
      AttendanceRepository.legacyQueueKey: [jsonEncode(_payload('2026-11-19').toJson())],
    });
    final repo = AttendanceRepository(dio: dioWith(FakeAdapter(FakeAdapter.offline)), userId: 'ana');
    expect(await repo.getPendingOfflineCount(), 1);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getStringList(AttendanceRepository.legacyQueueKey), isNull);
    expect(await AttendanceRepository(dio: dioWith(FakeAdapter(FakeAdapter.offline)), userId: 'beto').getPendingOfflineCount(), 0);
  });
}
