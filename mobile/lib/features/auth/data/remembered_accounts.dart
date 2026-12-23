import 'dart:convert';

import '../../../core/services/secure_storage_service.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// Cuenta con la que ya se entró en este celular. No guarda nada secreto: la
/// contraseña se escribe siempre.
class RememberedAccount {
  const RememberedAccount({required this.identifier, required this.name, required this.role});

  factory RememberedAccount.fromJson(Map<String, dynamic> json) => RememberedAccount(
        identifier: json['identifier'] as String,
        name: json['name'] as String,
        role: json['role'] as String,
      );

  /// Correo o C.I. con el que se inicia sesión.
  final String identifier;
  final String name;
  final String role;

  Map<String, dynamic> toJson() => {'identifier': identifier, 'name': name, 'role': role};

  /// Visible sin haber entrado: «ma•••@uecg.edu.bo», «•••••748».
  String get maskedIdentifier {
    final at = identifier.indexOf('@');
    if (at > 0) return '${identifier.substring(0, at > 2 ? 2 : 1)}•••${identifier.substring(at)}';
    if (identifier.length <= 3) return '•••';
    return '•••••${identifier.substring(identifier.length - 3)}';
  }

  String get initials {
    final words = name.split(' ').where((w) => w.isNotEmpty).toList();
    if (words.isEmpty) return '?';
    return (words.first[0] + (words.length > 1 ? words[1][0] : '')).toUpperCase();
  }

  String get roleLabel => switch (role.toUpperCase()) {
        'DOCENTE' => tr('Docente'),
        'PADRE' || 'TUTOR' => tr('Familia'),
        'ESTUDIANTE' => tr('Estudiante'),
        'PORTERO' => tr('Portería'),
        _ => tr('Personal'),
      };
}

/// Hasta [max] cuentas, de la más reciente a la más antigua (en las familias es
/// común compartir el celular). Sobreviven al cierre de sesión.
abstract final class RememberedAccounts {
  static const max = 3;

  static List<RememberedAccount> list() {
    final raw = SecureStorageService.rememberedAccounts;
    if (raw == null) return const [];
    try {
      return [
        for (final item in jsonDecode(raw) as List) RememberedAccount.fromJson(item as Map<String, dynamic>),
      ];
    } catch (_) {
      return const [];
    }
  }

  static Future<void> remember(String identifier, Map<String, dynamic> user) {
    final id = identifier.trim();
    final name = (user['fullName'] ?? '').toString().trim().replaceAll(RegExp(r'\s+'), ' ');
    return _save([
      RememberedAccount(identifier: id, name: name.isEmpty ? 'Mi cuenta' : name, role: (user['role'] ?? '').toString()),
      ..._without(id),
    ].take(max));
  }

  static Future<void> forget(String identifier) => _save(_without(identifier));

  static Iterable<RememberedAccount> _without(String identifier) =>
      list().where((a) => a.identifier.toLowerCase() != identifier.toLowerCase());

  static Future<void> _save(Iterable<RememberedAccount> accounts) =>
      SecureStorageService.saveRememberedAccounts(jsonEncode([for (final a in accounts) a.toJson()]));
}
