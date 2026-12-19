import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/auth/data/remembered_accounts.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/screens/login_screen.dart';

String? _loggedWith;

class _FakeAuth extends Auth {
  @override
  AuthState build() => AuthState(status: AuthStatus.unauthenticated);

  @override
  Future<bool> login(String identifier, String password) async {
    _loggedWith = '$identifier/$password';
    return false;
  }
}

Future<void> _openLogin(WidgetTester tester, {Size size = const Size(390, 1000), double scale = 1}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(ProviderScope(
    overrides: [authProvider.overrideWith(_FakeAuth.new)],
    child: MaterialApp(
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
        child: child!,
      ),
      home: const LoginScreen(),
    ),
  ));
  await tester.pump(const Duration(seconds: 2));
}

void main() {
  const storage = FlutterSecureStorage();

  setUp(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    _loggedWith = null;
    SharedPreferences.setMockInitialValues({});
    FlutterSecureStorage.setMockInitialValues({});
    await SecureStorageService.init();
    await SecureStorageService.clearAll();
  });

  test('la copia sin cifrar de versiones anteriores pasa al almacenamiento cifrado y se borra', () async {
    SharedPreferences.setMockInitialValues({
      'uecg_jwt_token': 'jwt',
      'uecg_refresh_token': 'refresh',
      'uecg_cached_user_profile': '{"fullName":"Ana"}',
    });
    await SecureStorageService.init();
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getKeys(), isEmpty);
    expect(await storage.read(key: 'uecg_jwt_token'), 'jwt');
    expect(await storage.read(key: 'uecg_refresh_token'), 'refresh');
    expect(await SecureStorageService.getToken(), 'jwt');
    expect(await SecureStorageService.getCachedUser(), '{"fullName":"Ana"}');
  });

  test('guardar la sesión no deja nada en las preferencias; cerrarla borra todo', () async {
    await SecureStorageService.saveToken('jwt');
    await SecureStorageService.saveRefreshToken('refresh');
    await SecureStorageService.saveCachedUser('{}');
    expect((await SharedPreferences.getInstance()).getKeys(), isEmpty);
    await SecureStorageService.deleteToken();
    expect(await storage.readAll(), isEmpty);
    expect(await SecureStorageService.getToken(), isNull);
  });

  test('recuerda hasta 3 cuentas, la última primero, sin duplicar, y sobreviven al cierre de sesión', () async {
    for (final id in ['1111111', 'ana@uecg.edu.bo', '2222222', '3333333', 'ANA@uecg.edu.bo ']) {
      await RememberedAccounts.remember(id, {'fullName': 'Ana  Pérez', 'role': 'DOCENTE'});
    }
    await SecureStorageService.deleteToken();
    expect(RememberedAccounts.list().map((a) => a.identifier), ['ANA@uecg.edu.bo', '3333333', '2222222']);
    await RememberedAccounts.forget('3333333');
    expect(RememberedAccounts.list(), hasLength(2));
    expect(await storage.read(key: 'uecg_remembered_accounts'), isNot(contains('password')));
  });

  test('el usuario se muestra parcialmente oculto', () {
    String masked(String id) => RememberedAccount(identifier: id, name: 'Ana', role: 'PADRE').maskedIdentifier;
    expect(masked('maria@uecg.edu.bo'), 'ma•••@uecg.edu.bo');
    expect(masked('10582748'), '•••••748');
    expect(masked('12'), '•••');
  });

  testWidgets('con una cuenta recordada solo pide la contraseña', (tester) async {
    await RememberedAccounts.remember('10582748', {'fullName': 'Rosa Choque', 'role': 'PADRE'});
    await _openLogin(tester);
    expect(find.text('Rosa Choque'), findsOneWidget);
    expect(find.text('Familia · •••••748'), findsOneWidget);
    expect(find.byKey(const Key('login-identifier')), findsNothing);
    await tester.enterText(find.byKey(const Key('login-password')), 'clave');
    await tester.tap(find.byKey(const Key('login-submit')));
    await tester.pump(const Duration(seconds: 1));
    expect(_loggedWith, '10582748/clave');
  });

  testWidgets('con varias hay que tocar una; se puede usar otra u olvidarlas', (tester) async {
    await RememberedAccounts.remember('111', {'fullName': 'Rosa Choque', 'role': 'PADRE'});
    await RememberedAccounts.remember('222', {'fullName': 'Luis Mamani', 'role': 'ESTUDIANTE'});
    await _openLogin(tester);
    expect(find.byKey(const Key('login-password')), findsNothing);
    await tester.tap(find.text('Luis Mamani'));
    await tester.pump(const Duration(seconds: 1));
    expect(find.byKey(const Key('login-password')), findsOneWidget);

    await tester.tap(find.byKey(const Key('login-switch')));
    await tester.pump(const Duration(seconds: 1));
    expect(find.byKey(const Key('login-identifier')), findsOneWidget);
    await tester.tap(find.byKey(const Key('login-switch')));
    await tester.pump(const Duration(seconds: 1));

    await tester.tap(find.byTooltip('Olvidar la cuenta de Rosa Choque'));
    await tester.pump(const Duration(seconds: 1));
    await tester.tap(find.byTooltip('Olvidar la cuenta de Luis Mamani'));
    await tester.pump(const Duration(seconds: 1));
    expect(RememberedAccounts.list(), isEmpty);
    expect(find.byKey(const Key('login-identifier')), findsOneWidget);
    await tester.pump(const Duration(seconds: 1));
  });

  testWidgets('tres cuentas caben en un celular chico con letra grande', (tester) async {
    for (final id in ['1111111', '2222222', 'maria.fernanda.gutierrez@uecg.edu.bo']) {
      await RememberedAccounts.remember(id, {'fullName': 'María Fernanda Gutiérrez de Mamani', 'role': 'DOCENTE'});
    }
    await _openLogin(tester, size: const Size(320, 568), scale: 1.3);
    expect(tester.takeException(), isNull);
  });
}
