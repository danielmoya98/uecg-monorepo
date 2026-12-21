import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/skeleton.dart';
import '../../../../core/widgets/swiss_card.dart';
import '../../data/models/attendance_block_model.dart';
import '../../data/models/teacher_day_model.dart';
import '../providers/teacher_courses_provider.dart';
import '../screens/teacher_risk_screen.dart';
import '../utils/time_utils.dart';
import 'attendance_widgets.dart';

String _shortDate(DateTime d) =>
    '${const ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'][d.weekday - 1]} ${d.day}/${d.month}';

/// «Mi día»: la clase que sigue, las de hoy con su asistencia y lo pendiente.
class TeacherDaySection extends ConsumerWidget {
  const TeacherDaySection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final day = ref.watch(teacherDayProvider);
    final data = day.value;
    if (data == null) {
      return SwissCard(
        label: 'CLASES DE HOY',
        content: day.hasError
            ? Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const EmptyLine(icon: Icons.cloud_off_rounded, text: 'No se pudieron cargar tus clases de hoy.'),
                  TextButton(onPressed: () => ref.invalidate(teacherDayProvider), child: const Text('REINTENTAR')),
                ],
              )
            : const SkeletonBox(height: 60),
      );
    }

    final now = TimeUtils.nowMinutes();
    final left = [
      for (final c in data.classes)
        if (c.block.coveredBy == null && now < (TimeUtils.toMinutes(c.block.endTime) ?? 0)) c,
    ];
    final today = left.isEmpty ? null : left.first;
    final upcoming = today?.block ?? data.next;
    final inProgress = today != null && TimeUtils.isNow(today.block.startTime, today.block.endTime);

    return Column(
      children: [
        if (upcoming != null) ...[
          _Highlight(
            title: inProgress ? 'CLASE EN CURSO' : 'PRÓXIMA CLASE',
            block: upcoming,
            detail: [
              if (today == null && data.nextDate != null) _shortDate(data.nextDate!),
              upcoming.timeRange,
              if (today?.room != null) today!.room!,
            ].join(' · '),
          ),
          const SizedBox(height: 12),
        ],
        SwissCard(
          index: 1,
          label: 'CLASES DE HOY',
          content: data.classes.isEmpty
              ? EmptyLine(
                  icon: Icons.event_available_outlined,
                  text: data.noClassesToday == null ? 'Hoy no tienes clases.' : 'Hoy no hay clases: ${data.noClassesToday}.',
                )
              : Column(children: [for (final c in data.classes) _ClassRow(item: c, now: now)]),
        ),
        if (!data.offline) _Pending(day: data),
      ],
    );
  }
}

class _Highlight extends StatelessWidget {
  const _Highlight({required this.title, required this.block, required this.detail});

  final String title;
  final AttendanceDailyBlockModel block;
  final String detail;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: AppTheme.swissBlue, borderRadius: BorderRadius.circular(AppTheme.radiusMd)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.onBlue.withValues(alpha: 0.75))),
          const SizedBox(height: 6),
          Text(
            '${block.subjectName} · ${block.courseTitle}',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: textTheme.titleMedium?.copyWith(color: AppTheme.onBlue, fontWeight: FontWeight.w800, fontSize: 17),
          ),
          const SizedBox(height: 2),
          Text(detail, style: textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.onBlue.withValues(alpha: 0.85))),
        ],
      ),
    );
  }
}

class _ClassRow extends ConsumerWidget {
  const _ClassRow({required this.item, required this.now});

  final TeacherDayClass item;
  final int now;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final b = item.block;
    final isNow = TimeUtils.isNow(b.startTime, b.endTime);
    final started = now >= (TimeUtils.toMinutes(b.startTime) ?? 0);
    final note = b.coveredBy != null
        ? 'Hoy la dicta ${b.coveredBy}'
        : b.isSubstitution
            ? 'Suplencia: cubres a ${b.titularTeacherName ?? b.teacherName}'
            : null;

    Future<void> take(String path) async {
      await context.push(path, extra: {
        'classroomId': b.classroomId,
        'classPeriodId': b.firstClassPeriodId,
        'classPeriodIds': b.classPeriodIds,
        'teacherAssignmentId': b.teacherAssignmentId,
        'courseTitle': '${b.subjectName} (${b.grade} ${b.section})',
      });
      if (context.mounted) ref.invalidate(teacherDayProvider);
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(width: 52, child: Text(b.startTime, style: textTheme.labelSmall?.copyWith(fontSize: 11))),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  b.subjectName,
                  style: textTheme.titleMedium?.copyWith(
                    fontWeight: isNow ? FontWeight.w800 : FontWeight.w600,
                    color: isNow ? AppTheme.swissBlue : AppTheme.inkBlack,
                  ),
                ),
                Text(
                  [b.courseTitle, if (item.room != null) item.room!].join(' · '),
                  style: textTheme.bodyMedium?.copyWith(fontSize: 12, color: AppTheme.slateGray),
                ),
                if (note != null)
                  Text(note, style: textTheme.bodyMedium?.copyWith(fontSize: 12, fontWeight: FontWeight.w600, color: AppAccent.amber.color)),
                if (b.coveredBy == null && started && item.taken != true)
                  Wrap(
                    spacing: 8,
                    children: [
                      TextButton.icon(
                        onPressed: () => take('/attendance/manual'),
                        icon: const Icon(Icons.checklist_rounded, size: 18),
                        label: const Text('PASAR LISTA'),
                      ),
                      TextButton.icon(
                        onPressed: () => take('/attendance/qr'),
                        icon: const Icon(Icons.qr_code_scanner_rounded, size: 18),
                        label: const Text('CON QR'),
                      ),
                    ],
                  ),
              ],
            ),
          ),
          if (b.coveredBy == null && item.taken == true)
            Tooltip(message: 'Lista tomada', child: Icon(Icons.check_circle_rounded, size: 22, color: AppTheme.success)),
        ],
      ),
    );
  }
}

class _Pending extends ConsumerWidget {
  const _Pending({required this.day});

  final TeacherDay day;

  /// Filas visibles de cada lista: el resto se cuenta, para no alargar el inicio.
  static const _max = 5;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final courses = {for (final c in ref.watch(teacherCoursesProvider).value ?? const []) c.id: c};
    final empty = day.pendingGrades.isEmpty && day.missed.isEmpty && day.atRisk == 0;

    Widget more(int total) => total <= _max
        ? const SizedBox.shrink()
        : Text('y ${total - _max} más', style: textTheme.bodyMedium?.copyWith(fontSize: 12, color: AppTheme.slateGray));

    return SwissCard(
      index: 2,
      label: 'PENDIENTES',
      icon: Icons.checklist_rounded,
      accent: AppAccent.orange,
      content: empty
          ? const EmptyLine(icon: Icons.check_circle_outline_rounded, text: 'Estás al día.')
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (day.pendingGrades.isNotEmpty) ...[
                  Text('NOTAS POR PUBLICAR', style: textTheme.labelSmall?.copyWith(fontSize: 10)),
                  for (final g in day.pendingGrades.take(_max))
                    _Item(
                      title: g.subject,
                      subtitle: g.course,
                      detail: 'Faltan ${g.missing} de ${g.total}'
                          '${g.drafts > 0 ? ' · ${g.drafts} en borrador' : ''}${g.overdue ? ' · plazo vencido' : ''}',
                      color: g.overdue ? AppTheme.danger : AppTheme.warning,
                      onTap: courses[g.assignmentId] == null
                          ? null
                          : () async {
                              await context.push('/course-detail', extra: courses[g.assignmentId]);
                              if (context.mounted) ref.invalidate(teacherDayProvider);
                            },
                    ),
                  more(day.pendingGrades.length),
                  const SizedBox(height: 12),
                ],
                if (day.atRisk > 0) ...[
                  Text('ESTUDIANTES EN RIESGO', style: textTheme.labelSmall?.copyWith(fontSize: 10)),
                  _Item(
                    title: '${day.atRisk} en tus materias',
                    subtitle: day.atRiskUrgent == 0 ? 'Por notas bajas o faltas a tu clase' : '${day.atRiskUrgent} con urgencia',
                    onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const TeacherRiskScreen())),
                  ),
                  const SizedBox(height: 12),
                ],
                if (day.missed.isNotEmpty) ...[
                  Text('CLASES ANTERIORES SIN LISTA', style: textTheme.labelSmall?.copyWith(fontSize: 10)),
                  for (final m in day.missed.take(_max))
                    _Item(title: m.subject, subtitle: m.course, detail: '${_shortDate(m.date)}, ${m.startTime}'),
                  more(day.missed.length),
                ],
              ],
            ),
    );
  }
}

class _Item extends StatelessWidget {
  const _Item({required this.title, required this.subtitle, this.detail, this.color, this.onTap});

  final String title;
  final String subtitle;
  final String? detail;
  final Color? color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyMedium?.copyWith(fontSize: 12, color: AppTheme.slateGray);
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: textTheme.titleMedium?.copyWith(fontSize: 14, fontWeight: FontWeight.w600)),
                  Text(subtitle, style: small),
                  if (detail != null) Text(detail!, style: small?.copyWith(color: color, fontWeight: FontWeight.w600)),
                ],
              ),
            ),
            if (onTap != null) Icon(Icons.chevron_right_rounded, color: AppTheme.slateGray),
          ],
        ),
      ),
    );
  }
}
