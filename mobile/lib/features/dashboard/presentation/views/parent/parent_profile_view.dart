import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:uecg_app/core/theme/text_size_provider.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/level_badge.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/auth/presentation/widgets/connected_devices_modal.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_setup_modal.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/weekly_digest_card.dart';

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
      messenger.showSnackBar(SnackBar(content: Text(tr('No se pudo abrir la aplicación.'))));
    }
  }

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: Text(tr('¿Cerrar sesión?')),
        content: Text(tr('Tendrás que volver a ingresar con tus credenciales.')),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: Text(tr('CANCELAR'))),
          TextButton(
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(tr('CERRAR SESIÓN')),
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
    final authState = ref.watch(authProvider);
    final user = authState.user;
    final profile = ref.watch(guardianProfileProvider).value;

    final guardianName = (profile?.fullName.isNotEmpty ?? false)
        ? profile!.fullName
        : (user?['fullName'] ?? '').toString();
    final displayName = guardianName.trim().isEmpty ? tr('Tutor UECG') : toTitleCase(guardianName);
    final email = (user?['email'] ?? '').toString().trim();
    final phone = (user?['phone'] ?? '').toString().trim();
    final children = profile?.children ?? const [];
    final institution = ref.watch(institutionContactProvider).value;

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(guardianProfileProvider);
        ref.invalidate(institutionContactProvider);
        ref.invalidate(weeklyDigestProvider);
        await ref.read(authProvider.notifier).refreshProfile();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
        children: [
          Reveal(
            child: Column(
              children: [
                PersonAvatar.hero(kind: PersonKind.ofGuardian(relationship: profile?.relationship, gender: user?['gender']?.toString())),
                const SizedBox(height: 16),
                Text(displayName, textAlign: TextAlign.center, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(20)),
                  child: Text(tr('TUTOR'), style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.onBlue)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          SwissCard(
            index: 1,
            label: tr('DATOS DE CONTACTO'),
            content: Column(
              children: [
                _InfoRow(label: tr('NOMBRE COMPLETO'), value: displayName),
                _InfoRow(label: tr('CORREO'), value: email.isEmpty ? tr('No registrado') : email, muted: email.isEmpty),
                _InfoRow(label: tr('TELÉFONO'), value: phone.isEmpty ? tr('No registrado') : phone, muted: phone.isEmpty),
              ],
            ),
          ),
          SwissCard(
            index: 2,
            label: tr('ESTUDIANTES VINCULADOS'),
            content: children.isEmpty
                ? Text(tr('Aún no tienes estudiantes vinculados.'), style: textTheme.bodyLarge)
                : Column(
                    children: [
                      for (var i = 0; i < children.length; i++) ...[
                        Row(
                          children: [
                            PersonAvatar(kind: PersonKind.ofStudent(children[i].gender), size: 44),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(children[i].fullName,
                                      style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                                  Text(children[i].course, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
                                  if (children[i].level != null) ...[
                                    const SizedBox(height: 4),
                                    LevelBadge(level: children[i].level),
                                  ],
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
              label: tr('UNIDAD EDUCATIVA'),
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
                      title: tr('LLAMAR'),
                      subtitle: institution.phone!,
                      onTap: () => _open(context, Uri(scheme: 'tel', path: institution.phone!.replaceAll(' ', ''))),
                    ),
                  if (institution.phone != null && institution.email != null) const Divider(height: 24),
                  if (institution.email != null)
                    _ActionTile(
                      icon: Icons.mail_outline_rounded,
                      title: tr('ESCRIBIR'),
                      subtitle: institution.email!,
                      onTap: () => _open(context, Uri(scheme: 'mailto', path: institution.email!)),
                    ),
                ],
              ),
            ),
          const WeeklyDigestCard(),
          SwissCard(
            label: tr('APARIENCIA'),
            content: const AppearanceSettings(),
          ),
          SwissCard(
            index: 4,
            label: tr('SEGURIDAD Y ACCESO'),
            content: Column(
              children: [
                _ActionTile(
                  icon: Icons.devices_outlined,
                  title: tr('DISPOSITIVOS CONECTADOS'),
                  subtitle: tr('Ver sesiones activas y cerrar remotas'),
                  onTap: () => _sheet(context, const ConnectedDevicesModal()),
                ),
                const Divider(height: 24),
                _ActionTile(
                  icon: Icons.pin_outlined,
                  title: tr('PIN Y HUELLA'),
                  subtitle: tr('Acceso veloz y modo sin internet'),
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
                  side: BorderSide(color: AppTheme.danger, width: 1),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                onPressed: () => _confirmLogout(context, ref),
                label: Text(tr('CERRAR SESIÓN'), style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1.5)),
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
          IconBadge(icon: icon, accent: AppAccent.values[icon.codePoint % AppAccent.values.length], size: 44),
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
