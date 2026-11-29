import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../motion/app_motion.dart';
import '../theme/app_theme.dart';

class SwissNavBarItem {
  final IconData icon;
  final IconData? activeIcon;
  final String label;
  SwissNavBarItem({required this.icon, required this.label, this.activeIcon});
}

/// Barra inferior con indicador deslizante (misma curva `easeOutQuart` que el
/// resto del sistema de movimiento) y retroalimentación háptica ligera.
class SwissBottomNavBar extends StatelessWidget {
  final int currentIndex;
  final Function(int) onTap;
  final List<SwissNavBarItem> items;

  const SwissBottomNavBar({
    super.key,
    required this.currentIndex,
    required this.onTap,
    required this.items,
  });

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final duration = AppMotion.scaled(context, AppMotion.base);

    return Container(
      decoration: BoxDecoration(
        color: AppTheme.pureWhite,
        border: const Border(top: BorderSide(color: AppTheme.lineGray, width: 1)),
        boxShadow: [
          BoxShadow(
            color: AppTheme.swissBlue.withValues(alpha: 0.05),
            blurRadius: 20,
            offset: const Offset(0, -6),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final itemWidth = constraints.maxWidth / items.length;
            return SizedBox(
              height: 64,
              child: Stack(
                children: [
                  // Indicador deslizante superior
                  AnimatedPositioned(
                    duration: duration,
                    curve: AppMotion.emphasized,
                    left: itemWidth * currentIndex + itemWidth * 0.25,
                    top: 0,
                    width: itemWidth * 0.5,
                    height: 3,
                    child: const DecoratedBox(
                      decoration: BoxDecoration(
                        color: AppTheme.swissBlue,
                        borderRadius:
                            BorderRadius.vertical(bottom: Radius.circular(3)),
                      ),
                    ),
                  ),
                  Row(
                    children: List.generate(items.length, (index) {
                      final isSelected = currentIndex == index;
                      final item = items[index];
                      final color =
                          isSelected ? AppTheme.swissBlue : AppTheme.slateGray;

                      return Expanded(
                        child: Semantics(
                          button: true,
                          selected: isSelected,
                          label: item.label,
                          child: InkResponse(
                            onTap: () {
                              if (!isSelected) HapticFeedback.selectionClick();
                              onTap(index);
                            },
                            radius: 36,
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                AnimatedContainer(
                                  duration: duration,
                                  curve: AppMotion.emphasized,
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 16, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? AppTheme.swissBlue.withValues(alpha: 0.08)
                                        : Colors.transparent,
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: AnimatedScale(
                                    scale: isSelected ? 1.08 : 1.0,
                                    duration: duration,
                                    curve: AppMotion.spring,
                                    child: Icon(
                                      isSelected
                                          ? (item.activeIcon ?? item.icon)
                                          : item.icon,
                                      color: color,
                                      size: 24,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  item.label,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: textTheme.labelSmall?.copyWith(
                                    color: color,
                                    fontSize: 9,
                                    letterSpacing: 1.0,
                                    fontWeight: isSelected
                                        ? FontWeight.w900
                                        : FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
