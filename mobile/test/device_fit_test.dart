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
import 'package:uecg_app/features/auth/presentation/screens/forgot_password_screen.dart';
import 'package:uecg_app/features/auth/presentation/screens/login_screen.dart';
import 'package:uecg_app/features/auth/presentation/screens/register_screen.dart';
import 'package:uecg_app/features/auth/presentation/screens/request_access_screen.dart';
import 'package:uecg_app/features/auth/presentation/screens/setup_password_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/director_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/parent_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/portero_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/student_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/teacher_dashboard.dart';
import 'package:uecg_app/features/onboarding/presentation/screens/onboarding_screen.dart';
import 'package:uecg_app/features/onboarding/presentation/screens/welcome_screen.dart';

import 'support/fake_adapter.dart';

/// Ajuste en la gama de teléfonos reales (complementa `redmi_fit_test.dart`):
/// ninguna pantalla puede desbordarse en celulares chicos, con el texto del
/// sistema ampliado, en horizontal ni en tablet.
const _devices = <String, (Size, double)>{
  'chico 320x568': (Size(320, 568), 1.0),
  'chico 320x568 texto 1.3': (Size(320, 568), 1.3),
  'chico 320x568 texto 1.7': (Size(320, 568), 1.7),
  'angosto 360x640 texto 2.0': (Size(360, 640), 2.0),
  'horizontal 780x360': (Size(780, 360), 1.0),
  'tablet 800x1280': (Size(800, 1280), 1.0),
};

class _FakeAuth extends Auth {
  _FakeAuth(this.user);
  final Map<String, dynamic>? user;

  @override
  AuthState build() => user == null
      ? AuthState(status: AuthStatus.unauthenticated)
      : AuthState(status: AuthStatus.authenticated, user: user);
}

final _screens = <String, (Map<String, dynamic>?, Widget)>{
  'estudiante': (
    {
      'fullName': 'María Fernanda Quispe Mamani',
      'role': 'ESTUDIANTE',
      'gender': 'FEMENINO',
      'email': 'maria.quispe@uecg.edu.bo',
      'ci': '1234567'
    },
    const StudentDashboard(),
  ),
  'docente': (
    {'fullName': 'Juan Carlos Rodríguez Gutiérrez', 'role': 'DOCENTE', 'email': 'juan.rodriguez@uecg.edu.bo'},
    const TeacherDashboard(),
  ),
  'tutor': (
    {
      'fullName': 'Rosa Elena Choque de Mamani',
      'role': 'PADRE',
      'gender': 'FEMENINO',
      'email': 'rosa.choque@gmail.com'
    },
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
  'bienvenida': (null, const WelcomeScreen()),
  'onboarding': (null, const OnboardingScreen()),
  'login': (null, const LoginScreen()),
  'registro': (null, const RegisterScreen()),
  'recuperar clave': (null, const ForgotPasswordScreen()),
  'crear clave': (null, const SetupPasswordScreen(setupToken: 'tk')),
  'solicitar acceso': (null, const RequestAccessScreen()),
};

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 200));
  }
}

void main() {
  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.init();
    await SecureStorageService.saveRememberedAccounts('[]');
    ApiClient.dio.httpClientAdapter = FakeAdapter((_) => (status: 200, body: {'success': true, 'data': []}));
  });

  for (final device in _devices.entries) {
    for (final screen in _screens.entries) {
      testWidgets('${screen.key} cabe en ${device.key}', (tester) async {
        final (size, scale) = device.value;
        tester.view.physicalSize = size * 2;
        tester.view.devicePixelRatio = 2;
        addTearDown(tester.view.reset);

        final overflows = <String>[];
        final others = <String>[];
        final previous = FlutterError.onError;
        FlutterError.onError = (details) {
          final text = details.exceptionAsString();
          if (text.contains('overflowed')) {
            // Dónde se creó el widget que se desborda (lib/...dart:línea).
            final where = RegExp(r'lib/[\w/]+\.dart:\d+').firstMatch(details.toString())?.group(0) ?? '?';
            overflows.add('$text  @ $where');
          } else {
            others.add(details.exceptionAsString().split('\n').first);
          }
        };
        addTearDown(() => FlutterError.onError = previous);

        final (user, widget) = screen.value;
        await tester.pumpWidget(
          ProviderScope(
            overrides: [authProvider.overrideWith(() => _FakeAuth(user))],
            child: MaterialApp(
              theme: AppTheme.themeFor(AppPalette.light),
              builder: (context, child) => MediaQuery(
                data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
                child: AppThemeScope(child: child!),
              ),
              home: widget,
            ),
          ),
        );
        await _settle(tester);

        Future<void> scrollAll() async {
          final scrollables = find.byType(Scrollable);
          if (scrollables.evaluate().isNotEmpty) {
            await tester.drag(scrollables.first, const Offset(0, -2000), warnIfMissed: false);
            await tester.pump(const Duration(milliseconds: 400));
          }
        }

        final tabs = find.descendant(of: find.byType(SwissBottomNavBar), matching: find.byType(InkResponse));
        final count = tabs.evaluate().length;
        if (count == 0) await scrollAll();
        for (var t = 0; t < count; t++) {
          await tester.tap(tabs.at(t), warnIfMissed: false);
          await _settle(tester);
          await scrollAll();
        }

        await tester.pumpWidget(const SizedBox());
        await tester.pump(const Duration(seconds: 5));
        AppTheme.usePalette(AppPalette.light);

        FlutterError.onError = previous;
        expect(overflows.toSet().toList(), isEmpty);
        expect(others.toSet().toList(), isEmpty);
      });
    }
  }
}
