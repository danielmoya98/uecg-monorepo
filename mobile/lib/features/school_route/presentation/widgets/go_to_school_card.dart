import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';

/// Acceso de color a "Ir al colegio" para el inicio de cada rol.
class GoToSchoolCard extends StatelessWidget {
  const GoToSchoolCard({super.key});

  static const path = '/school-route';

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Material(
        color: Colors.transparent,
        child: Ink(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFF0284C7), Color(0xFF4F46E5)],
            ),
          ),
          child: InkWell(
            key: const Key('go-to-school'),
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            onTap: () {
              HapticFeedback.selectionClick();
              context.push(path);
            },
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(Icons.route_rounded, color: Colors.white, size: 26),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('IR AL COLEGIO',
                            style: textTheme.labelSmall?.copyWith(color: Colors.white, fontSize: 11, letterSpacing: 1)),
                        const SizedBox(height: 3),
                        Text(
                          'Mira el camino desde donde estás',
                          style: textTheme.bodyMedium?.copyWith(color: Colors.white.withValues(alpha: 0.9)),
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.chevron_right_rounded, color: Colors.white),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
