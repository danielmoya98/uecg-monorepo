import '../../data/models/grade_model.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

/// Valoración cualitativa oficial (Reglamento de Evaluación, art. 50).
/// Debe coincidir con api/src/common/helpers/qualitative-scale.ts.
enum QualitativeLevel {
  ed('ED', 'En Desarrollo', 0, 50),
  da('DA', 'Desarrollo Aceptable', 51, 68),
  dOptimo('DO', 'Desarrollo Óptimo', 69, 84),
  dp('DP', 'Desarrollo Pleno', 85, 100);

  const QualitativeLevel(this.code, this.label, this.min, this.max);

  final String code;
  final String label;
  final int min;
  final int max;

  bool get promoted => this != QualitativeLevel.ed;

  /// Nivel de una nota 0-100 (redondeada como en la libreta); null sin nota.
  static QualitativeLevel? of(num? score) {
    if (score == null || score.isNaN) return null;
    final n = score.round();
    for (final l in values) {
      if (n <= l.max) return l;
    }
    return dp;
  }
}

/// Nota de una materia dentro de un trimestre.
class SubjectScore {
  final String name;
  final String teacher;
  final int score;

  const SubjectScore({required this.name, required this.teacher, required this.score});

  bool get isPassing => score >= GradeInsights.passingScore;
}

/// Foto de un trimestre: qué materias tienen nota y su promedio (escala Ley 070).
class TrimesterSnapshot {
  final TrimesterInfo trimester;
  final List<SubjectScore> scores; // ordenadas de mayor a menor
  final int totalSubjects;

  const TrimesterSnapshot({
    required this.trimester,
    required this.scores,
    required this.totalSubjects,
  });

  double? get average => scores.isEmpty
      ? null
      : scores.fold<int>(0, (sum, s) => sum + s.score) / scores.length;

  bool get isPassing => (average ?? 0) >= GradeInsights.passingScore;
}

/// Notas de una materia, una por trimestre en orden; null si aún no hay nota.
class SubjectTrend {
  final String name;
  final List<int?> scores;

  const SubjectTrend({required this.name, required this.scores});

  /// Los dos últimos trimestres con nota; null si hay menos de dos.
  (int, int)? get _lastTwo {
    final graded = [for (var i = 0; i < scores.length; i++) if (scores[i] != null) i];
    return graded.length < 2 ? null : (graded[graded.length - 2], graded.last);
  }

  /// Puntos que cambió entre los dos últimos trimestres con nota.
  int? get change => switch (_lastTwo) {
        (final a, final b) => scores[b]! - scores[a]!,
        null => null,
      };

  /// «Subió 8 desde el 1° trim.»; null si no hay con qué comparar.
  String? get changeLabel {
    final from = _lastTwo?.$1;
    final points = change;
    if (from == null || points == null) return null;
    if (points == 0) return tr('Se mantuvo desde el {trimestre}° trim.', {'trimestre': from + 1});
    return points > 0
        ? tr('Subió {puntos} desde el {trimestre}° trim.', {'puntos': points.abs(), 'trimestre': from + 1})
        : tr('Bajó {puntos} desde el {trimestre}° trim.', {'puntos': points.abs(), 'trimestre': from + 1});
  }
}

class GradeInsights {
  GradeInsights._();

  static List<TrimesterInfo> orderedTrimesters(GradesReportModel report) =>
      [...report.trimesters]..sort((a, b) => a.order.compareTo(b.order));

  static List<SubjectTrend> subjectTrends(GradesReportModel report) {
    final trimesters = orderedTrimesters(report);
    return [
      for (final s in report.subjects)
        SubjectTrend(
          name: s.subjectName,
          scores: [for (final t in trimesters) s.trimesterGrades[t.id]?.finalScore],
        ),
    ];
  }

  /// Mínimo aprobatorio de la Ley 070 (escala 0-100).
  static const int passingScore = 51;

  /// Trimestre vigente para el resumen: el más reciente con notas publicadas.
  /// Si aún no hay ninguna, el primero abierto (o el primero a secas).
  static TrimesterSnapshot? currentSnapshot(GradesReportModel report) {
    if (report.trimesters.isEmpty) return null;

    final ordered = [...report.trimesters]..sort((a, b) => a.order.compareTo(b.order));

    for (final trimester in ordered.reversed) {
      final snapshot = snapshotFor(report, trimester);
      if (snapshot.scores.isNotEmpty) return snapshot;
    }

    final fallback = ordered.firstWhere((t) => t.isOpen, orElse: () => ordered.first);
    return snapshotFor(report, fallback);
  }

  static TrimesterSnapshot snapshotFor(GradesReportModel report, TrimesterInfo trimester) {
    final scores = <SubjectScore>[];
    for (final subject in report.subjects) {
      final finalScore = subject.trimesterGrades[trimester.id]?.finalScore;
      if (finalScore != null) {
        scores.add(SubjectScore(
          name: subject.subjectName,
          teacher: subject.teacherName,
          score: finalScore,
        ));
      }
    }
    scores.sort((a, b) => b.score.compareTo(a.score));
    return TrimesterSnapshot(
      trimester: trimester,
      scores: scores,
      totalSubjects: report.subjects.length,
    );
  }
}

/// "LUCIANA FLORES" -> "Luciana Flores"
String toTitleCase(String input) {
  return input
      .trim()
      .split(RegExp(r'\s+'))
      .where((w) => w.isNotEmpty)
      .map((w) => w[0].toUpperCase() + w.substring(1).toLowerCase())
      .join(' ');
}
