import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/network/offline_cache.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/timetables/data/repositories/timetables_repository.dart';

import '../support/fake_adapter.dart';

const _fileKey = 'uecg_offline_copies';
const _grades = '/grades/my-grades';

String _token(String sub) => 'h.${base64Url.encode(utf8.encode(jsonEncode({'sub': sub}))).replaceAll('=', '')}.f';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const storage = FlutterSecureStorage();
  final dio = ApiClient.dio;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.clearAll();
    await SecureStorageService.saveToken(_token('u1'));
  });

  void online(Object? Function(RequestOptions) body, {int status = 200}) =>
      dio.httpClientAdapter = FakeAdapter((o) => (status: status, body: body(o)));
  void offline() => dio.httpClientAdapter = FakeAdapter(FakeAdapter.offline);

  /// La escritura espera un segundo y comprime en otro hilo.
  Future<void> written() => Future<void>.delayed(const Duration(milliseconds: 2500));

  test('sin red responde la última copia, también tras cerrar y abrir la app', () async {
    online((_) => {'success': true, 'data': {'nota': 71}});
    await dio.get(_grades);
    await written();
    final raw = await storage.read(key: _fileKey);
    expect(raw, isNotNull);
    OfflineCache.forget(); // memoria vacía, como al abrir de nuevo
    offline();
    expect((await dio.get(_grades)).data, {'success': true, 'data': {'nota': 71}});
    expect(OfflineCache.servedSince.value, isNotNull);

    online((_) => {'success': true, 'data': {'nota': 80}});
    expect((await dio.get(_grades)).data['data']['nota'], 80);
    expect(OfflineCache.servedSince.value, isNull);
  });

  test('un error del servidor se muestra: no se tapa con la copia', () async {
    online((_) => {'data': 1});
    await dio.get(_grades);
    for (final status in [403, 500]) {
      online((_) => {}, status: status);
      await expectLater(dio.get(_grades), throwsA(isA<DioException>()));
    }
  });

  test('no guarda lo que no es de consulta', () async {
    online((_) => {'data': 1});
    await dio.get('/attendance/my-summary');
    await dio.post(_grades);
    offline();
    await expectLater(dio.get('/attendance/my-summary'), throwsA(isA<DioException>()));
    await expectLater(dio.get(_grades), throwsA(isA<DioException>()));
  });

  test('otra cuenta no ve la copia, y cerrar sesión la borra aunque quede una escritura en curso', () async {
    online((_) => {'data': 'de u1'});
    await dio.get(_grades);
    await SecureStorageService.saveToken(_token('u2'));
    offline();
    await expectLater(dio.get(_grades), throwsA(isA<DioException>()));

    online((_) => {'data': 'de u2'});
    await dio.get(_grades);
    await Future<void>.delayed(const Duration(milliseconds: 1005));
    await SecureStorageService.deleteToken();
    await written();
    expect(await storage.read(key: _fileKey), isNull);
    await SecureStorageService.saveToken(_token('u2'));
    offline();
    await expectLater(dio.get(_grades), throwsA(isA<DioException>()));
  });

  test('la respuesta que llega al renovar la sesión también se guarda', () async {
    await SecureStorageService.saveRefreshToken('r1');
    final renewed = '${_token('u1')}2';
    dio.httpClientAdapter = FakeAdapter((o) {
      if (o.path.contains('/auth/refresh')) return (status: 200, body: {'data': {'accessToken': renewed}});
      return o.headers['Authorization'] == 'Bearer $renewed' ? (status: 200, body: {'data': 9}) : (status: 401, body: {});
    });
    await dio.get(_grades);
    offline();
    expect((await dio.get(_grades)).data, {'data': 9});
  });

  test('sin copia de hoy, el horario sale de la copia de la semana', () async {
    final day = DateTime.now().weekday;
    online((_) => {
          'success': true,
          'data': {
            'slots': [
              for (var d = 1; d <= 7; d++) {'id': '$d', 'dayOfWeek': d, 'subjectName': 'Materia $d'},
            ],
          },
        });
    await TimetablesRepository().getMySchedule();
    offline();
    expect((await TimetablesRepository().getTodaySchedule()).single.subjectName, 'Materia $day');
  });

  test('al ver el horario de hoy también se guarda el de la semana', () async {
    online((_) => {'success': true, 'data': {'slots': []}});
    await TimetablesRepository().getTodaySchedule();
    await Future<void>.delayed(const Duration(milliseconds: 200));
    offline();
    expect(await TimetablesRepository().getMySchedule(), isEmpty);
  });
}
