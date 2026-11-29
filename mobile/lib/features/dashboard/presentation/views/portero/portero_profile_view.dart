import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/reveal.dart';
import '../../../../../core/widgets/swiss_card.dart';
import '../../../../auth/presentation/providers/auth_provider.dart';
import '../../../../auth/presentation/widgets/connected_devices_modal.dart';
import '../../../../auth/presentation/widgets/pin_setup_modal.dart';
import '../../providers/portero_provider.dart';
import '../../widgets/portero_widgets.dart';

/// Perfil del portero: cuenta, jornada del día, seguridad y protocolo de salidas.
class PorteroProfileView extends ConsumerWidget {
  const PorteroProfileView({super.key});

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
        content: const Text('Tendrás que volver a ingresar con tus credenciales para registrar salidas.'),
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
    if (context.mounted) context.go('/welcome');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final user = ref.watch(authProvider).user;
    final summary = ref.watch(porteroSummaryProvider).value;
    final rawName = (user?['fullName'] ?? '').toString().trim();
    final name = rawName.isEmpty ? 'Portería UECG' : PorteroFormat.titleCase(rawName);
    final email = (user?['email'] ?? '').toString().trim();

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        await ref.read(authProvider.notifier).refreshProfile();
        ref.invalidate(porteroSummaryProvider);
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
                      BoxShadow(color: AppTheme.swissBlue.withValues(alpha: 0.28), blurRadius: 20, offset: const Offset(0, 8)),
                    ],
                  ),
                  child: Text(
                    PorteroFormat.initials(name),
                    style: textTheme.displayLarge?.copyWith(fontSize: 32, color: AppTheme.pureWhite, letterSpacing: 0),
                  ),
                ),
                const SizedBox(height: 16),
                Text(name, textAlign: TextAlign.center, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(20)),
                  child: Text('PORTERÍA', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.pureWhite)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          SwissCard(
            index: 1,
            label: 'DATOS DE LA CUENTA',
            content: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _InfoRow(label: 'NOMBRE', value: name),
                _InfoRow(label: 'CORREO INSTITUCIONAL', value: email.isEmpty ? 'No registrado' : email),
              ],
            ),
          ),
          SwissCard(
            index: 2,
            label: 'MI JORNADA DE HOY',
            content: Row(
              children: [
                Expanded(child: _Metric(label: 'SALIDAS', value: '${summary?.total ?? '—'}')),
                Expanded(child: _Metric(label: 'PASILLO', value: '${summary?.hallwayChecks ?? '—'}')),
                Expanded(child: _Metric(label: 'PASES VIGENTES', value: '${summary?.activeTemporaryPasses ?? '—'}')),
              ],
            ),
          ),
          const SwissCard(
            index: 3,
            label: 'PROTOCOLO DE SALIDA',
            content: Column(
              children: [
                _Rule(icon: Icons.child_care_rounded, text: 'Primaria nunca sale sola: solo con tutor autorizado o pase temporal.'),
                _Rule(icon: Icons.badge_outlined, text: 'Pide el C.I. a terceros con pase temporal y verifica que coincida.'),
                _Rule(icon: Icons.directions_walk_rounded, text: 'Secundaria puede salir sola solo si los tutores lo autorizaron en la app.'),
                _Rule(icon: Icons.notifications_active_outlined, text: 'Cada salida avisa al instante a los tutores del estudiante.'),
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
                  subtitle: 'Ingreso veloz al iniciar el turno',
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
                key: const Key('logout-button'),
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

class _Metric extends StatelessWidget {
  const _Metric({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9, color: AppTheme.slateGray)),
        const SizedBox(height: 6),
        Text(value, style: textTheme.displayLarge?.copyWith(fontSize: 24, color: AppTheme.swissBlue, letterSpacing: -0.5)),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
          const SizedBox(height: 4),
          Text(value, style: textTheme.titleMedium?.copyWith(color: AppTheme.inkBlack, fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }
}

class _Rule extends StatelessWidget {
  const _Rule({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: AppTheme.swissBlue),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 12.5, height: 1.35))),
        ],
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
