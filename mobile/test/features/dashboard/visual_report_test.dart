import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/grade_model.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/visual_report_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';

GradesReportModel _report(Map<String, List<int?>> subjects) => GradesReportModel(
      academicYearName: '2027',
      studentFullName: 'QUISPE MAMANI MARÍA FERNANDA',
      classroomLabel: 'Tercero "B" - Secundaria',
      // Desordenados a propósito.
      trimesters: const [
        TrimesterInfo(id: 't2', name: 'SEGUNDO_TRIMESTRE', order: 2, isOpen: false),
        TrimesterInfo(id: 't1', name: 'PRIMER_TRIMESTRE', order: 1, isOpen: false),
        TrimesterInfo(id: 't3', name: 'TERCER_TRIMESTRE', order: 3, isOpen: true),
      ],
      subjects: [
        for (final e in subjects.entries)
          SubjectGradesModel(
            assignmentId: e.key,
            subjectId: e.key,
            subjectName: e.key,
            teacherName: 'Docente',
            trimesterGrades: {
              for (final (i, s) in e.value.indexed)
                if (s != null) 't${i + 1}': TrimesterScore(finalScore: s),
            },
          ),
      ],
    );

void main() {
  const long = 'Comunicación y Lenguajes: Lengua Castellana y Originaria';
  final report = _report({
    long: [48, 62, null],
    'Matemática': [70, 55, null],
    'Física': [60, 60, null],
    'Música': [80, null, null],
  });

  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  test('compara los dos últimos trimestres con nota', () {
    SubjectTrend trend(List<int?> s) => SubjectTrend(name: 'x', scores: s);
    expect(trend([48, 62, null]).changeLabel, 'Subió 14 desde el 1° trim.');
    expect(trend([70, null, 55]).changeLabel, 'Bajó 15 desde el 1° trim.');
    expect(trend([60, 70, 70]).changeLabel, 'Se mantuvo desde el 2° trim.');
    expect(trend([80, null, null]).change, isNull);
    expect(GradeInsights.subjectTrends(report).first.scores, [48, 62, null]);
  });

  Future<void> show(WidgetTester tester, GradesReportModel r, Size size, double scale, AppPalette palette) async {
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    AppTheme.usePalette(palette);
    addTearDown(() => AppTheme.usePalette(AppPalette.light));
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.themeFor(palette),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
        child: child!,
      ),
      home: Scaffold(body: SingleChildScrollView(child: VisualReportEntry(report: r))),
    ));
    await tester.pumpAndSettle();
  }

  for (final (name, size, scale, palette) in [
    ('chico', const Size(320, 640), 1.3, AppPalette.light),
    ('letra-doble', const Size(360, 640), 2.0, AppPalette.light),
    ('grande', const Size(393, 1500), 1.0, AppPalette.dark),
  ]) {
    testWidgets('muestra la evolución: $name', (tester) async {
      await show(tester, report, size, scale, palette);
      expect(find.text('1 materia subió · 1 bajó'), findsOneWidget);
      await tester.tap(find.byKey(const Key('visual-report-entry')));
      await tester.pumpAndSettle();

      expect(find.bySemanticsLabel(RegExp(r'1° TRIM\. 64\.5\. 2° TRIM\. 59\.0\. 3° TRIM\. sin notas')), findsOneWidget);
      final list = find.byType(Scrollable).last;
      await tester.scrollUntilVisible(find.textContaining('2° trim.: 3 de 4 materias'), 100, scrollable: list);
      await tester.scrollUntilVisible(find.text('LO QUE MÁS CAMBIÓ'), 100, scrollable: list);
      await tester.scrollUntilVisible(find.textContaining('el boletín oficial es el del SIE'), 200, scrollable: list);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('sin notas publicadas no aparece', (tester) async {
    await show(tester, _report({'Física': [null, null, null]}), const Size(320, 640), 1, AppPalette.light);
    expect(find.byKey(const Key('visual-report-entry')), findsNothing);
  });
}
