import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/reveal.dart';
import '../../../../../core/widgets/swiss_card.dart';
import '../../../../auth/presentation/providers/auth_provider.dart';
import '../../../../auth/presentation/widgets/connected_devices_modal.dart';
import '../../../../auth/presentation/widgets/pin_setup_modal.dart';
import '../../providers/teacher_courses_provider.dart';
import '../../utils/grade_insights.dart';
import '../../screens/grade_change_requests_screen.dart';

/// Perfil del docente: datos de la cuenta, carga horaria real y seguridad.
class TeacherProfileView extends ConsumerWidget {
  const TeacherProfileView({super.key});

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
        content: const Text('Tendrás que volver a ingresar con tus credenciales. Las notas sin sincronizar seguirán guardadas en este dispositivo.'),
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
    final user = ref.watch(authProvider).user;
    final courses = ref.watch(teacherCoursesProvider).value ?? const [];

    final rawName = (user?['fullName'] ?? '').toString().trim();
    final displayName = rawName.isEmpty ? 'Docente UECG' : toTitleCase(rawName);
    final email = (user?['email'] ?? '').toString().trim();
    final ci = (user?['ci'] ?? '').toString().trim();
    final initials = displayName
        .split(' ')
        .where((w) => w.isNotEmpty)
        .take(2)
        .map((w) => w[0].toUpperCase())
        .join();
    final students = courses.fold<int>(0, (sum, c) => sum + c.enrolledCount);

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        await ref.read(authProvider.notifier).refreshProfile();
        await ref.read(teacherCoursesProvider.notifier).refresh();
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
                    initials.isEmpty ? 'D' : initials,
                    style: textTheme.displayLarge?.copyWith(fontSize: 32, color: AppTheme.pureWhite, letterSpacing: 0),
                  ),
                ),
                const SizedBox(height: 16),
                Text(displayName, textAlign: TextAlign.center, style: textTheme.headlineMedium?.copyWith(fontSize: 22)),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(20)),
                  child: Text('DOCENTE', style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.pureWhite)),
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
                _InfoRow(label: 'NOMBRE COMPLETO', value: displayName),
                _InfoRow(label: 'DOCUMENTO DE IDENTIDAD', value: ci.isEmpty ? 'No registrado' : ci, muted: ci.isEmpty),
                _InfoRow(label: 'CORREO INSTITUCIONAL', value: email.isEmpty ? 'No registrado' : email, muted: email.isEmpty),
              ],
            ),
            actionText: 'SOLICITAR ACTUALIZACIÓN',
            onAction: () => ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Comunícate con administración para cambiar tus datos.')),
            ),
          ),
          SwissCard(
            index: 2,
            label: 'CARGA HORARIA',
            content: Row(
              children: [
                Expanded(child: _Metric(label: 'MATERIAS / CURSOS', value: '${courses.length}')),
                Expanded(child: _Metric(label: 'ESTUDIANTES', value: '$students')),
              ],
            ),
          ),
          SwissCard(
            index: 3,
            label: 'GESTIONES ANTE DIRECCIÓN',
            content: Column(
              children: [
                _ActionTile(
                  icon: Icons.event_repeat_rounded,
                  title: 'PRÓRROGA DE NOTAS',
                  subtitle: 'Pide más plazo para cargar notas y ve la respuesta',
                  onTap: () => context.push('/teacher/extensions'),
                ),
                const Divider(height: 24),
                _ActionTile(
                  key: const Key('profile-grade-changes'),
                  icon: Icons.edit_note_rounded,
                  title: 'CAMBIOS DE NOTA',
                  subtitle: 'Correcciones pedidas en trimestres cerrados',
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const GradeChangeRequestsScreen()),
                  ),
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
                  icon: Icons.qr_code_scanner_rounded,
                  title: 'VINCULAR A WEB CON QR',
                  subtitle: 'Iniciar sesión en la computadora del aula',
                  onTap: () => context.push('/scanner/web-login'),
                ),
                const Divider(height: 24),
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
        Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
        const SizedBox(height: 6),
        Text(value, style: textTheme.displayLarge?.copyWith(fontSize: 26, color: AppTheme.swissBlue, letterSpacing: -0.5)),
      ],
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
  const _ActionTile({super.key, required this.icon, required this.title, required this.subtitle, required this.onTap});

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
