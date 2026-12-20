import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/theme/theme_mode_provider.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/widgets/connected_devices_modal.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_setup_modal.dart';
import '../../widgets/portero_widgets.dart';

/// Perfil del director: cuenta, acceso al panel web, seguridad y cierre de sesión.
class DirectorProfileView extends ConsumerWidget {
  const DirectorProfileView({super.key});

  void _sheet(BuildContext context, Widget child) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => child,
    );
  }

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: const Text('¿Cerrar sesión?'),
        content: const Text('Dejarás de recibir los avisos de solicitudes en este celular.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('CANCELAR')),
          TextButton(
            key: const Key('logout-confirm'),
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('CERRAR SESIÓN'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await ref.read(authProvider.notifier).logout();
    if (context.mounted) context.go('/login');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final user = ref.watch(authProvider).user;
    final rawName = (user?['fullName'] ?? '').toString().trim();
    final email = (user?['email'] ?? '').toString().trim();

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () => ref.read(authProvider.notifier).refreshProfile(),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
        children: [
          Center(child: PersonAvatar.hero(kind: PersonKind.staff)),
          const SizedBox(height: 16),
          Text(
            rawName.isEmpty ? 'Dirección' : PorteroFormat.titleCase(rawName),
            textAlign: TextAlign.center,
            style: textTheme.headlineMedium?.copyWith(fontSize: 22),
          ),
          const SizedBox(height: 4),
          Text(
            email.isEmpty ? 'DIRECCIÓN' : email,
            textAlign: TextAlign.center,
            style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.slateGray),
          ),
          const SizedBox(height: 28),
          const SwissCard(label: 'APARIENCIA', content: ThemeModeSelector()),
          SwissCard(
            index: 1,
            label: 'SEGURIDAD Y ACCESO',
            content: Column(
              children: [
                _ActionTile(
                  icon: Icons.qr_code_scanner_rounded,
                  accent: AppAccent.indigo,
                  title: 'ENTRAR AL PANEL WEB',
                  subtitle: 'Escanea el QR que muestra la computadora',
                  onTap: () => context.push('/scanner/web-login'),
                ),
                const Divider(height: 24),
                _ActionTile(
                  icon: Icons.devices_outlined,
                  accent: AppAccent.teal,
                  title: 'DISPOSITIVOS CONECTADOS',
                  subtitle: 'Ver sesiones activas y cerrar remotas',
                  onTap: () => _sheet(context, const ConnectedDevicesModal()),
                ),
                const Divider(height: 24),
                _ActionTile(
                  icon: Icons.pin_outlined,
                  accent: AppAccent.violet,
                  title: 'PIN Y HUELLA',
                  subtitle: 'Ingreso rápido en este celular',
                  onTap: () => _sheet(context, const PinSetupModal()),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            key: const Key('logout-button'),
            icon: const Icon(Icons.logout_rounded, size: 18),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppTheme.danger,
              side: BorderSide(color: AppTheme.danger),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
              padding: const EdgeInsets.symmetric(vertical: 16),
            ),
            onPressed: () => _confirmLogout(context, ref),
            label: const Text('CERRAR SESIÓN', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.5)),
          ),
        ],
      ),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({
    required this.icon,
    required this.accent,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final AppAccent accent;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return InkWell(
      borderRadius: BorderRadius.circular(AppTheme.radiusSm),
      onTap: onTap,
      child: Row(
        children: [
          IconBadge(icon: icon, accent: accent, size: 44),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: textTheme.labelSmall?.copyWith(fontSize: 11, color: AppTheme.inkBlack)),
                const SizedBox(height: 3),
                Text(subtitle, style: textTheme.bodyLarge?.copyWith(fontSize: 12)),
              ],
            ),
          ),
          Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
        ],
      ),
    );
  }
}
