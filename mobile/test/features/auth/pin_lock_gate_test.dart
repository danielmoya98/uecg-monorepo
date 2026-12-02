import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_lock_gate.dart';

class _FakeAuth extends Auth {
  @override
  AuthState build() => AuthState(user: const {'fullName': 'Nancy Vallejos'});

  @override
  Future<void> refreshProfile() async {}
}

Future<void> _boot({String? token, String? pin, Map<String, Object> prefs = const {}}) async {
  // El servicio guarda el token en memoria: se limpia entre pruebas (con
  // almacenamientos simulados, nunca los reales del sistema).
  SharedPreferences.setMockInitialValues({});
  FlutterSecureStorage.setMockInitialValues({});
  await SecureStorageService.init();
  await SecureStorageService.deleteToken();
  SharedPreferences.setMockInitialValues(prefs);
  FlutterSecureStorage.setMockInitialValues({
    if (token != null) 'uecg_jwt_token': token,
    if (pin != null) 'uecg_quick_pin_hash': pin,
  });
  await SecureStorageService.init();
}

Widget _app() => ProviderScope(
      overrides: [authProvider.overrideWith(_FakeAuth.new)],
      child: const MaterialApp(home: PinLockGate(child: Scaffold(body: Text('PANEL')))),
    );

void main() {
  testWidgets('sin PIN no bloquea', (tester) async {
    await _boot(token: 'jwt');
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pin-lock-field')), findsNothing);
  });

  testWidgets('sin sesión guardada no bloquea aunque quede un PIN', (tester) async {
    await _boot(pin: '1234');
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pin-lock-field')), findsNothing);
  });

  testWidgets('con sesión y PIN pide el PIN; uno malo avisa, el correcto desbloquea', (tester) async {
    await _boot(token: 'jwt', pin: '1234');
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    expect(find.text('Hola, Nancy'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('pin-lock-field')), '0000');
    await tester.pumpAndSettle();
    expect(find.textContaining('PIN incorrecto. Te quedan 4 intentos.'), findsOneWidget);
    expect(await SecureStorageService.pinFailedAttempts(), 1);

    await tester.enterText(find.byKey(const Key('pin-lock-field')), '1234');
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pin-lock-field')), findsNothing);
    expect(find.text('PANEL'), findsOneWidget);
    expect(await SecureStorageService.pinFailedAttempts(), 0);
  });

  test('un PIN viejo en texto plano pasa al almacenamiento cifrado', () async {
    await _boot(token: 'jwt', prefs: {'uecg_quick_pin_hash': '4321'});
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('uecg_quick_pin_hash'), isNull);
    expect(await SecureStorageService.verifyQuickPin('4321'), isTrue);
  });

  test('cerrar sesión borra el PIN', () async {
    await _boot(token: 'jwt', pin: '1234');
    await SecureStorageService.deleteToken();
    expect(await SecureStorageService.hasQuickPin(), isFalse);
    expect(await shouldLockWithPin(), isFalse);
  });
}
