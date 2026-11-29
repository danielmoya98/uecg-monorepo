import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'auth_provider.dart';

/// Identificador estable del usuario en sesión (null si no hay sesión).
///
/// Los providers con datos personales (notas, horario, asistencia,
/// notificaciones) lo observan: al cambiar de cuenta se recrean y no muestran
/// datos del usuario anterior.
final currentUserIdProvider = Provider<String?>((ref) {
  return ref.watch(authProvider.select((state) {
    final user = state.user;
    if (user == null) return null;
    return (user['id'] ?? user['email'] ?? user['ci'])?.toString();
  }));
});
