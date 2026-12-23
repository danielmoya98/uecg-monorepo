import 'package:uecg_app/core/widgets/person_avatar.dart';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/widgets/level_badge.dart';
import '../providers/guardian_providers.dart';

/// Selector global de hijo. Con un solo hijo muestra su nombre y curso; con
/// varios, permite alternar y todo el panel se filtra por el elegido.
class ChildSwitcher extends ConsumerWidget {
  const ChildSwitcher({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final children = ref.watch(guardianProfileProvider).value?.children ?? const [];
    final selected = ref.watch(selectedChildProvider);
    if (children.isEmpty || selected == null) return const SizedBox.shrink();

    final textTheme = Theme.of(context).textTheme;

    return Container(
      // Crece con la letra del celular: nombre y curso van en dos líneas.
      height: 20 + math.max(44, MediaQuery.textScalerOf(context).scale(36)),
      color: AppTheme.pureWhite,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 10),
        itemCount: children.length,
        separatorBuilder: (_, __) => const SizedBox(width: 10),
        itemBuilder: (context, index) {
          final child = children[index];
          final isSelected = child.id == selected.id;
          return GestureDetector(
            onTap: () {
              if (isSelected) return;
              HapticFeedback.selectionClick();
              ref.read(selectedChildIdProvider.notifier).state = child.id;
            },
            child: AnimatedContainer(
              duration: AppMotion.scaled(context, AppMotion.base),
              curve: AppMotion.enter,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                color: isSelected ? AppTheme.swissBlue : AppTheme.surfaceTint,
                borderRadius: BorderRadius.circular(AppTheme.radiusMd),
              ),
              child: Row(
                children: [
                  PersonAvatar(kind: PersonKind.ofStudent(child.gender), size: 30, onColor: isSelected),
                  const SizedBox(width: 10),
                  Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        child.firstName,
                        style: textTheme.titleMedium?.copyWith(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: isSelected ? AppTheme.onBlue : AppTheme.inkBlack,
                        ),
                      ),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          LevelDot(level: child.level ?? child.course, size: 7),
                          const SizedBox(width: 5),
                          Text(
                            child.course,
                            style: textTheme.bodyLarge?.copyWith(
                              fontSize: 10.5,
                              color: isSelected
                                  ? AppTheme.onBlue.withValues(alpha: 0.75)
                                  : AppTheme.slateGray,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
