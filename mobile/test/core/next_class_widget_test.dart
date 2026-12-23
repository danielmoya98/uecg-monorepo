import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/core/services/next_class_widget.dart';

import '../support/fake_adapter.dart';

void main() {
  final messenger = TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger;
  const channel = MethodChannel('uecg/next_class');
  final calls = <MethodCall>[];

  Map<String, Object?> body(String role) => {
        'success': true,
        'data': {
          'role': role,
          'until': '2027-03-28T23:59:59-04:00',
          'classes': [
            {
              'startsAt': '2027-03-15T08:00:00-04:00',
              'endsAt': '2027-03-15T09:20:00-04:00',
              'subject': 'Física',
              'room': 'Aula 3',
              'teacher': 'Ana Rojas',
              'grade': 'PRIMERO',
              'section': 'A',
            },
          ],
        },
      };

  setUp(() async {
    NextClassWidget.supported = true;
    messenger.setMockMethodCallHandler(channel, (call) async {
      calls.add(call);
      return null;
    });
    await NextClassWidget.clear();
    calls.clear();
  });
  tearDown(() {
    NextClassWidget.supported = false;
    messenger.setMockMethodCallHandler(channel, null);
  });

  test('estudiante: guarda materia, aula y docente; al rato no vuelve a pedir', () async {
    final api = FakeAdapter((_) => (status: 200, body: body('ESTUDIANTE')));
    await NextClassWidget.sync('ESTUDIANTE', dio: dioWith(api));
    await NextClassWidget.sync('ESTUDIANTE', dio: dioWith(api));

    expect(api.requests.single.path, '/timetables/upcoming');
    final saved = jsonDecode(calls.single.arguments as String) as Map;
    final item = (saved['classes'] as List).single as Map;
    expect(item['title'], 'Física');
    expect(item['detail'], 'Aula 3 · Ana Rojas');
    expect(item['start'], DateTime.utc(2027, 3, 15, 12).millisecondsSinceEpoch);
  });

  test('docente: muestra el curso en lugar de su nombre', () {
    final data = body('DOCENTE')['data']! as Map<String, dynamic>;
    expect(((NextClassWidget.payload(data)['classes']! as List).single as Map)['detail'], '1° A · Aula 3');
  });

  test('sin red conserva lo guardado y vuelve a intentar', () async {
    final api = FakeAdapter(FakeAdapter.offline);
    await NextClassWidget.sync('ESTUDIANTE', dio: dioWith(api));
    await NextClassWidget.sync('ESTUDIANTE', dio: dioWith(api));
    expect(api.requests, hasLength(2));
    expect(calls, isEmpty);
  });

  test('si se cierra la sesión mientras responde, no guarda nada', () async {
    final api = FakeAdapter((_) => (status: 200, body: body('ESTUDIANTE')));
    final pending = NextClassWidget.sync('ESTUDIANTE', dio: dioWith(api));
    await NextClassWidget.clear();
    await pending;
    expect(calls.map((c) => c.method), ['clear']);
  });

  test('una cuenta de tutor lo deja vacío y no pide nada', () async {
    final api = FakeAdapter((_) => (status: 200, body: body('ESTUDIANTE')));
    await NextClassWidget.sync('TUTOR', dio: dioWith(api));
    expect(api.requests, isEmpty);
    expect(calls.single.method, 'clear');
  });
}
