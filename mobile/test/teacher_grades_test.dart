import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_grades_repository.dart';

import 'support/fake_adapter.dart';

Map<String, dynamic> _row(String enrollmentId, {Map<String, dynamic>? grade}) => {
      'enrollmentId': enrollmentId,
      'student': {'id': 'st-$enrollmentId', 'names': 'Ana', 'lastNamePaterno': 'Perez', 'lastNameMaterno': 'Rojas'},
      'grade': grade ?? {},
    };

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('GradeSheetRow', () {
    test('lee nombre, studentId y notas del API', () {
      final row = GradeSheetRow.fromJson(_row('e1', grade: {
        'scoreSer': 8,
        'scoreSaber': 30,
        'scoreHacer': 25,
        'scoreAuto': 4,
        'status': 'PUBLISHED',
      }));
      expect(row.fullName, 'Perez Rojas, Ana');
      expect(row.studentId, 'st-e1');
      expect(row.total, 67);
      expect(row.hasAllScores, isTrue);
    });

    test('sin notas: total nulo y withScores conserva studentId', () {
      final row = GradeSheetRow.fromJson(_row('e2'));
      expect(row.total, isNull);
      final edited = row.withScores({GradeField.ser: 9});
      expect(edited.total, 9);
      expect(edited.studentId, 'st-e2');
      expect(edited.hasAllScores, isFalse);
    });
  });

  group('TeacherAcademicYear', () {
    test('defaultTrimester prefiere el trimestre abierto', () {
      final year = TeacherAcademicYear.fromJson({
        'id': 'y',
        'name': '2026',
        'trimesters': [
          {'id': 't2', 'name': 'T2', 'order': 2, 'isOpen': true},
          {'id': 't1', 'name': 'T1', 'order': 1, 'isOpen': false},
        ],
      });
      expect(year.trimesters.first.id, 't1'); // ordenados
      expect(year.defaultTrimester?.id, 't2');
    });

    test('daysUntilEnd cuenta días y es nulo si ya pasó', () {
      final t = TeacherTrimester.fromJson({'id': 't', 'order': 1, 'endDate': '2026-11-30T00:00:00.000Z'});
      expect(t.daysUntilEnd(DateTime(2026, 11, 26)), 4);
      expect(t.daysUntilEnd(DateTime(2026, 12, 5)), isNull);
    });
  });

  group('TeacherGradesRepository', () {
    test('isConnectionError distingue falta de red de un rechazo del servidor', () {
      final req = RequestOptions(path: '/x');
      expect(TeacherGradesRepository.isConnectionError(DioException(requestOptions: req, type: DioExceptionType.connectionError)), isTrue);
      expect(
        TeacherGradesRepository.isConnectionError(DioException(
          requestOptions: req,
          type: DioExceptionType.badResponse,
          response: Response(requestOptions: req, statusCode: 400),
        )),
        isFalse,
      );
    });

    test('guarda y envía el lote con publish', () async {
      final adapter = FakeAdapter((o) => (status: 200, body: {'success': true, 'data': {}}));
      final repo = TeacherGradesRepository(userId: 'u1', dio: dioWith(adapter));

      final sent = await repo.saveGrades(
        assignmentId: 'a1',
        trimesterId: 't1',
        grades: {'e1': {'scoreSer': 8}},
        publish: true,
      );

      expect(sent, isTrue);
      expect(adapter.requests.single.method, 'PATCH');
      final body = adapter.requests.single.data as Map;
      final item = (body['grades'] as List).single as Map;
      expect(item['enrollmentId'], 'e1');
      expect(item['scoreSer'], 8);
      expect(item['status'], 'PUBLISHED');
      expect(await repo.pendingCount(), 0);
    });

    test('sin conexión deja las notas en cola y la sincronización las envía', () async {
      var online = false;
      final adapter = FakeAdapter((o) {
        if (!online) FakeAdapter.offline(o);
        return (status: 200, body: {'success': true, 'data': {}});
      });
      final repo = TeacherGradesRepository(userId: 'u1', dio: dioWith(adapter));

      final sent = await repo.saveGrades(
        assignmentId: 'a1',
        trimesterId: 't1',
        grades: {'e1': {'scoreSer': 7}},
        publish: false,
      );
      expect(sent, isFalse);
      expect(await repo.pendingCount(), 1);

      // Una segunda edición del mismo curso se fusiona en la misma entrada.
      await repo.saveGrades(
        assignmentId: 'a1',
        trimesterId: 't1',
        grades: {'e1': {'scoreSaber': 30}},
        publish: false,
      );
      final pending = (await repo.getPending()).single;
      expect(pending.grades['e1'], {'scoreSer': 7, 'scoreSaber': 30});

      online = true;
      final result = await repo.syncPending();
      expect(result.synced, 1);
      expect(await repo.pendingCount(), 0);
    });

    test('rechazo del servidor deja la planilla en cola con el motivo', () async {
      var reject = false;
      final adapter = FakeAdapter((o) {
        if (!reject) FakeAdapter.offline(o);
        return (status: 403, body: {'success': false, 'error': {'message': 'Trimestre cerrado'}});
      });
      final repo = TeacherGradesRepository(userId: 'u1', dio: dioWith(adapter));
      await repo.saveGrades(assignmentId: 'a1', trimesterId: 't1', grades: {'e1': {'scoreSer': 5}}, publish: false);

      reject = true;
      final result = await repo.syncPending();
      expect(result.rejected, 1);
      expect((await repo.getPending()).single.error, 'Trimestre cerrado');
    });

    test('la cola es por usuario', () async {
      final offline = FakeAdapter((o) => FakeAdapter.offline(o));
      final a = TeacherGradesRepository(userId: 'a', dio: dioWith(offline));
      final b = TeacherGradesRepository(userId: 'b', dio: dioWith(offline));
      await a.saveGrades(assignmentId: 'a1', trimesterId: 't1', grades: {'e1': {'scoreSer': 5}}, publish: false);
      expect(await a.pendingCount(), 1);
      expect(await b.pendingCount(), 0);
    });
  });
}
