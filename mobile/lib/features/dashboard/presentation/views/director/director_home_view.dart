import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'package:uecg_app/core/widgets/skeleton.dart';
import 'package:uecg_app/core/widgets/swiss_card.dart';
import 'package:uecg_app/core/widgets/swiss_header.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import '../../../data/models/director_models.dart';
import '../../providers/director_provider.dart';
import '../../utils/time_utils.dart';
import '../../widgets/portero_widgets.dart';

/// Inicio del director: el día de hoy y lo que espera su respuesta.
class DirectorHomeView extends ConsumerWidget {
  const DirectorHomeView({super.key, required this.onNavigate});

  /// 0 inicio, 1 solicitudes, 2 alertas, 3 perfil.
  final ValueChanged<int> onNavigate;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final fullName = (ref.watch(authProvider).user?['fullName'] ?? '').toString().trim();
    final firstName = fullName.isEmpty ? 'Dirección' : PorteroFormat.titleCase(fullName.split(RegExp(r'\s+')).first);
    final summary = ref.watch(directorSummaryProvider);
    final alerts = ref.watch(directorAlertsProvider);

    return RefreshIndicator(
      color: AppTheme.swissBlue,
      onRefresh: () async {
        ref.invalidate(directorAlertsProvider);
        ref.invalidate(pendingRequestsProvider);
        ref.invalidate(directorSummaryProvider);
        try {
          await ref.read(directorSummaryProvider.future);
        } catch (_) {
          // El error se muestra en su tarjeta.
        }
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(24, 8, 24, 40),
        children: [
          SwissHeader(
            greeting: TimeUtils.greeting(),
            title: firstName,
            avatar: PersonKind.staff,
            trailing: Text(
              PorteroFormat.dayLabel(DateTime.now()),
              style: textTheme.labelSmall?.copyWith(fontSize: 10, color: AppTheme.slateGray),
            ),
          ),
          const SizedBox(height: 20),
          SwissCard(
            label: 'ESPERAN TU RESPUESTA',
            icon: Icons.inbox_outlined,
            accent: AppAccent.amber,
            content: Column(
              children: [
                for (final kind in RequestKind.values) ...[
                  _CountRow(
                    label: _kindLabel(kind),
                    count: _count(ref.watch(pendingRequestsProvider(kind)).whenData((r) => r.length)),
                    onTap: () {
                      ref.read(selectedRequestKindProvider.notifier).set(kind);
                      onNavigate(1);
                    },
                  ),
                  const Divider(height: 1),
                ],
                _CountRow(
                  label: 'Alertas por atender',
                  count: _count(alerts.whenData((list) => list.where((a) => !a.alert.attended).length)),
                  onTap: () => onNavigate(2),
                ),
              ],
            ),
          ),
          ...summary.when(
            loading: () => const [SkeletonCard(lines: 4), SkeletonCard(lines: 3)],
            error: (e, _) => [
              AppErrorState(
                message: apiErrorMessage(e, 'No se pudo cargar el resumen del día'),
                onRetry: () => ref.invalidate(directorSummaryProvider),
              ),
            ],
            data: (s) => [_TodayCard(summary: s), _WebCard(summary: s)],
          ),
        ],
      ),
    );
  }

  static String _kindLabel(RequestKind kind) => switch (kind) {
        RequestKind.gradeChange => 'Cambios de nota',
        RequestKind.extension => 'Prórrogas de docentes',
        RequestKind.justification => 'Justificaciones de faltas',
      };

  static String _count(AsyncValue<int> v) => v.hasValue
      ? '${v.requireValue}'
      : v.hasError
          ? '—'
          : '…';
}

class _CountRow extends StatelessWidget {
  const _CountRow({required this.label, required this.count, this.onTap});

  final String label;
  final String count;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final pending = (int.tryParse(count) ?? 0) > 0;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Row(
          children: [
            Expanded(
              child: Text(label, style: textTheme.bodyLarge?.copyWith(fontSize: 14, color: AppTheme.inkBlack)),
            ),
            const SizedBox(width: 12),
            Text(
              count,
              semanticsLabel: count == '—' ? 'No se pudo cargar' : null,
              style: textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w800,
                color: pending ? AppTheme.swissBlue : AppTheme.slateGray,
              ),
            ),
            if (onTap != null) Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
          ],
        ),
      ),
    );
  }
}

class _TodayCard extends StatelessWidget {
  const _TodayCard({required this.summary});

  final DirectorSummary summary;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final s = summary;
    return SwissCard(
      label: 'ASISTENCIA DE HOY',
      index: 1,
      content: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (s.rate == null)
            Text('Hoy todavía no hay asistencia registrada.', style: textTheme.bodyLarge)
          else ...[
            Text('${s.rate}%', style: textTheme.displayLarge?.copyWith(fontSize: 40, color: AppTheme.swissBlue)),
            Text(
              'de los estudiantes registrados llegó a clases',
              style: textTheme.bodyLarge?.copyWith(fontSize: 12.5, color: AppTheme.slateGray),
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 24,
              runSpacing: 14,
              children: [
                _Metric('PRESENTES', s.present),
                _Metric('ATRASOS', s.late),
                _Metric('FALTAS', s.absent),
                _Metric('FALTA PARCIAL', s.partial),
                _Metric('CON LICENCIA', s.excused),
              ],
            ),
          ],
          const Divider(height: 28),
          Text(
            s.departures == 0
                ? 'Sin salidas registradas hoy.'
                : '${s.departures} ${s.departures == 1 ? 'salida registrada' : 'salidas registradas'} hoy en portería.',
            style: textTheme.bodyLarge?.copyWith(fontSize: 13),
          ),
        ],
      ),
    );
  }
}

class _Metric extends StatelessWidget {
  const _Metric(this.label, this.value);

  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('$value', style: textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: AppTheme.inkBlack)),
        Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.slateGray)),
      ],
    );
  }
}

/// Lo que se resuelve en la computadora: aquí solo se informa cuánto hay.
class _WebCard extends StatelessWidget {
  const _WebCard({required this.summary});

  final DirectorSummary summary;

  @override
  Widget build(BuildContext context) => SwissCard(
        label: 'PENDIENTES EN EL PANEL WEB',
        icon: Icons.desktop_windows_outlined,
        accent: AppAccent.sky,
        index: 2,
        content: Column(
          children: [
            _CountRow(label: 'Inscripciones en revisión', count: '${summary.enrollments}'),
            const Divider(height: 1),
            _CountRow(label: 'Actualizaciones de datos', count: '${summary.dataUpdates}'),
            const Divider(height: 1),
            _CountRow(label: 'Citaciones activas', count: '${summary.citations}'),
          ],
        ),
      );
}
