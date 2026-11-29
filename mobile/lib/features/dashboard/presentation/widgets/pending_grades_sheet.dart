import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import '../providers/teacher_courses_provider.dart';
import '../providers/teacher_grades_provider.dart';
import 'attendance_widgets.dart';

Future<void> showPendingGradesSheet(BuildContext context, {required Future<void> Function() onSync}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => PendingGradesSheet(onSync: onSync),
  );
}

/// Planillas de notas que esperan sincronización, con el motivo si el servidor
/// las rechazó (por ejemplo, trimestre cerrado). Permite reintentar o descartar.
class PendingGradesSheet extends ConsumerWidget {
  const PendingGradesSheet({super.key, required this.onSync});

  final Future<void> Function() onSync;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(pendingGradesProvider);
    final courses = ref.watch(teacherCoursesProvider).value ?? const [];

    String nameOf(PendingGradeSheet item) {
      for (final c in courses) {
        if (c.id == item.assignmentId) return c.displayName;
      }
      return 'Curso';
    }

    return Container(
      decoration: const BoxDecoration(
        color: AppTheme.pureWhite,
        borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
      ),
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(color: AppTheme.lineGray, borderRadius: BorderRadius.circular(2)),
              ),
            ),
            const SizedBox(height: 18),
            Text('NOTAS SIN SINCRONIZAR', style: textTheme.labelSmall),
            const SizedBox(height: 6),
            Text(
              'Se guardaron en este dispositivo y se enviarán cuando haya conexión.',
              style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
            ),
            const SizedBox(height: 16),
            if (state.items.isEmpty)
              const EmptyLine(icon: Icons.check_circle_outline_rounded, text: 'Todo está sincronizado.')
            else
              ConstrainedBox(
                constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.45),
                child: ListView(
                  shrinkWrap: true,
                  children: [
                    for (final item in state.items)
                      Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(AppTheme.radiusMd),
                          border: Border.all(color: item.error != null ? AppTheme.danger : AppTheme.lineGray),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(nameOf(item), style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                            const SizedBox(height: 2),
                            Text(
                              '${item.grades.length} estudiante(s) con cambios',
                              style: textTheme.bodyLarge?.copyWith(fontSize: 12.5),
                            ),
                            if (item.error != null) ...[
                              const SizedBox(height: 6),
                              Text(item.error!, style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.danger)),
                            ],
                            Align(
                              alignment: Alignment.centerRight,
                              child: TextButton(
                                style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
                                onPressed: () => ref.read(pendingGradesProvider.notifier).discard(item),
                                child: const Text('DESCARTAR'),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: state.items.isEmpty || state.syncing ? null : onSync,
                child: state.syncing
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Text('SINCRONIZAR AHORA'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
