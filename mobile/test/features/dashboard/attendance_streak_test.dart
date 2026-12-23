import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/attendance_summary_model.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/attendance_widgets.dart';

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  Future<void> show(WidgetTester tester, Object? streak) async {
    tester.view.physicalSize = const Size(640, 1280);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.themeFor(AppPalette.light),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(1.3)),
        child: child!,
      ),
      home: Scaffold(
        body: SingleChildScrollView(
          child: AttendanceSummaryBody(
            // Primeros días del mes: sin registros, la racha del año se sigue viendo.
            summary: AttendanceSummaryModel.fromJson({'month': '2027-05', 'streak': streak}),
            isCurrent: true,
          ),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  }

  testWidgets('muestra la racha y la mejor del año', (tester) async {
    await show(tester, {'current': 15, 'best': 22});
    expect(find.text('15 días seguidos sin faltar'), findsOneWidget);
    expect(find.text('Mejor racha del año: 22 días'), findsOneWidget);
    await show(tester, {'current': 15, 'best': 15});
    expect(find.text('Es la mejor racha del año'), findsOneWidget);
    await show(tester, {'current': 1, 'best': 1});
    expect(find.text('1 día sin faltar'), findsOneWidget);
  });

  testWidgets('tras una falta solo queda la mejor; sin datos no aparece', (tester) async {
    await show(tester, {'current': 0, 'best': 22});
    expect(find.text('Mejor racha del año: 22 días'), findsOneWidget);
    expect(find.textContaining('seguidos'), findsNothing);
    await show(tester, null);
    expect(find.byIcon(Icons.local_fire_department_rounded), findsNothing);
  });
}
