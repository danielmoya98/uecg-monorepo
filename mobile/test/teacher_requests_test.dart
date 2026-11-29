import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/features/dashboard/data/models/grade_extension_request_model.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_requests_repository.dart';

import 'support/fake_adapter.dart';

void main() {
  group('GradeExtensionRequestModel', () {
    test('interpreta solicitud resuelta con curso y respuesta de Dirección', () {
      final m = GradeExtensionRequestModel.fromJson({
        'id': 'r1',
        'status': 'REJECTED',
        'reason': 'Licencia médica',
        'createdAt': '2026-11-20T12:00:00.000Z',
        'trimester': {'id': 't', 'name': 'Tercer trimestre'},
        'teacherAssignment': {
          'subject': {'name': 'Matemática'},
          'classroom': {'grade': '3', 'section': 'A', 'level': 'SECUNDARIA'},
        },
        'resolvedBy': {'fullName': 'Directora'},
        'resolutionNote': 'Fuera de plazo',
      });
      expect(m.statusLabel, 'RECHAZADA');
      expect(m.isPending, isFalse);
      expect(m.trimesterName, 'Tercer trimestre');
      expect(m.courseLabel, contains('MATEMÁTICA'));
      expect(m.resolvedByName, 'Directora');
    });

    test('sin materia significa todas las materias', () {
      final m = GradeExtensionRequestModel.fromJson({'id': 'r2', 'status': 'PENDING', 'reason': 'x'});
      expect(m.courseLabel, isNull);
      expect(m.isPending, isTrue);
    });
  });

  group('TeacherRequestsRepository', () {
    test('listMine desenvuelve la respuesta estándar', () async {
      final adapter = FakeAdapter((o) => (
            status: 200,
            body: {
              'success': true,
              'data': [
                {'id': 'r1', 'status': 'PENDING', 'reason': 'x'}
              ],
            },
          ));
      final repo = TeacherRequestsRepository(dio: dioWith(adapter));
      final list = await repo.listMine();
      expect(list.single.id, 'r1');
      expect(adapter.requests.single.path, '/grades/extension-requests/mine');
    });

    test('createExtensionRequest envía solo los campos del DTO', () async {
      final adapter = FakeAdapter((o) => (status: 201, body: {'success': true, 'data': {}}));
      final repo = TeacherRequestsRepository(dio: dioWith(adapter));
      await repo.createExtensionRequest(trimesterId: 't1', reason: '  Licencia médica  ');
      final body = adapter.requests.single.data as Map;
      expect(body.keys.toSet(), {'trimesterId', 'reason'});
      expect(body['reason'], 'Licencia médica');
    });

    test('muestra el mensaje del servidor cuando rechaza', () async {
      final adapter = FakeAdapter((o) => (
            status: 400,
            body: {'success': false, 'error': {'message': 'Ya tienes una solicitud pendiente'}},
          ));
      final repo = TeacherRequestsRepository(dio: dioWith(adapter));
      expect(
        () => repo.createExtensionRequest(trimesterId: 't1', reason: 'motivo largo suficiente'),
        throwsA(predicate((e) => e.toString().contains('Ya tienes una solicitud pendiente'))),
      );
    });

    test('reportIncident arma el cuerpo que la API valida', () async {
      final adapter = FakeAdapter((o) => (status: 201, body: {'success': true, 'data': {}}));
      final repo = TeacherRequestsRepository(dio: dioWith(adapter));
      await repo.reportIncident(
        studentId: 's1',
        academicYearId: 'y1',
        faultType: 'GRAVE',
        title: ' Pelea ',
        description: ' Se agredieron en el patio ',
        location: '',
      );
      final req = adapter.requests.single;
      expect(req.path, '/discipline/records');
      final body = req.data as Map;
      expect(body['faultType'], 'GRAVE');
      expect(body['title'], 'Pelea');
      expect(body.containsKey('location'), isFalse); // vacío no se envía
      expect(body.containsKey('sanction'), isFalse); // el docente no propone sanción
      expect(body['incidentDate'], isA<String>());
    });
  });

  group('api_error', () {
    test('unwrapApiData solo desenvuelve el formato estándar', () {
      expect(unwrapApiData({'success': true, 'data': 5}), 5);
      expect(unwrapApiData({'data': 5}), {'data': 5});
    });
  });
}
