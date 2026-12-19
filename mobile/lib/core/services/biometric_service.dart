import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:local_auth/local_auth.dart';
import 'package:local_auth_android/local_auth_android.dart';
import 'package:local_auth_darwin/local_auth_darwin.dart';

/// Huella o rostro del sistema. Nunca lanza: si algo falla, queda el PIN.
class BiometricService {
  final _auth = LocalAuthentication();
  static const _channel = MethodChannel('uecg/biometric');

  /// Hay sensor y al menos una huella (o rostro) registrada en el equipo.
  Future<bool> isAvailable() async {
    try {
      return await _auth.canCheckBiometrics && (await _auth.getAvailableBiometrics()).isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  /// Muestra el diálogo del sistema. `false` si se cancela, falla o se bloquea por intentos.
  Future<bool> authenticate(String reason, {String cancelLabel = 'Usar mi PIN'}) async {
    try {
      return await _auth.authenticate(
        localizedReason: reason,
        biometricOnly: true,
        authMessages: [
          AndroidAuthMessages(signInTitle: 'U.E. Ernesto Che Guevara', signInHint: '', cancelButton: cancelLabel),
          const IOSAuthMessages(localizedFallbackTitle: ''),
        ],
      );
    } catch (_) {
      return false;
    }
  }

  /// Recuerda qué huellas hay ahora, para detectar si después se agrega otra.
  Future<void> bindEnrollment() async {
    try {
      await _channel.invokeMethod<void>('bind');
    } on MissingPluginException {
      // Solo Android lo detecta.
    }
  }

  /// Se registró otra huella desde que se activó la opción. Ante la duda, `true`.
  Future<bool> enrollmentChanged() async {
    try {
      return await _channel.invokeMethod<bool>('changed') ?? true;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return true;
    }
  }
}

final biometricServiceProvider = Provider<BiometricService>((_) => BiometricService());
