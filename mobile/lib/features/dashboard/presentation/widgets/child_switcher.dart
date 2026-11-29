import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/motion/app_motion.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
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
      height: 64,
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
                  CircleAvatar(
                    radius: 14,
                    backgroundColor: isSelected
                        ? AppTheme.pureWhite.withValues(alpha: 0.2)
                        : AppTheme.swissBlue.withValues(alpha: 0.1),
                    child: Text(
                      child.initials,
                      style: textTheme.labelSmall?.copyWith(
                        fontSize: 10,
                        color: isSelected ? AppTheme.pureWhite : AppTheme.swissBlue,
                      ),
                    ),
                  ),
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
                          color: isSelected ? AppTheme.pureWhite : AppTheme.inkBlack,
                        ),
                      ),
                      Text(
                        child.course,
                        style: textTheme.bodyLarge?.copyWith(
                          fontSize: 10.5,
                          color: isSelected
                              ? AppTheme.pureWhite.withValues(alpha: 0.75)
                              : AppTheme.slateGray,
                        ),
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
