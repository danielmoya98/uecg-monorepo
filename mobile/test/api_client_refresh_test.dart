import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';

import 'support/fake_adapter.dart';

typedef _Reply = ({int status, Object? body});

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.init();
    await SecureStorageService.saveToken('vencido');
    await SecureStorageService.saveRefreshToken('r1');
  });

  /// `/notas` responde 401 con el token vencido; [refresh] y [retry] deciden el resto.
  void serve({required _Reply Function(RequestOptions) refresh, _Reply Function(RequestOptions)? retry}) {
    ApiClient.dio.httpClientAdapter = FakeAdapter((o) {
      if (o.path.contains('/auth/refresh')) return refresh(o);
      if (o.headers['Authorization'] == 'Bearer vencido') return (status: 401, body: {});
      return retry?.call(o) ?? (status: 200, body: {'ok': true});
    });
  }

  _Reply renewed(RequestOptions _) => (status: 200, body: {'data': {'accessToken': 'a2', 'refreshToken': 'r2'}});

  Future<void> expectFails() => expectLater(
        ApiClient.dio.get('/notas').timeout(const Duration(seconds: 5)),
        throwsA(isA<DioException>()),
      );

  test('renueva, guarda los tokens nuevos y repite la petición', () async {
    serve(refresh: renewed);
    final res = await ApiClient.dio.get('/notas');
    expect(res.data, {'ok': true});
    expect(await SecureStorageService.getToken(), 'a2');
    expect(await SecureStorageService.getRefreshToken(), 'r2');
  });

  test('al renovar, un formulario con archivo se vuelve a enviar completo', () async {
    final sent = <FormData>[];
    serve(
      refresh: renewed,
      retry: (o) {
        sent.add(o.data as FormData);
        return (status: 201, body: {'ok': true});
      },
    );
    final form = FormData.fromMap({'reason': 'x', 'file': MultipartFile.fromBytes([1, 2, 3], filename: 'c')});
    final res = await ApiClient.dio.post('/notas', data: form);
    expect(res.statusCode, 201);
    expect(sent.single.files.single.value.length, 3);
  });

  test('sin red o con error del servidor al renovar, la cuenta sigue abierta', () async {
    serve(refresh: FakeAdapter.offline);
    await expectFails();
    serve(refresh: (_) => (status: 500, body: {}));
    await expectFails();
    expect(await SecureStorageService.getRefreshToken(), 'r1');
  });

  test('si falla la petición repetida, no se cuelga ni cierra la cuenta', () async {
    serve(refresh: renewed, retry: (_) => (status: 500, body: {}));
    await expectFails();
    expect(await SecureStorageService.getRefreshToken(), 'r2');
  });

  test('si la API rechaza la sesión, se cierra la cuenta', () async {
    serve(refresh: (_) => (status: 403, body: {}));
    await expectFails();
    expect(await SecureStorageService.getToken(), isNull);
    expect(await SecureStorageService.getRefreshToken(), isNull);
  });
}
