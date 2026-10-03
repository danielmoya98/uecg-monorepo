import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/grades_provider.dart';

class ParentGradesView extends ConsumerStatefulWidget {
  const ParentGradesView({super.key});

  @override
  ConsumerState<ParentGradesView> createState() => _ParentGradesViewState();
}

class _ParentGradesViewState extends ConsumerState<ParentGradesView> {
  int _selectedStudentIndex = 0;
  int _selectedTrimesterIndex = 0;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final user = ref.watch(authProvider).user;
    final students = user?['students'] as List<dynamic>? ?? [];

    if (students.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.people_outline, size: 48, color: Colors.grey),
              const SizedBox(height: 12),
              Text(
                'No hay estudiantes vinculados a este perfil de tutor.',
                style: textTheme.bodyMedium?.copyWith(color: Colors.grey.shade700),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }

    final safeStudentIndex =
        _selectedStudentIndex < students.length ? _selectedStudentIndex : 0;
    final currentStudent = students[safeStudentIndex] as Map<String, dynamic>;
    final studentId = currentStudent['id']?.toString() ?? '';

    final gradesState = ref.watch(parentGradesProvider(studentId));

    return RefreshIndicator(
      onRefresh: () => ref.read(parentGradesProvider(studentId).notifier).refresh(),
      child: gradesState.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppTheme.swissBlue),
        ),
        error: (error, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 48, color: Colors.red),
                const SizedBox(height: 12),
                Text(
                  'No se pudieron cargar las calificaciones del estudiante',
                  style: textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 6),
                Text(
                  error.toString().replaceAll('Exception: ', ''),
                  style: textTheme.bodySmall?.copyWith(color: Colors.grey),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () =>
                      ref.read(parentGradesProvider(studentId).notifier).refresh(),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.inkBlack,
                    foregroundColor: AppTheme.pureWhite,
                  ),
                  child: const Text('Reintentar'),
                ),
              ],
            ),
          ),
        ),
        data: (report) {
          if (report.trimesters.isEmpty) {
            return Center(
              child: Text('No hay trimestres configurados', style: textTheme.bodyMedium),
            );
          }

          final isAnnualTab = _selectedTrimesterIndex == report.trimesters.length;
          final safeTrimesterIndex = _selectedTrimesterIndex < report.trimesters.length
              ? _selectedTrimesterIndex
              : 0;
          final currentTrimester = report.trimesters[safeTrimesterIndex];

          final List<int> validScores = [];
          if (isAnnualTab) {
            for (final sub in report.subjects) {
              final score = sub.annualSummary?.finalAnnualScore ?? sub.annualSummary?.annualAverage;
              if (score != null) {
                validScores.add(score);
              }
            }
          } else {
            for (final sub in report.subjects) {
              final grade = sub.trimesterGrades[currentTrimester.id];
              if (grade?.finalScore != null) {
                validScores.add(grade!.finalScore!);
              }
            }
          }

          final average = validScores.isNotEmpty
              ? (validScores.reduce((a, b) => a + b) / validScores.length).toStringAsFixed(1)
              : '--';

          return ListView(
            padding: const EdgeInsets.all(24.0),
            children: [
              // Selector de Hijos (si hay más de 1)
              if (students.length > 1) ...[
                Text('SELECCIONAR ESTUDIANTE', style: textTheme.labelSmall),
                const SizedBox(height: 8),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: List.generate(students.length, (idx) {
                      final st = students[idx] as Map<String, dynamic>;
                      final isSelected = safeStudentIndex == idx;
                      final name = '${st['firstName'] ?? ''} ${st['lastName'] ?? ''}'.trim();
                      return Padding(
                        padding: const EdgeInsets.only(right: 8.0),
                        child: ChoiceChip(
                          label: Text(name.toUpperCase()),
                          selected: isSelected,
                          selectedColor: AppTheme.inkBlack,
                          labelStyle: TextStyle(
                            color: isSelected ? AppTheme.pureWhite : AppTheme.inkBlack,
                            fontWeight: FontWeight.bold,
                            fontSize: 10,
                          ),
                          onSelected: (selected) {
                            if (selected) {
                              setState(() {
                                _selectedStudentIndex = idx;
                              });
                            }
                          },
                        ),
                      );
                    }),
                  ),
                ),
                const SizedBox(height: 16),
              ],

              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('BOLETÍN DE CALIFICACIONES', style: textTheme.labelSmall),
                  Flexible(
                    child: Text(
                      report.studentFullName.toUpperCase(),
                      style: textTheme.labelSmall?.copyWith(color: AppTheme.swissBlue),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                report.classroomLabel,
                style: textTheme.labelSmall?.copyWith(color: Colors.grey.shade600),
              ),
              const SizedBox(height: 16),

              // Selector de Trimestres + Resumen Anual
              Container(
                padding: const EdgeInsets.all(4.0),
                decoration: BoxDecoration(
                  color: AppTheme.pureWhite,
                  border: Border.all(color: AppTheme.lineGray, width: 1),
                ),
                child: Row(
                  children: [
                    ...List.generate(report.trimesters.length, (index) {
                      final trim = report.trimesters[index];
                      final isSelected = !isAnnualTab && safeTrimesterIndex == index;
                      return Expanded(
                        child: GestureDetector(
                          onTap: () => setState(() => _selectedTrimesterIndex = index),
                          child: Container(
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            decoration: BoxDecoration(
                              color: isSelected ? AppTheme.inkBlack : Colors.transparent,
                            ),
                            child: Column(
                              children: [
                                Text(
                                  trim.displayName,
                                  textAlign: TextAlign.center,
                                  style: textTheme.labelSmall?.copyWith(
                                    color: isSelected ? AppTheme.pureWhite : AppTheme.inkBlack,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 10,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  trim.statusLabel,
                                  style: TextStyle(
                                    fontSize: 8,
                                    fontWeight: FontWeight.w900,
                                    color: trim.isOpen
                                        ? (isSelected ? Colors.greenAccent : Colors.green.shade700)
                                        : (isSelected ? Colors.white60 : Colors.grey.shade600),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),
                    // Tab de Resumen Anual
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _selectedTrimesterIndex = report.trimesters.length),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          decoration: BoxDecoration(
                            color: isAnnualTab ? AppTheme.inkBlack : Colors.transparent,
                          ),
                          child: Column(
                            children: [
                              Text(
                                'ANUAL',
                                textAlign: TextAlign.center,
                                style: textTheme.labelSmall?.copyWith(
                                  color: isAnnualTab ? AppTheme.pureWhite : AppTheme.inkBlack,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 10,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'LEY 070',
                                style: TextStyle(
                                  fontSize: 8,
                                  fontWeight: FontWeight.w900,
                                  color: isAnnualTab ? Colors.amberAccent : AppTheme.swissBlue,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              // Dictamen de Promoción en el Resumen Anual (si existe)
              if (isAnnualTab && report.promotionStatus != null) ...[
                Container(
                  padding: const EdgeInsets.all(16.0),
                  decoration: BoxDecoration(
                    color: report.promotionStatus == 'PROMOVIDO' || report.promotionStatus == 'EGRESADO'
                        ? Colors.green.shade50
                        : (report.promotionStatus == 'RETENIDO' ? Colors.red.shade50 : Colors.amber.shade50),
                    border: Border.all(
                      color: report.promotionStatus == 'PROMOVIDO' || report.promotionStatus == 'EGRESADO'
                          ? Colors.green.shade700
                          : (report.promotionStatus == 'RETENIDO' ? Colors.red.shade700 : Colors.amber.shade800),
                      width: 1.5,
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        report.promotionStatus == 'PROMOVIDO' || report.promotionStatus == 'EGRESADO'
                            ? Icons.verified
                            : (report.promotionStatus == 'RETENIDO' ? Icons.error_outline : Icons.pending_actions),
                        color: report.promotionStatus == 'PROMOVIDO' || report.promotionStatus == 'EGRESADO'
                            ? Colors.green.shade800
                            : (report.promotionStatus == 'RETENIDO' ? Colors.red.shade800 : Colors.amber.shade900),
                        size: 28,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'DICTAMEN DE PROMOCIÓN ANUAL',
                              style: TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 0.8,
                                color: Colors.grey.shade800,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              report.promotionBadgeText,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w900,
                                color: report.promotionStatus == 'PROMOVIDO' || report.promotionStatus == 'EGRESADO'
                                    ? Colors.green.shade900
                                    : (report.promotionStatus == 'RETENIDO' ? Colors.red.shade900 : Colors.amber.shade900),
                              ),
                            ),
                            if (report.promotionNotes != null && report.promotionNotes!.isNotEmpty) ...[
                              const SizedBox(height: 4),
                              Text(
                                report.promotionNotes!,
                                style: TextStyle(fontSize: 10, color: Colors.grey.shade700, fontStyle: FontStyle.italic),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // Promedio Global
              Container(
                padding: const EdgeInsets.all(20.0),
                decoration: BoxDecoration(
                  color: AppTheme.swissBlue.withOpacity(0.05),
                  border: Border.all(color: AppTheme.swissBlue, width: 2),
                ),
                child: Column(
                  children: [
                    Text(
                      isAnnualTab
                          ? 'PROMEDIO ANUAL CONSOLIDADO (T1 + T2 + T3) / 3'
                          : 'PROMEDIO DEL TRIMESTRE (${currentTrimester.displayName.toUpperCase()})',
                      style: textTheme.labelSmall,
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      average,
                      style: textTheme.displayLarge?.copyWith(
                          fontSize: 44,
                          color: AppTheme.swissBlue,
                          fontWeight: FontWeight.w900),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'ESCALA LEY 070 (0 - 100 PTS • MÍNIMO APROBATORIO 51 PTS)',
                      style: textTheme.labelSmall?.copyWith(
                          fontSize: 9, color: AppTheme.inkBlack.withOpacity(0.6)),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              Text(
                isAnnualTab ? 'SÁBANA DE NOTAS ANUALES POR MATERIA' : 'DESGLOSE POR MATERIA',
                style: textTheme.labelSmall,
              ),
              const SizedBox(height: 12),

              if (report.subjects.isEmpty)
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(border: Border.all(color: AppTheme.lineGray)),
                  child: const Center(child: Text('No hay materias registradas')),
                ),

              ...report.subjects.map((sub) {
                if (isAnnualTab) {
                  final summary = sub.annualSummary;
                  final finalScore = summary?.finalAnnualScore ?? summary?.annualAverage;
                  final isPassing = finalScore != null && finalScore >= 51;

                  return Container(
                    margin: const EdgeInsets.only(bottom: 8.0),
                    padding: const EdgeInsets.all(14.0),
                    decoration: BoxDecoration(
                      border: Border.all(
                        color: finalScore == null
                            ? AppTheme.lineGray
                            : (isPassing ? Colors.green.shade200 : Colors.red.shade300),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(sub.subjectName,
                                  style: textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.bold)),
                              Text('Prof. ${sub.teacherName}',
                                  style: TextStyle(fontSize: 10, color: Colors.grey.shade600)),
                              const SizedBox(height: 4),
                              if (summary != null) ...[
                                Text(
                                  'T1: ${summary.t1FinalScore ?? '-'} • T2: ${summary.t2FinalScore ?? '-'} • T3: ${summary.t3FinalScore ?? '-'} • Prom: ${summary.annualAverage ?? '-'}',
                                  style: TextStyle(
                                    fontSize: 10,
                                    color: Colors.grey.shade700,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                if (summary.decemberExamScore != null)
                                  Text(
                                    'Recuperatorio Diciembre: ${summary.decemberExamScore} pts',
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: Colors.amber,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                              ] else
                                const Text(
                                  'Promedio anual pendiente de consolidación',
                                  style: TextStyle(fontSize: 10, color: Colors.grey, fontStyle: FontStyle.italic),
                                ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                          decoration: BoxDecoration(
                            color: finalScore == null
                                ? AppTheme.pureWhite
                                : (isPassing ? Colors.green.shade50 : Colors.red.shade50),
                            border: Border.all(
                              color: finalScore == null
                                  ? AppTheme.lineGray
                                  : (isPassing ? Colors.green.shade800 : Colors.red.shade800),
                              width: 1,
                            ),
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                finalScore != null ? finalScore.toString() : '--',
                                style: textTheme.bodyLarge?.copyWith(
                                  color: finalScore == null
                                      ? Colors.grey
                                      : (isPassing ? Colors.green.shade800 : Colors.red.shade800),
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              if (finalScore != null)
                                Text(
                                  isPassing ? 'APROBADO' : 'REPROBADO',
                                  style: TextStyle(
                                    fontSize: 7,
                                    fontWeight: FontWeight.w900,
                                    color: isPassing ? Colors.green.shade800 : Colors.red.shade800,
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }

                // Renderizado para vista trimestral regular
                final grade = sub.trimesterGrades[currentTrimester.id];
                final score = grade?.finalScore;

                if (score == null) {
                  return Container(
                    margin: const EdgeInsets.only(bottom: 8.0),
                    padding: const EdgeInsets.all(14.0),
                    decoration:
                        BoxDecoration(border: Border.all(color: AppTheme.lineGray, width: 1)),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(sub.subjectName,
                                style: textTheme.bodyMedium
                                    ?.copyWith(fontWeight: FontWeight.bold)),
                            Text('Prof. ${sub.teacherName}',
                                style: TextStyle(
                                    fontSize: 10, color: Colors.grey.shade600)),
                          ],
                        ),
                        const Text('Sin calificar',
                            style: TextStyle(
                                fontSize: 11,
                                color: Colors.grey,
                                fontStyle: FontStyle.italic)),
                      ],
                    ),
                  );
                }

                final isFailing = score < 51; // Reprobación Ley 070

                return Container(
                  margin: const EdgeInsets.only(bottom: 8.0),
                  padding: const EdgeInsets.all(14.0),
                  decoration: BoxDecoration(
                    border: Border.all(
                        color: isFailing ? Colors.red.shade300 : AppTheme.lineGray,
                        width: 1),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(sub.subjectName,
                                style: textTheme.bodyLarge
                                    ?.copyWith(fontWeight: FontWeight.bold)),
                            const SizedBox(height: 2),
                            Text(
                              'Ser: ${grade?.scoreSer ?? '-'} • Saber: ${grade?.scoreSaber ?? '-'} • Hacer: ${grade?.scoreHacer ?? '-'} • Auto: ${grade?.scoreAuto ?? '-'}',
                              style: TextStyle(
                                  fontSize: 10,
                                  color: Colors.grey.shade700,
                                  fontWeight: FontWeight.w500),
                            ),
                            if (grade?.recoveryScore != null)
                              Text(
                                'Reforzamiento: ${grade?.recoveryScore} pts',
                                style: const TextStyle(
                                    fontSize: 10,
                                    color: Colors.amber,
                                    fontWeight: FontWeight.bold),
                              ),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                        decoration: BoxDecoration(
                          color: isFailing ? Colors.red.shade50 : AppTheme.pureWhite,
                          border: Border.all(
                              color: isFailing ? Colors.red.shade800 : AppTheme.lineGray,
                              width: 1),
                        ),
                        child: Text(
                          score.toString(),
                          style: textTheme.bodyLarge?.copyWith(
                            color: isFailing ? Colors.red.shade800 : AppTheme.inkBlack,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ],
          );
        },
      ),
    );
  }
}