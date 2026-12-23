import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/departure_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/portero_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/offline_card_sheet.dart';

import '../../support/fake_adapter.dart';

String _token(String sub) => 'h.${base64Url.encode(utf8.encode(jsonEncode({'sub': sub}))).replaceAll('=', '')}.f';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const code = 'a1b2:3:0123456789';
  final repo = PorteroRepository();
  final dio = ApiClient.dio;

  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.clearAll();
    await SecureStorageService.saveToken(_token('portero'));
  });

  void offline() => dio.httpClientAdapter = FakeAdapter(FakeAdapter.offline);
  FakeAdapter online() {
    final adapter = FakeAdapter((_) => (
          status: 200,
          body: {
            'success': true,
            'data': {
              'cards': [
                {
                  'code': sha256.convert(utf8.encode(code)).toString().substring(0, 32),
                  'name': 'Mamani Ana',
                  'classroom': 'PRIMERO "A" - SECUNDARIA',
                },
              ],
            },
          },
        ));
    dio.httpClientAdapter = adapter;
    return adapter;
  }

  test('sin internet reconoce el carnet de la lista y no los demás', () async {
    final adapter = online();
    expect(await repo.refreshOfflineCards(), isNotNull);
    await repo.refreshOfflineCards();
    expect(adapter.requests, hasLength(1), reason: 'Con una lista reciente no la vuelve a pedir');

    offline();
    await expectLater(repo.verifyScan(code), throwsA(isA<NoConnection>()));
    final ok = await repo.checkOffline(' $code ');
    expect(ok.status, OfflineScanStatus.valid);
    expect(ok.student!.fullName, 'Mamani Ana');
    // Mismo estudiante, carnet anterior o firma inventada.
    expect((await repo.checkOffline('a1b2:2:0123456789')).status, OfflineScanStatus.unknown);
    expect((await repo.checkOffline('a1b2:3:0123456780')).status, OfflineScanStatus.unknown);
    expect((await repo.checkOffline('temp_pass_a1b2_1:aa')).status, OfflineScanStatus.temporaryPass);
  });

  test('un rechazo del servidor no se confunde con falta de internet', () async {
    online();
    await repo.refreshOfflineCards();
    dio.httpClientAdapter = FakeAdapter((_) => (
          status: 403,
          body: {
            'success': false,
            'error': {'message': 'Este carnet fue REEMPLAZADO'},
          },
        ));
    await expectLater(
      repo.verifyScan(code),
      throwsA(allOf(isNot(isA<NoConnection>()), predicate((e) => '$e'.contains('REEMPLAZADO')))),
    );
  });

  test('sin lista lo dice, y al cerrar sesión se borra', () async {
    offline();
    expect(await repo.refreshOfflineCards(), isNull);
    expect((await repo.checkOffline(code)).status, OfflineScanStatus.noList);
    online();
    await repo.refreshOfflineCards();
    await SecureStorageService.deleteToken();
    await SecureStorageService.saveToken(_token('otro'));
    offline();
    expect((await repo.checkOffline(code)).status, OfflineScanStatus.noList);
  });

  for (final old in [false, true]) {
    testWidgets('muestra a quién pertenece${old ? ' y advierte que la lista es vieja' : ''}', (tester) async {
      tester.view.physicalSize = const Size(640, 1800);
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(MaterialApp(
        theme: AppTheme.themeFor(AppPalette.light),
        builder: (context, child) =>
            MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(1.6)), child: child!),
        home: Scaffold(
          body: SingleChildScrollView(
            child: OfflineCardSheet(
              result: OfflineScanResult(
                OfflineScanStatus.valid,
                student: const ScannedStudent(id: '', fullName: 'Mamani Quispe Ana', classroom: 'PRIMERO "A" - SECUNDARIA', level: 'SECUNDARIA'),
                listAt: DateTime.now().subtract(Duration(hours: old ? 30 : 0)),
              ),
            ),
          ),
        ),
      ));
      expect(find.text('Mamani Quispe Ana'), findsOneWidget);
      expect(find.textContaining('más de un día'), old ? findsOneWidget : findsNothing);
    });
  }
}
