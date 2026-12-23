import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import '../theme/app_theme.dart';

/// Aviso de cuenta en solo lectura: egresados, estudiantes que no continuaron
/// y tutores sin hijos inscritos. Pueden ver notas y boletines anteriores,
/// pero no hacer trámites.
class ReadOnlyBanner extends StatelessWidget {
  const ReadOnlyBanner({super.key, required this.message});

  final String message;

  /// Lee `readOnly` / `readOnlyReason` del perfil (`GET /users/profile`).
  static Widget fromUser(Map<String, dynamic>? user) {
    if (user?['readOnly'] != true) return const SizedBox.shrink();
    final reason = user?['readOnlyReason']?.toString();
    return ReadOnlyBanner(
      message: (reason == null || reason.isEmpty) ? tr('Tu cuenta es de solo consulta.') : reason,
    );
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.infoSoft,
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.visibility_outlined, color: AppTheme.info, size: 20),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              message,
              style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.info, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
