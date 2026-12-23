import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/parent_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/child_switcher.dart';

import '../../support/fake_adapter.dart';

class _FakeAuth extends Auth {
  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        user: const {'id': 'u1', 'fullName': 'Rosa Choque', 'role': 'PADRE'},
      );

  @override
  Future<void> refreshProfile() async {}
}

void main() {
  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.clearAll();
    await SecureStorageService.saveToken('h.${base64Url.encode(utf8.encode('{"sub":"u1"}'))}.f');
  });

  testWidgets('el tutor ve la copia sin conexión y se actualiza al volver la red', (tester) async {
    tester.view.physicalSize = const Size(640, 6000);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final day = DateTime.now().add(const Duration(days: 3)).toIso8601String().substring(0, 10);
    var exam = 'Fracciones';
    void online() => ApiClient.dio.httpClientAdapter = FakeAdapter((o) => (
          status: 200,
          body: {
            'success': true,
            'data': switch (o.path) {
              '/guardians/me' => {
                  'firstName': 'Rosa',
                  'students': [
                    {'id': 'h1', 'firstName': 'Ana', 'lastName': 'Choque'},
                  ],
                },
              '/agenda/student/h1' => [
                  {'id': 'a', 'date': day, 'kind': 'EXAM', 'title': exam, 'subject': 'Matemática'},
                ],
              _ => <Object>[],
            },
          },
        ));

    Future<void> settle() async {
      for (var i = 0; i < 12; i++) {
        await tester.pump(const Duration(milliseconds: 200));
      }
    }

    Future<void> open() async {
      await tester.pumpWidget(ProviderScope(
        key: UniqueKey(),
        overrides: [authProvider.overrideWith(_FakeAuth.new)],
        child: MaterialApp(
          theme: AppTheme.themeFor(AppPalette.light),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(1.3)),
            child: child!,
          ),
          home: const ParentDashboard(),
        ),
      ));
      await settle();
    }

    online();
    await open();
    expect(find.text('Fracciones'), findsOneWidget);
    expect(find.byType(ChildSwitcher), findsOneWidget);
    expect(find.textContaining('Sin conexión'), findsNothing);

    ApiClient.dio.httpClientAdapter = FakeAdapter(FakeAdapter.offline);
    await open();
    expect(find.text('Fracciones'), findsOneWidget);
    expect(find.textContaining('Sin conexión · última copia: hoy, '), findsOneWidget);

    exam = 'Decimales';
    online();
    await tester.tap(find.byTooltip('Reintentar'));
    await settle();
    expect(find.text('Decimales'), findsOneWidget);
    expect(find.textContaining('Sin conexión'), findsNothing);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 5));
  });
}
