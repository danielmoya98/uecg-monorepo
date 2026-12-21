import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/course_detail_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/passing_gap.dart';

void main() {
  test('trimestre y año, con el mismo redondeo que el cierre', () {
    expect(passingGap(39, const {}).trimester?.text, 'Faltan 12');
    expect(passingGap(50, const {}).trimester?.text, 'Falta 1');
    expect(passingGap(null, const {}), (trimester: null, year: null));
    for (var f = 0; f <= 100; f++) {
      final approved = ((40 + 60 + f) / 3).round() >= 51;
      expect(passingGap(f, const {1: 40, 2: 60}).year!.ok, approved, reason: 'nota $f');
    }
    expect(passingGap(null, const {1: 40, 2: 50}).year?.text, 'Año: necesita 62');
    expect(passingGap(80, const {1: 20, 2: 30}).year?.text, 'Año: ya no alcanza');
    expect(passingGap(45, const {1: 40, 3: null}).year?.text, '3.º trim.: necesita 67');
    expect(passingGap(45, const {2: null, 3: null}).year, isNull);
    expect(passingGap(90, const {1: 70, 3: null}).year?.text, 'Año asegurado');
  });

  test('la planilla lee los otros trimestres y aplica el reforzamiento', () {
    final row = GradeSheetRow.fromJson({
      'enrollmentId': 'e',
      'student': <String, dynamic>{},
      'grade': {'scoreSaber': 30, 'recoveryScore': 80},
      'otherTrimesters': [
        {'order': 1, 'finalScore': 45},
        {'order': 2, 'finalScore': null},
      ],
    });
    expect(row.finalScore, 51);
    expect(row.withScores({GradeField.hacer: 30}).finalScore, 60);
    expect(row.withScores({GradeField.ser: 5}).otherTrimesters, {1: 45, 2: null});
  });

  testWidgets('se ve en un celular chico con letra grande y calla si va bien', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    Future<void> show(PassingGap gap) => tester.pumpWidget(MaterialApp(
          home: MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(2)),
            child: Scaffold(body: PassingGapLine(gap: gap)),
          ),
        ));
    await show(passingGap(39, const {1: 40, 3: null}));
    expect(find.text('Faltan 12'), findsOneWidget);
    expect(find.text('3.º trim.: necesita 73'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await show(passingGap(80, const {1: 70, 2: 60}));
    expect(find.byType(Text), findsNothing);
  });
}
