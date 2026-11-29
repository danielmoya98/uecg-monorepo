import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/reveal.dart';
import '../../../../../core/widgets/swiss_card.dart';
import '../../../../auth/presentation/providers/auth_provider.dart';
import '../../../../auth/presentation/widgets/connected_devices_modal.dart';
import '../../../../auth/presentation/widgets/pin_setup_modal.dart';
import '../../providers/grades_provider.dart';
import '../../utils/grade_insights.dart';
import '../../widgets/student_card_sheet.dart';
import '../../widgets/student_discipline_sheet.dart';

/// Perfil del estudiante. Datos de `GET /users/profile` (cacheados offline)
/// y del boletín (`/grades/my-grades`) para el curso.
class StudentProfileView extends ConsumerWidget {
  const StudentProfileView({super.key});

  void _showConnectedDevices(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const ConnectedDevicesModal(),
    );
  }

  void _showPinSetup(BuildContext context) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const PinSetupModal(),
    );
  }

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
        title: const Text('¿Cerrar sesión?'),
        content: const Text('Tendrás que volver a ingresar con tus credenciales o tu carnet QR.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('CANCELAR'),
          ),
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
    final classroom = ref.watch(studentGradesProvider).maybeWhen(
          data: (report) => report.classroomLabel,
          orElse: () => '',
        );

    final fullName = (user?['fullName'] ?? '').toString().trim();
    final displayName = fullName.isEmpty ? 'Estudiante UECG' : toTitleCase(fullName);
    final ci = (user?['ci'] ?? '').toString().trim();
    final email = (user?['email'] ?? '').toString().trim();
    final phone = (user?['phone'] ?? '').toString().trim();
    final initials = displayName
        .split(' ')
        .where((w) => w.isNotEmpty)
        .take(2)
        .map((w) => w[0].toUpperCase())
        .join();

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () => ref.read(authProvider.notifier).refreshProfile(),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
        children: [
          if (authState.isOffline)
            Reveal(
              child: Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  color: AppTheme.warningSoft,
                  borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.cloud_off_rounded, size: 18, color: AppTheme.warning),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Sin conexión: mostrando los últimos datos guardados.',
                        style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.warning),
                      ),
                    ),
                  ],
                ),
              ),
            ),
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
                    initials.isEmpty ? 'U' : initials,
                    style: textTheme.displayLarge?.copyWith(fontSize: 32, color: AppTheme.pureWhite, letterSpacing: 0),
                  ),
                ),
                const SizedBox(height: 16),
                Text(displayName, textAlign: TextAlign.center, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
                const SizedBox(height: 8),
                Wrap(
                  alignment: WrapAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _Tag(text: 'ESTUDIANTE', filled: true),
                    if (classroom.trim().isNotEmpty) _Tag(text: classroom.toUpperCase()),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          SwissCard(
            index: 1,
            label: 'DATOS PERSONALES',
            content: Column(
              children: [
                _InfoRow(label: 'NOMBRES Y APELLIDOS', value: displayName),
                _InfoRow(label: 'DOCUMENTO DE IDENTIDAD (CI)', value: ci.isEmpty ? 'No registrado' : ci, muted: ci.isEmpty),
                if (email.isNotEmpty) _InfoRow(label: 'CORREO', value: email),
                if (phone.isNotEmpty) _InfoRow(label: 'TELÉFONO', value: phone),
              ],
            ),
          ),
          SwissCard(
            index: 2,
            label: 'MI VIDA ESCOLAR',
            content: Column(
              children: [
                _ActionTile(
                  icon: Icons.badge_outlined,
                  title: 'CARNET ESTUDIANTIL',
                  subtitle: 'Tu identificación digital con código QR',
                  onTap: () => showStudentCardSheet(context),
                ),
                const Divider(height: 24),
                _ActionTile(
                  icon: Icons.fact_check_outlined,
                  title: 'CONDUCTA Y DISCIPLINA',
                  subtitle: 'Tu kárdex disciplinario y sanciones',
                  onTap: () => showStudentDisciplineSheet(context),
                ),
              ],
            ),
          ),
          SwissCard(
            index: 3,
            label: 'SEGURIDAD Y ACCESO',
            content: Column(
              children: [
                _ActionTile(
                  icon: Icons.devices_outlined,
                  title: 'DISPOSITIVOS CONECTADOS',
                  subtitle: 'Ver sesiones activas y cerrar remotas',
                  onTap: () => _showConnectedDevices(context),
                ),
                const Divider(height: 24),
                _ActionTile(
                  icon: Icons.pin_outlined,
                  title: 'PIN DE ACCESO RÁPIDO',
                  subtitle: 'Acceso veloz y modo sin internet',
                  onTap: () => _showPinSetup(context),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Reveal(
            index: 4,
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

class _Tag extends StatelessWidget {
  const _Tag({required this.text, this.filled = false});

  final String text;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: filled ? AppTheme.swissBlue : AppTheme.surfaceTint,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        text,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
              fontSize: 10,
              letterSpacing: 1,
              color: filled ? AppTheme.pureWhite : AppTheme.swissBlue,
            ),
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
  const _ActionTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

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
            decoration: BoxDecoration(
              color: AppTheme.surfaceTint,
              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
            ),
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
