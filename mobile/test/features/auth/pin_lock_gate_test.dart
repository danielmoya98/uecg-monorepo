import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/services/biometric_service.dart';
import 'package:uecg_app/core/services/secure_storage_service.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_lock_gate.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_setup_modal.dart';

class _FakeAuth extends Auth {
  @override
  AuthState build() => AuthState(user: const {'fullName': 'Nancy Vallejos'});

  @override
  Future<void> refreshProfile() async {}
}

class _FakeBiometric extends BiometricService {
  _FakeBiometric({this.available = true, this.accepts = true, this.changed = false});

  final bool available;
  final bool accepts;
  final bool changed;
  int prompts = 0;
  bool bound = false;

  @override
  Future<bool> isAvailable() async => available;

  @override
  Future<bool> authenticate(String reason, {String cancelLabel = ''}) async {
    prompts++;
    return accepts;
  }

  @override
  Future<void> bindEnrollment() async => bound = true;

  @override
  Future<bool> enrollmentChanged() async => changed;
}

Future<void> _boot({String? token, String? pin, bool biometric = false, Map<String, Object> prefs = const {}}) async {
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
    if (biometric) 'uecg_biometric_unlock': 'true',
  });
  await SecureStorageService.init();
}

Widget _app({BiometricService? biometric, Widget child = const Text('PANEL')}) => ProviderScope(
      overrides: [
        authProvider.overrideWith(_FakeAuth.new),
        biometricServiceProvider.overrideWithValue(biometric ?? _FakeBiometric(available: false)),
      ],
      child: MaterialApp(home: PinLockGate(child: Scaffold(body: child))),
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

  testWidgets('la pantalla de abajo no le quita el teclado al PIN', (tester) async {
    await _boot(token: 'jwt', pin: '1234');
    final below = FocusNode();
    addTearDown(below.dispose);
    await tester.pumpWidget(_app(child: TextField(focusNode: below)));
    await tester.pumpAndSettle();
    below.requestFocus();
    await tester.pumpAndSettle();
    expect(below.hasFocus, isFalse);
    final pin = tester.widget<TextField>(find.byKey(const Key('pin-lock-field')));
    expect(pin.focusNode!.hasFocus, isTrue);
  });

  testWidgets('con huella activada abre sin escribir el PIN', (tester) async {
    await _boot(token: 'jwt', pin: '1234', biometric: true);
    final sensor = _FakeBiometric();
    await tester.pumpWidget(_app(biometric: sensor));
    await tester.pumpAndSettle();
    expect(sensor.prompts, 1);
    expect(find.byKey(const Key('pin-lock-field')), findsNothing);
  });

  testWidgets('huella cancelada: se puede reintentar y el PIN sigue funcionando', (tester) async {
    await _boot(token: 'jwt', pin: '1234', biometric: true);
    final sensor = _FakeBiometric(accepts: false);
    await tester.pumpWidget(_app(biometric: sensor));
    await tester.pumpAndSettle();
    final pin = tester.widget<TextField>(find.byKey(const Key('pin-lock-field')));
    expect(pin.focusNode!.hasFocus, isTrue, reason: 'al cancelar se abre el teclado del PIN');
    await tester.tap(find.byKey(const Key('pin-lock-biometric')));
    await tester.pumpAndSettle();
    expect(sensor.prompts, 2);
    await tester.enterText(find.byKey(const Key('pin-lock-field')), '1234');
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pin-lock-field')), findsNothing);
  });

  testWidgets('si se registró otra huella, la desactiva y exige el PIN', (tester) async {
    await _boot(token: 'jwt', pin: '1234', biometric: true);
    final sensor = _FakeBiometric(changed: true);
    await tester.pumpWidget(_app(biometric: sensor));
    await tester.pumpAndSettle();
    expect(sensor.prompts, 0);
    expect(find.textContaining('Cambiaron las huellas'), findsOneWidget);
    expect(await SecureStorageService.isBiometricUnlockEnabled(), isFalse);
  });

  testWidgets('sin sensor, la opción de huella no aparece al configurar el PIN', (tester) async {
    await _boot(token: 'jwt');
    await tester.pumpWidget(_app(child: const PinSetupModal()));
    await tester.pumpAndSettle();
    expect(find.text('GUARDAR PIN'), findsOneWidget);
    expect(find.byKey(const Key('pin-biometric-switch')), findsNothing);
  });

  testWidgets('la huella se confirma y se activa junto con el PIN', (tester) async {
    await _boot(token: 'jwt');
    final sensor = _FakeBiometric();
    await tester.pumpWidget(_app(biometric: sensor, child: const PinSetupModal()));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('pin-biometric-switch')));
    await tester.pumpAndSettle();
    expect(sensor.prompts, 1);
    expect(await SecureStorageService.isBiometricUnlockEnabled(), isFalse, reason: 'todavía no hay PIN');
    await tester.enterText(find.byType(TextField).first, '1234');
    await tester.enterText(find.byType(TextField).last, '1234');
    await tester.tap(find.text('GUARDAR PIN'));
    await tester.pumpAndSettle();
    expect(sensor.bound, isTrue);
    expect(await SecureStorageService.isBiometricUnlockEnabled(), isTrue);
  });

  test('cerrar sesión borra el PIN y la huella', () async {
    await _boot(token: 'jwt', pin: '1234', biometric: true);
    await SecureStorageService.deleteToken();
    expect(await SecureStorageService.isBiometricUnlockEnabled(), isFalse);
    expect(await SecureStorageService.hasQuickPin(), isFalse);
    expect(await shouldLockWithPin(), isFalse);
  });
}
