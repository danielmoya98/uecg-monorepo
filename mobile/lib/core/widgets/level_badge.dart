import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import '../theme/education_level.dart';

/// Chip del nivel educativo con su color (IDEAS_FUTURAS §11).
/// Muestra [text] (o el nombre del nivel) junto al color: nunca el color solo.
/// Si el nivel no se reconoce, queda en gris neutro.
class LevelBadge extends StatelessWidget {
  const LevelBadge({super.key, required this.level, this.text, this.filled = false});

  /// Nivel o texto que lo contiene («PRIMARIA», «Quinto "A" Primaria»).
  final String? level;

  /// Texto a mostrar; por defecto, el nombre del nivel.
  final String? text;

  /// Relleno con el color fuerte y texto blanco (chip destacado).
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final parsed = EducationLevel.tryParse(level);
    final label = text ?? parsed?.label ?? (level ?? '');
    final bg = parsed == null ? AppTheme.surfaceTint : (filled ? parsed.strong : parsed.soft);
    final fg = parsed == null ? AppTheme.slateGray : (filled ? AppTheme.onBlue : parsed.ink);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
      child: Text(
        label.toUpperCase(),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(fontSize: 10, letterSpacing: 1, color: fg),
      ),
    );
  }
}

/// Punto del color del nivel, para listas compactas junto al nombre del curso.
class LevelDot extends StatelessWidget {
  const LevelDot({super.key, required this.level, this.size = 8});

  final String? level;
  final double size;

  @override
  Widget build(BuildContext context) {
    final parsed = EducationLevel.tryParse(level);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: parsed?.strong ?? AppTheme.slateGray,
        shape: BoxShape.circle,
      ),
    );
  }
}
