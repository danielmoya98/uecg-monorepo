import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/child_gate.dart';
import 'parent_attendance_panel.dart';
import 'parent_discipline_panel.dart';
import 'parent_grades_panel.dart';
import 'parent_schedule_panel.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// Seguimiento académico del hijo: notas, asistencia, conducta y horario.
class ParentFollowUpView extends ConsumerWidget {
  const ParentFollowUpView({super.key});

  @translatable
  static const _labels = ['NOTAS', 'ASISTENCIA', 'CONDUCTA', 'HORARIO'];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final tab = ref.watch(parentFollowUpTabProvider);

    return ChildGate(
      builder: (context, _, child) {
        final panels = <Widget>[
          ParentGradesPanel(key: ValueKey('g-${child.id}'), childId: child.id),
          ParentAttendancePanel(key: ValueKey('a-${child.id}'), childId: child.id, enrolled: child.enrolled),
          ParentDisciplinePanel(key: ValueKey('d-${child.id}'), childId: child.id),
          ParentSchedulePanel(key: ValueKey('s-${child.id}'), childId: child.id),
        ];

        return Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 12, 24, 0),
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: AppTheme.surfaceTint,
                  borderRadius: BorderRadius.circular(AppTheme.radiusMd - 2),
                ),
                child: Row(
                  children: [
                    for (var i = 0; i < _labels.length; i++)
                      Expanded(
                        child: GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: () {
                            HapticFeedback.selectionClick();
                            ref.read(parentFollowUpTabProvider.notifier).state = i;
                          },
                          child: AnimatedContainer(
                            duration: AppMotion.scaled(context, AppMotion.fast),
                            curve: AppMotion.enter,
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: i == tab ? AppTheme.swissBlue : Colors.transparent,
                              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
                            ),
                            child: Text(
                              tr(_labels[i]),
                              style: textTheme.labelSmall?.copyWith(
                                fontSize: 9.5,
                                color: i == tab ? AppTheme.onBlue : AppTheme.slateGray,
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Expanded(
              child: AnimatedSwitcher(
                duration: AppMotion.scaled(context, AppMotion.base),
                switchInCurve: AppMotion.enter,
                child: KeyedSubtree(key: ValueKey(tab), child: panels[tab]),
              ),
            ),
          ],
        );
      },
    );
  }
}
