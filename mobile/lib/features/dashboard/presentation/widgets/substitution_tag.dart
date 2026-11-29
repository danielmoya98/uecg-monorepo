import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/models/schedule_slot_model.dart';

/// Etiqueta de suplencia bajo una clase del horario: "cubres a…" para el
/// suplente, "la dicta…" para el titular, los estudiantes y los tutores.
class SubstitutionTag extends StatelessWidget {
  const SubstitutionTag({super.key, required this.slot, this.onColor = false});

  final ScheduleSlotModel slot;

  /// Sobre un fondo de color (tarjeta azul de próxima clase).
  final bool onColor;

  @override
  Widget build(BuildContext context) {
    final note = slot.substitutionNote;
    if (note == null) return const SizedBox.shrink();
    final fg = onColor ? AppTheme.onBlue : AppAccent.amber.color;
    return Padding(
      padding: const EdgeInsets.only(top: 4),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: onColor ? AppTheme.onBlue.withValues(alpha: 0.16) : AppAccent.amber.soft,
          borderRadius: BorderRadius.circular(6),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.swap_horiz_rounded, size: 14, color: fg),
            const SizedBox(width: 4),
            Flexible(
              child: Text(
                note,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: fg),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
