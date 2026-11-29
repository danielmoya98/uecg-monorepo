import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/widgets/connected_devices_modal.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_setup_modal.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';

/// Perfil del tutor: datos reales (`/guardians/me`), hijos vinculados y seguridad.
class ParentProfileView extends ConsumerWidget {
  const ParentProfileView({super.key});

  void _sheet(BuildContext context, Widget child) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => child,
    );
  }

  Future<void> _open(BuildContext context, Uri uri) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final ok = await launchUrl(uri);
      if (!ok) throw Exception('no-launch');
    } catch (_) {
      messenger.showSnackBar(const SnackBar(content: Text('No se pudo abrir la aplicación.')));
    }
  }

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: const Text('¿Cerrar sesión?'),
        content: const Text('Tendrás que volver a ingresar con tus credenciales.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('CANCELAR')),
          TextButton(
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('CERRAR SESIÓN'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await ref.read(authProvider.notifier).logout();
    if (context.mounted) context.go('/welcome');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final authState = ref.watch(authProvider);
    final user = authState.user;
    final profile = ref.watch(guardianProfileProvider).value;

    final guardianName = (profile?.fullName.isNotEmpty ?? false)
        ? profile!.fullName
        : (user?['fullName'] ?? '').toString();
    final displayName = guardianName.trim().isEmpty ? 'Tutor UECG' : toTitleCase(guardianName);
    final email = (user?['email'] ?? '').toString().trim();
    final phone = (user?['phone'] ?? '').toString().trim();
    final initials = displayName
        .split(' ')
        .where((w) => w.isNotEmpty)
        .take(2)
        .map((w) => w[0].toUpperCase())
        .join();
    final children = profile?.children ?? const [];
    final institution = ref.watch(institutionContactProvider).value;

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(guardianProfileProvider);
        ref.invalidate(institutionContactProvider);
        await ref.read(authProvider.notifier).refreshProfile();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
        children: [
          Reveal(
            child: Column(
              children: [
                Container(
                  width: 88,
                  height: 88,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [AppTheme.swissBlue, Color(0xFF2A2AB0)],
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: AppTheme.swissBlue.withValues(alpha: 0.28),
                        blurRadius: 20,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Text(
                    initials.isEmpty ? 'T' : initials,
                    style: textTheme.displayLarge?.copyWith(fontSize: 32, color: AppTheme.pureWhite, letterSpacing: 0),
                  ),
                ),
                const SizedBox(height: 16),
                Text(displayName, textAlign: TextAlign.center, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(20)),
                  child: Text('TUTOR', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.pureWhite)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          SwissCard(
            index: 1,
            label: 'DATOS DE CONTACTO',
            content: Column(
              children: [
                _InfoRow(label: 'NOMBRE COMPLETO', value: displayName),
                _InfoRow(label: 'CORREO', value: email.isEmpty ? 'No registrado' : email, muted: email.isEmpty),
                _InfoRow(label: 'TELÉFONO', value: phone.isEmpty ? 'No registrado' : phone, muted: phone.isEmpty),
              ],
            ),
          ),
          SwissCard(
            index: 2,
            label: 'ESTUDIANTES VINCULADOS',
            content: children.isEmpty
                ? Text('Aún no tienes estudiantes vinculados.', style: textTheme.bodyLarge)
                : Column(
                    children: [
                      for (var i = 0; i < children.length; i++) ...[
                        Row(
                          children: [
                            CircleAvatar(
                              radius: 20,
                              backgroundColor: AppTheme.surfaceTint,
                              child: Text(children[i].initials,
                                  style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(children[i].fullName,
                                      style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                                  Text(children[i].course, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
                                ],
                              ),
                            ),
                          ],
                        ),
                        if (i < children.length - 1) const Divider(height: 24),
                      ],
                    ],
                  ),
          ),
          if (institution != null && institution.hasContact)
            SwissCard(
              index: 3,
              label: 'UNIDAD EDUCATIVA',
              content: Column(
                children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 14),
                      child: Text(institution.name,
                          style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                    ),
                  ),
                  if (institution.phone != null)
                    _ActionTile(
                      icon: Icons.call_outlined,
                      title: 'LLAMAR',
                      subtitle: institution.phone!,
                      onTap: () => _open(context, Uri(scheme: 'tel', path: institution.phone!.replaceAll(' ', ''))),
                    ),
                  if (institution.phone != null && institution.email != null) const Divider(height: 24),
                  if (institution.email != null)
                    _ActionTile(
                      icon: Icons.mail_outline_rounded,
                      title: 'ESCRIBIR',
                      subtitle: institution.email!,
                      onTap: () => _open(context, Uri(scheme: 'mailto', path: institution.email!)),
                    ),
                ],
              ),
            ),
          SwissCard(
            index: 4,
            label: 'SEGURIDAD Y ACCESO',
            content: Column(
              children: [
                _ActionTile(
                  icon: Icons.devices_outlined,
                  title: 'DISPOSITIVOS CONECTADOS',
                  subtitle: 'Ver sesiones activas y cerrar remotas',
                  onTap: () => _sheet(context, const ConnectedDevicesModal()),
                ),
                const Divider(height: 24),
                _ActionTile(
                  icon: Icons.pin_outlined,
                  title: 'PIN DE ACCESO RÁPIDO',
                  subtitle: 'Acceso veloz y modo sin internet',
                  onTap: () => _sheet(context, const PinSetupModal()),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Reveal(
            index: 5,
            child: SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                icon: const Icon(Icons.logout_rounded, size: 18),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppTheme.danger,
                  side: const BorderSide(color: AppTheme.danger, width: 1),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                onPressed: () => _confirmLogout(context, ref),
                label: const Text('CERRAR SESIÓN', style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.5)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value, this.muted = false});

  final String label;
  final String value;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Align(
        alignment: Alignment.centerLeft,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
            const SizedBox(height: 4),
            Text(
              value,
              style: textTheme.titleMedium?.copyWith(
                color: muted ? AppTheme.slateGray : AppTheme.inkBlack,
                fontWeight: muted ? FontWeight.w400 : FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({required this.icon, required this.title, required this.subtitle, required this.onTap});

  final IconData icon;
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
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(color: AppTheme.surfaceTint, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            child: Icon(icon, color: AppTheme.swissBlue, size: 22),
          ),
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
          const Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
        ],
      ),
    );
  }
}
