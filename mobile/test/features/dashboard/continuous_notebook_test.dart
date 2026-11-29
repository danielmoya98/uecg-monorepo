import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/data/models/continuous_models.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/continuous_assessment_repository.dart';

import '../../support/fake_adapter.dart';

void main() {
  group('Modelos del cuaderno pedagógico', () {
    test('lee estado, tipo y fecha de entrega (con compatibilidad isExempt)', () {
      final item = ContinuousItem.fromJson({
        'id': 'i1',
        'title': 'Maqueta',
        'dimension': 'HACER',
        'kind': 'ACTIVITY',
        'maxScore': 20,
        'dueDate': '2027-03-04T00:00:00.000Z',
        'scores': [
          {'enrollmentId': 'e1', 'score': 15, 'status': 'DELIVERED'},
          {'enrollmentId': 'e2', 'score': 0, 'status': 'NOT_DELIVERED'},
          {'enrollmentId': 'e3', 'score': 0, 'isExempt': true},
        ],
      });
      expect(item.kind, ContinuousItemKind.activity);
      expect(item.dueDate?.toUtc().day, 4);
      expect(item.countOf(ContinuousScoreStatus.notDelivered), 1);
      expect(item.scoreFor('e3')?.status, ContinuousScoreStatus.exempt);
      expect(ContinuousScoreStatus.notDelivered.label(ContinuousItemKind.assessment), 'No se presentó');
    });

    test('la gestión expone su modo de calificación', () {
      expect(TeacherAcademicYear.fromJson({'id': 'y', 'name': '2026'}).isNotebookMode, isFalse);
      expect(
        TeacherAcademicYear.fromJson({'id': 'y', 'name': '2027', 'gradingMode': 'PEDAGOGICAL_NOTEBOOK'}).isNotebookMode,
        isTrue,
      );
    });

    test('una actividad pendiente con la entrega vencida se marca como vencida', () {
      final a = StudentActivity.fromJson({
        'id': 'i1',
        'title': 'Tarea',
        'subjectName': 'Física',
        'dimension': 'SABER',
        'status': 'PENDING',
        'maxScore': 100,
        'dueDate': '2027-03-04T00:00:00.000Z',
      });
      expect(a.isOverdue(DateTime(2027, 3, 4)), isFalse);
      expect(a.isOverdue(DateTime(2027, 3, 5)), isTrue);
    });
  });

  group('ContinuousAssessmentRepository', () {
    test('envía el estado de cada estudiante y la nota solo si entregó', () async {
      final adapter = FakeAdapter((_) => (status: 200, body: {'success': true, 'data': null}));
      final repo = ContinuousAssessmentRepository(dio: dioWith(adapter));

      await repo.saveScores('i1', const [
        ContinuousScore(enrollmentId: 'e1', status: ContinuousScoreStatus.delivered, score: 18),
        ContinuousScore(enrollmentId: 'e2', status: ContinuousScoreStatus.notDelivered),
        ContinuousScore(enrollmentId: 'e3', status: ContinuousScoreStatus.pending),
      ]);

      final body = adapter.requests.single.data as Map;
      expect(body['scores'], [
        {'enrollmentId': 'e1', 'status': 'DELIVERED', 'score': 18.0},
        {'enrollmentId': 'e2', 'status': 'NOT_DELIVERED'},
        {'enrollmentId': 'e3', 'status': 'PENDING'},
      ]);
    });

    test('crea una actividad con tipo y fecha de entrega', () async {
      final adapter = FakeAdapter((_) => (status: 201, body: {'success': true, 'data': {}}));
      final repo = ContinuousAssessmentRepository(dio: dioWith(adapter));

      await repo.createItem(
        assignmentId: 'a1',
        trimesterId: 't1',
        dimension: AssessmentDimension.hacer,
        title: 'Maqueta',
        activityDate: DateTime(2027, 3, 1),
        dueDate: DateTime(2027, 3, 4),
      );
      final body = adapter.requests.single.data as Map;
      expect(body['kind'], 'ACTIVITY');
      expect(body['activityDate'], '2027-03-01');
      expect(body['dueDate'], '2027-03-04');
    });

    test('lee las actividades del estudiante', () async {
      final adapter = FakeAdapter((_) => (
            status: 200,
            body: {
              'success': true,
              'data': {
                'gradingMode': 'PEDAGOGICAL_NOTEBOOK',
                'items': [
                  {'id': 'i1', 'title': 'Tarea', 'subjectName': 'Física', 'dimension': 'SABER', 'status': 'NOT_DELIVERED', 'maxScore': 100},
                ],
              },
            },
          ));
      final data = await ContinuousAssessmentRepository(dio: dioWith(adapter)).myActivities();
      expect(adapter.requests.single.path, '/grades/continuous/my-activities');
      expect(data.isNotebookMode, isTrue);
      expect(data.items.single.status, ContinuousScoreStatus.notDelivered);
    });
  });
}
