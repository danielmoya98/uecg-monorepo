import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/reveal.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/features/dashboard/data/models/guardian_models.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/time_utils.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/justification_request_sheet.dart';

/// Asistencia del hijo por mes + solicitudes de justificación.
class ParentAttendancePanel extends ConsumerWidget {
  const ParentAttendancePanel({super.key, required this.childId, this.enrolled = true});

  final String childId;

  /// Sin inscripción vigente no se piden justificaciones (solo consulta).
  final bool enrolled;

  static const int _maxMonthsBack = 11;

  String _shift(String yyyyMm, int delta) {
    final p = yyyyMm.split('-');
    final d = DateTime(int.parse(p[0]), int.parse(p[1]) + delta, 1);
    return '${d.year}-${d.month.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final month = ref.watch(childAttendanceMonthProvider);
    final state = ref.watch(childAttendanceProvider((childId: childId, month: month)));
    final justifications = ref.watch(childJustificationsProvider(childId));

    final now = DateTime.now();
    final currentMonth = '${now.year}-${now.month.toString().padLeft(2, '0')}';
    final isCurrent = month == currentMonth;

    void go(int delta) {
      HapticFeedback.selectionClick();
      ref.read(childAttendanceMonthProvider.notifier).state = _shift(month, delta);
    }

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(childAttendanceProvider((childId: childId, month: month)));
        ref.invalidate(childJustificationsProvider(childId));
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
        children: [
          Reveal(
            child: AttendanceMonthSelector(
              label: '${TimeUtils.monthLabel(month)} ${month.split('-').first}',
              canGoBack: month.compareTo(_shift(currentMonth, -_maxMonthsBack)) > 0,
              canGoForward: !isCurrent,
              onBack: () => go(-1),
              onForward: () => go(1),
            ),
          ),
          const SizedBox(height: 16),
          AnimatedSwitcher(
            duration: AppMotion.scaled(context, AppMotion.base),
            switchInCurve: AppMotion.enter,
            child: KeyedSubtree(
              key: ValueKey('$month-${state.isLoading}-${state.hasError}'),
              child: state.when(
                loading: () => const Column(children: [SkeletonBox(height: 96), SizedBox(height: 12), SkeletonBox(height: 14)]),
                error: (error, _) => AppErrorState(
                  message: apiErrorMessage(error, 'No se pudo cargar la asistencia.'),
                  onRetry: () => ref.invalidate(childAttendanceProvider((childId: childId, month: month))),
                ),
                data: (summary) => AttendanceSummaryBody(
                  summary: summary,
                  isCurrent: isCurrent,
                  onJustify: !enrolled
                      ? null
                      : (incident) => showJustificationRequestSheet(
                            context,
                            childId,
                            initialDate: incident.parsedDate,
                          ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 28),
          Row(
            children: [
              Expanded(child: Text('JUSTIFICACIONES', style: textTheme.labelSmall)),
              if (enrolled)
                TextButton.icon(
                  onPressed: () => showJustificationRequestSheet(context, childId),
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: Text('SOLICITAR', style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue)),
                ),
            ],
          ),
          const SizedBox(height: 8),
          justifications.when(
            loading: () => const SkeletonCard(lines: 2),
            error: (error, _) => AppErrorState(
              message: apiErrorMessage(error, 'No se pudieron cargar las justificaciones.'),
              onRetry: () => ref.invalidate(childJustificationsProvider(childId)),
            ),
            data: (items) => items.isEmpty
                ? const EmptyLine(
                    icon: Icons.description_outlined,
                    text: 'No has enviado solicitudes de justificación.',
                  )
                : Column(children: [for (final j in items) _JustificationTile(childId: childId, item: j)]),
          ),
        ],
      ),
    );
  }
}

class _JustificationTile extends ConsumerWidget {
  const _JustificationTile({required this.childId, required this.item});

  final String childId;
  final JustificationRequestModel item;

  String _range() {
    final s = item.startDate;
    final e = item.endDate;
    if (s == null) return '';
    String f(DateTime d) => '${d.day} ${TimeUtils.shortMonths[d.month - 1]}';
    if (e == null || (e.year == s.year && e.month == s.month && e.day == s.day)) return f(s);
    return '${f(s)} – ${f(e)}';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final (color, soft) = switch (item.status) {
      'APPROVED' => (AppTheme.success, AppTheme.successSoft),
      'REJECTED' => (AppTheme.danger, AppTheme.dangerSoft),
      _ => (AppTheme.warning, AppTheme.warningSoft),
    };

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusMd),
        border: Border.all(color: AppTheme.lineGray),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_range(), style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 3),
                Text(item.reason, style: textTheme.bodyLarge?.copyWith(fontSize: 12.5)),
                if (item.hasDocument)
                  TextButton.icon(
                    style: TextButton.styleFrom(padding: EdgeInsets.zero),
                    onPressed: () => showDocument(
                      context,
                      title: 'Certificado',
                      load: () => ref.read(guardianRepositoryProvider).getJustificationDocument(childId, item.id),
                    ),
                    icon: const Icon(Icons.description_outlined, size: 18),
                    label: const Text('VER CERTIFICADO'),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          StatusPill(text: item.statusLabel, color: color, soft: soft),
        ],
      ),
    );
  }
}
