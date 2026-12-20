import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/routes/role_routes.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/onboarding/presentation/screens/onboarding_screen.dart';
import 'package:uecg_app/main.dart';

void main() {
  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.init();
  });

  testWidgets('sin sesión: el splash termina y abre el onboarding', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: UECGApp()));
    expect(find.byType(UECGApp), findsOneWidget);

    // Secuencia completa del splash (trazo 2200 + pausa 250 + salida 450 ms)
    // y transición de ruta.
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    await tester.pump(const Duration(seconds: 1));

    expect(find.byType(OnboardingScreen), findsOneWidget);

    // Desmontar y dejar correr animaciones pendientes para no dejar timers vivos.
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 5));
  });

  group('dashboardPathForRole', () {
    test('cada rol operativo tiene su panel', () {
      expect(dashboardPathForRole('DOCENTE'), '/dashboard/teacher');
      expect(dashboardPathForRole('PADRE'), '/dashboard/parent');
      expect(dashboardPathForRole('tutor'), '/dashboard/parent');
      expect(dashboardPathForRole('PORTERO'), '/dashboard/portero');
      expect(dashboardPathForRole('DIRECTOR'), '/dashboard/director');
      expect(dashboardPathForRole('ESTUDIANTE'), '/dashboard/student');
    });

    test('gestión y roles desconocidos van a la pantalla web, nunca al panel estudiante', () {
      for (final r in ['SUPER_ADMIN', 'SECRETARIA', 'REGENTE', 'ROL_PERSONALIZADO', null, '']) {
        expect(dashboardPathForRole(r), '/dashboard/web-only', reason: '$r');
      }
    });
  });
}
