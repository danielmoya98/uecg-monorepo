import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import '../../data/models/homework_models.dart';
import '../utils/date_labels.dart';

/// Etiqueta corta de estado.
class HomeworkTag extends StatelessWidget {
  const HomeworkTag(this.text, {super.key, required this.color, required this.soft});

  /// Cómo va una tarea para el estudiante y su tutor.
  factory HomeworkTag.of(Homework h, {DateTime? now}) {
    final s = h.submission;
    if (s != null) {
      return s.late
          ? HomeworkTag(tr('Entregada con retraso'), color: AppTheme.warning, soft: AppTheme.warningSoft)
          : HomeworkTag(tr('Entregada'), color: AppTheme.success, soft: AppTheme.successSoft);
    }
    final today = now ?? DateTime.now();
    if (today.isBefore(h.submitBy)) return HomeworkTag(tr('Por entregar'), color: AppTheme.swissBlue, soft: AppTheme.surfaceTint);
    return h.acceptsLate
        ? HomeworkTag(tr('Atrasada: aún puede entregarse'), color: AppTheme.warning, soft: AppTheme.warningSoft)
        : HomeworkTag(tr('No entregada'), color: AppTheme.danger, soft: AppTheme.dangerSoft);
  }

  final String text;
  final Color color;
  final Color soft;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: soft, borderRadius: BorderRadius.circular(6)),
        child: Text(
          text,
          style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontSize: 11.5, fontWeight: FontWeight.w700, color: color),
        ),
      );
}

/// Marco de las tarjetas de tareas.
class HomeworkBox extends StatelessWidget {
  const HomeworkBox({super.key, required this.child, this.onTap});

  final Widget child;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Material(
          color: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppTheme.radiusMd),
            side: BorderSide(color: AppTheme.lineGray),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(onTap: onTap, child: Padding(padding: const EdgeInsets.all(14), child: child)),
        ),
      );
}

/// Lo entregado y el comentario del docente.
class SubmissionView extends StatelessWidget {
  const SubmissionView({super.key, required this.submission, required this.openTitle, required this.load});

  final HomeworkSubmission submission;
  final String openTitle;
  final Future<Uint8List> Function() load;

  @override
  Widget build(BuildContext context) {
    final body = Theme.of(context).textTheme.bodyLarge;
    final small = body?.copyWith(fontSize: 12.5, color: AppTheme.slateGray);
    final s = submission;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(tr('Entregó: {fecha}', {'fecha': dayTimeLabel(s.submittedAt)}), style: small),
        if (s.text != null) ...[
          const SizedBox(height: 8),
          SelectableText(s.text!, style: body?.copyWith(fontSize: 14)),
        ],
        if (s.hasDocument) DocumentButton(label: tr('VER ARCHIVO'), title: openTitle, load: load),
        if (s.text == null && !s.hasDocument) ...[
          const SizedBox(height: 8),
          Text(tr('El archivo fue eliminado.'), style: small),
        ],
        if (s.feedback != null) ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: AppTheme.surfaceTint, borderRadius: BorderRadius.circular(AppTheme.radiusSm)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(tr('Comentario del docente'), style: small?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(s.feedback!, style: body?.copyWith(fontSize: 13.5)),
                if (!s.reviewed) ...[
                  const SizedBox(height: 4),
                  Text(tr('La entrega cambió después de este comentario.'), style: small),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }
}
