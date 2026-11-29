import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../auth/presentation/providers/auth_provider.dart';

/// Pantalla para roles administrativos (Director, Super Admin, etc.) cuya
/// gestión se hace desde el panel web.
class WebOnlyScreen extends ConsumerWidget {
  const WebOnlyScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final role = ref.watch(authProvider).user?['role'] ?? '';
    return Scaffold(
      backgroundColor: AppTheme.pureWhite,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.desktop_windows_outlined, size: 40, color: AppTheme.swissBlue),
              const SizedBox(height: 20),
              Text('PANEL $role'.toUpperCase(),
                  style: const TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.4, fontSize: 14)),
              const SizedBox(height: 12),
              const Text(
                'Tu rol se gestiona desde el panel web de la unidad educativa. '
                'Ingresa desde una computadora; también puedes autorizar el acceso web escaneando el QR desde esta app.',
                style: TextStyle(color: AppTheme.slateGray, height: 1.5),
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () => context.push('/scanner/web-login'),
                  child: const Text('ESCANEAR QR DE ACCESO WEB'),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: () async {
                    await ref.read(authProvider.notifier).logout();
                    if (context.mounted) context.go('/welcome');
                  },
                  child: const Text('CERRAR SESIÓN'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
