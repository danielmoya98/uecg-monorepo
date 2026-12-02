// Pruebas E2E REALES de la app: se ejecuta la app completa (Windows) contra la API
// local, se inicia sesión por la pantalla de login con cada rol y se recorren sus
// pestañas. Falla si alguna vista muestra un error, si hay desbordes de diseño o
// si el flujo no llega a la pantalla esperada.
//
//   flutter test integration_test/app_e2e_test.dart -d windows \
//     --dart-define-from-file=integration_test/it_env.json
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:uecg_app/core/routes/app_router.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/features/auth/presentation/screens/login_screen.dart';
import 'package:uecg_app/features/dashboard/data/repositories/portero_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_card_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/parent_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/portero_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/student_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/teacher_dashboard.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/web_only_screen.dart';
import 'package:uecg_app/features/onboarding/presentation/screens/welcome_screen.dart';
import 'package:uecg_app/main.dart';

import 'support/it_env.dart';

/// Avanza frames durante [d] (no usa pumpAndSettle: hay animaciones continuas).
Future<void> pumpFor(WidgetTester tester, Duration d) async {
  final end = DateTime.now().add(d);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// Espera hasta que [finder] aparezca (datos reales: depende de la red).
Future<void> waitFor(WidgetTester tester, Finder finder, {Duration timeout = const Duration(seconds: 25)}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 200));
    if (finder.evaluate().isNotEmpty) return;
  }
  final visible = find.byType(SnackBar).evaluate().map((e) {
    final content = (e.widget as SnackBar).content;
    return content is Text ? content.data : content.toString();
  }).join(' | ');
  throw TestFailure('No apareció: $finder${visible.isEmpty ? '' : ' · mensaje en pantalla: $visible'}');
}

/// Ninguna vista del panel (pestañas visibles u ocultas) muestra un error de carga.
void expectNoErrorStates(String where) {
  final errors = find.byType(AppErrorState, skipOffstage: false).evaluate();
  if (errors.isNotEmpty) {
    final messages = errors.map((e) => (e.widget as AppErrorState).message).join(' | ');
    fail('$where muestra error(es): $messages');
  }
}

Future<void> startApp(WidgetTester tester) async {
  await SecureStorageService.deleteToken();
  await SecureStorageService.setOnboardingSeen(true);
  // Tamaño de teléfono (390×844) para validar el diseño móvil.
  tester.view.physicalSize = const Size(1170, 2532);
  tester.view.devicePixelRatio = 3;
  await tester.pumpWidget(ProviderScope(key: UniqueKey(), child: const UECGApp()));
  AppRouter.router.go('/login');
  await waitFor(tester, find.byType(LoginScreen));
}

Future<void> loginAs(WidgetTester tester, String role) async {
  await ItSession.paceLogin();
  await tester.enterText(find.byKey(const Key('login-identifier')), ItEnv.email(role));
  await tester.enterText(find.byKey(const Key('login-password')), ItEnv.password);
  await tester.tap(find.byKey(const Key('login-submit')));
  await pumpFor(tester, const Duration(milliseconds: 500));
}

Future<void> openTab(WidgetTester tester, String label) async {
  await tester.tap(find.text(label).last);
  await pumpFor(tester, const Duration(seconds: 3));
}

Future<void> logoutFromProfile(WidgetTester tester) async {
  final button = find.widgetWithText(OutlinedButton, 'CERRAR SESIÓN');
  await tester.scrollUntilVisible(button, 300, scrollable: find.byType(Scrollable).hitTestable().first);
  await tester.tap(button);
  await pumpFor(tester, const Duration(milliseconds: 800));
  await tester.tap(find.widgetWithText(TextButton, 'CERRAR SESIÓN'));
  await waitFor(tester, find.byType(WelcomeScreen));
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  late String studentQrToken;
  late String studentLastName;

  setUpAll(() async {
    ItEnv.ensureConfigured();
    await SecureStorageService.init();
    // Token real del carnet del alumno IT (lo que el portero escanearía).
    final student = await ItSession.of('estudiante');
    final card = await StudentCardRepository(dio: student.dio).getMyCard();
    studentQrToken = card.token!;
    studentLastName = card.fullName.split(' ').last;
    await ItSession.of('portero');
  });

  tearDown(() async {
    await SecureStorageService.deleteToken();
  });

  testWidgets('Login: credenciales incorrectas muestran el error y no entran', (tester) async {
    await startApp(tester);
    await ItSession.paceLogin();
    await tester.enterText(find.byKey(const Key('login-identifier')), ItEnv.email('portero'));
    await tester.enterText(find.byKey(const Key('login-password')), 'clave-incorrecta');
    await tester.tap(find.byKey(const Key('login-submit')));
    await waitFor(tester, find.textContaining('Credenciales incorrectas'));
    expect(find.byType(PorteroDashboard), findsNothing);
  });

  testWidgets('Portero: inicio, salida por código manual, pasillo, historial y perfil', (tester) async {
    final porterApi = PorteroRepository(dio: (await ItSession.of('portero')).dio);
    final before = await porterApi.dailySummary();

    await startApp(tester);
    await loginAs(tester, 'portero');
    await waitFor(tester, find.byType(PorteroDashboard));
    await waitFor(tester, find.byKey(const Key('portero-stat-total')));
    expect(find.text('ESCANEAR SALIDA'), findsOneWidget);
    expect(find.text('CÓMO SALIERON'), findsOneWidget);
    expectNoErrorStates('Inicio del portero');

    // Salida: desde el botón principal → escáner → código manual.
    await tester.tap(find.byKey(const Key('portero-scan-departure')));
    await pumpFor(tester, const Duration(seconds: 2));
    await tester.tap(find.byKey(const Key('portero-manual-entry')));
    await pumpFor(tester, const Duration(milliseconds: 800));
    await tester.enterText(find.byKey(const Key('portero-manual-code')), studentQrToken);
    await tester.tap(find.byKey(const Key('portero-manual-submit')));
    await waitFor(tester, find.byKey(const Key('departure-sheet')));
    expect(find.text('¿QUIÉN RETIRA?'), findsOneWidget);

    await tester.tap(find.byKey(const Key('departure-option-0')));
    await pumpFor(tester, const Duration(milliseconds: 500));
    await tester.enterText(find.byKey(const Key('departure-notes')), '${ItEnv.mark} E2E salida');
    await tester.ensureVisible(find.byKey(const Key('departure-confirm')));
    await tester.tap(find.byKey(const Key('departure-confirm')));
    await waitFor(tester, find.byKey(const Key('departure-receipt')));
    expect(find.text('SALIDA REGISTRADA'), findsOneWidget);
    await tester.tap(find.byKey(const Key('departure-done')));
    await pumpFor(tester, const Duration(seconds: 1));

    // Control de pasillo.
    await tester.tap(find.text('PASILLO'));
    await pumpFor(tester, const Duration(milliseconds: 500));
    await tester.tap(find.byKey(const Key('portero-manual-entry')));
    await pumpFor(tester, const Duration(milliseconds: 800));
    await tester.enterText(find.byKey(const Key('portero-manual-code')), studentQrToken);
    await tester.tap(find.byKey(const Key('portero-manual-submit')));
    await waitFor(tester, find.byKey(const Key('hallway-sheet')));
    await tester.tap(find.byKey(const Key('hallway-pass-switch')));
    await tester.tap(find.byKey(const Key('hallway-confirm')));
    await waitFor(tester, find.byKey(const Key('hallway-result')));
    expect(find.text('DEBERÍA ESTAR EN'), findsOneWidget);
    await tester.tap(find.byKey(const Key('hallway-done')));
    await pumpFor(tester, const Duration(seconds: 1));

    // La API registró ambas acciones.
    final after = await porterApi.dailySummary();
    expect(after.total, before.total + 1);
    expect(after.hallwayChecks, before.hallwayChecks + 1);

    // Historial: aparece la salida y se abre su detalle.
    await openTab(tester, 'HISTORIAL');
    await waitFor(tester, find.byKey(const Key('history-list')));
    expectNoErrorStates('Historial del portero');
    await tester.enterText(find.byKey(const Key('history-search')), studentLastName);
    await pumpFor(tester, const Duration(milliseconds: 500));
    final rows = find.descendant(of: find.byKey(const Key('history-list')), matching: find.byType(InkWell));
    expect(rows, findsWidgets);
    await tester.tap(rows.first);
    await waitFor(tester, find.byKey(const Key('departure-detail')));
    expect(find.text('RETIRADO POR'), findsOneWidget);
    await tester.tapAt(const Offset(20, 20)); // cierra la hoja
    await pumpFor(tester, const Duration(seconds: 1));

    // Inicio refleja la salida nueva.
    await openTab(tester, 'INICIO');
    await waitFor(tester, find.text('${after.total}'));

    await openTab(tester, 'PERFIL');
    expect(find.text('PROTOCOLO DE SALIDA'), findsOneWidget);
    expectNoErrorStates('Perfil del portero');
    await logoutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 5)));

  testWidgets('Tutor: inicio, seguimiento, salidas, avisos y perfil sin errores', (tester) async {
    await startApp(tester);
    await loginAs(tester, 'padre');
    await waitFor(tester, find.byType(ParentDashboard));
    await pumpFor(tester, const Duration(seconds: 4));
    expectNoErrorStates('Inicio del tutor');
    for (final tab in ['SEGUIM.', 'SALIDAS', 'AVISOS', 'PERFIL']) {
      await openTab(tester, tab);
      expectNoErrorStates('Tutor › $tab');
    }
    await logoutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 3)));

  testWidgets('Estudiante: inicio, notas, horario y perfil sin errores', (tester) async {
    await startApp(tester);
    await loginAs(tester, 'estudiante');
    await waitFor(tester, find.byType(StudentDashboard));
    await pumpFor(tester, const Duration(seconds: 4));
    expectNoErrorStates('Inicio del estudiante');
    for (final tab in ['NOTAS', 'HORARIO', 'PERFIL']) {
      await openTab(tester, tab);
      expectNoErrorStates('Estudiante › $tab');
    }
    await logoutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 3)));

  testWidgets('Docente: inicio, cursos, asistencia y perfil sin errores', (tester) async {
    await startApp(tester);
    await loginAs(tester, 'docente');
    await waitFor(tester, find.byType(TeacherDashboard));
    await pumpFor(tester, const Duration(seconds: 4));
    expectNoErrorStates('Inicio del docente');
    for (final tab in ['CURSOS', 'ASISTENCIA', 'PERFIL']) {
      await openTab(tester, tab);
      expectNoErrorStates('Docente › $tab');
    }
    await logoutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 3)));

  testWidgets('Director: va a la pantalla «usa el panel web», no a un panel móvil', (tester) async {
    await startApp(tester);
    await loginAs(tester, 'director');
    await waitFor(tester, find.byType(WebOnlyScreen));
    expect(find.byType(StudentDashboard), findsNothing);
    expect(find.text('ESCANEAR QR DE ACCESO WEB'), findsOneWidget);
  }, timeout: const Timeout(Duration(minutes: 2)));
}
