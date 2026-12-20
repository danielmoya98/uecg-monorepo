import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/theme/theme_mode_provider.dart';
import 'package:uecg_app/core/widgets/swiss_bottom_nav_bar.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/director_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/parent_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/portero_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/student_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/teacher_dashboard.dart';

import 'support/fake_adapter.dart';

/// Pantalla del Redmi Note 10 Pro: 1080x2400 a 2.75x ≈ 393x873 dp.
const _redmi = Size(393, 873);

class _FakeAuth extends Auth {
  _FakeAuth(this.user);
  final Map<String, dynamic> user;

  @override
  AuthState build() => AuthState(status: AuthStatus.authenticated, user: user);
}

final _users = <String, (Map<String, dynamic>, Widget)>{
  'estudiante': (
    {'fullName': 'María Fernanda Quispe Mamani', 'role': 'ESTUDIANTE', 'gender': 'FEMENINO', 'email': 'maria.quispe@uecg.edu.bo', 'ci': '1234567'},
    const StudentDashboard(),
  ),
  'docente': (
    {'fullName': 'Juan Carlos Rodríguez Gutiérrez', 'role': 'DOCENTE', 'email': 'juan.rodriguez@uecg.edu.bo'},
    const TeacherDashboard(),
  ),
  'tutor': (
    {'fullName': 'Rosa Elena Choque de Mamani', 'role': 'PADRE', 'gender': 'FEMENINO', 'email': 'rosa.choque@gmail.com'},
    const ParentDashboard(),
  ),
  'portero': (
    {'fullName': 'Pedro Pablo Condori Apaza', 'role': 'PORTERO', 'email': 'pedro.condori@uecg.edu.bo'},
    const PorteroDashboard(),
  ),
  'director': (
    {'fullName': 'Ana María Villarroel Gutiérrez', 'role': 'DIRECTOR', 'email': 'ana.villarroel@uecg.edu.bo'},
    const DirectorDashboard(),
  ),
};

void main() {
  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.init();
    // Sin servidor: todas las listas llegan vacías.
    ApiClient.dio.httpClientAdapter = FakeAdapter((_) => (status: 200, body: {'success': true, 'data': []}));
  });

  for (final entry in _users.entries) {
    for (final scale in [1.0, 1.3]) {
      for (final mode in [ThemeMode.light, ThemeMode.dark]) {
        testWidgets('${entry.key} cabe en el Redmi (texto x$scale, ${mode.name})', (tester) async {
          tester.view.physicalSize = _redmi * 2.75;
          tester.view.devicePixelRatio = 2.75;
          addTearDown(tester.view.reset);

          final overflows = <String>[];
          final previous = FlutterError.onError;
          FlutterError.onError = (details) {
            final text = details.exceptionAsString();
            if (text.contains('overflowed')) {
              final where = details.informationCollector?.call().take(3).map((e) => e.toString()).join(' | ') ?? '';
              overflows.add('$text  @ $where');
            }
          };
          addTearDown(() => FlutterError.onError = previous);

          final (user, screen) = entry.value;
          await tester.pumpWidget(
            ProviderScope(
              overrides: [authProvider.overrideWith(() => _FakeAuth(user))],
              child: MaterialApp(
                theme: AppTheme.themeFor(AppPalette.light),
                darkTheme: AppTheme.themeFor(AppPalette.dark),
                themeMode: mode,
                builder: (context, child) => MediaQuery(
                  data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
                  child: AppThemeScope(child: child!),
                ),
                home: screen,
              ),
            ),
          );
          for (var i = 0; i < 10; i++) {
            await tester.pump(const Duration(milliseconds: 200));
          }

          final tabs = find.descendant(of: find.byType(SwissBottomNavBar), matching: find.byType(InkResponse));
          final count = tabs.evaluate().length;
          for (var t = 0; t < count; t++) {
            await tester.tap(tabs.at(t), warnIfMissed: false);
            for (var i = 0; i < 10; i++) {
              await tester.pump(const Duration(milliseconds: 200));
            }
            // Recorrer la pestaña completa: lo que queda bajo el pliegue también cuenta.
            final scrollables = find.byType(Scrollable);
            if (scrollables.evaluate().isNotEmpty) {
              await tester.drag(scrollables.first, const Offset(0, -2000), warnIfMissed: false);
              await tester.pump(const Duration(milliseconds: 400));
            }
          }

          await tester.pumpWidget(const SizedBox());
          await tester.pump(const Duration(seconds: 5));
          AppTheme.usePalette(AppPalette.light);

          expect(overflows.toSet().toList(), isEmpty);
        });
      }
    }
  }
}
