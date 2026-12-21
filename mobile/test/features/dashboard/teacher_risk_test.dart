import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_dashboard_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_courses_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/teacher_risk_screen.dart';

import '../../support/fake_adapter.dart';

void main() {
  late List<Map<String, dynamic>> students;
  late TeacherDashboardRepository repo;

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    students = [
      {
        'enrollmentId': 'e1',
        'assignmentId': 'a1',
        'fullName': 'Ejemplo de Apellidos Largos María Fernanda',
        'subject': 'Comunicación y Lenguajes: Lengua Castellana y Originaria',
        'classroom': {'grade': 'TERCERO', 'section': 'A', 'level': 'SECUNDARIA'},
        'level': 'URGENT',
        'reasons': [
          {'type': 'FAILING', 'text': 'Nota 45 en el trimestre 2'},
          {'type': 'ABSENCES', 'text': 'Faltó 3 días a tu clase en 30 días'},
        ],
        'scores': [40, 45, null],
      },
    ];
    repo = TeacherDashboardRepository(
      dio: dioWith(FakeAdapter((o) => (
            status: 200,
            body: {
              'success': true,
              'data': o.path == '/early-alerts/mine' ? {'students': students} : <dynamic>[],
            }
          ))),
    );
  });

  for (final (size, scale, palette) in [
    (const Size(320, 640), 1.3, AppPalette.light),
    (const Size(393, 873), 1.0, AppPalette.dark),
  ]) {
    testWidgets('la lista cabe en ${size.width.toInt()} dp y dice por qué', (tester) async {
      tester.view.physicalSize = size * 2;
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      AppTheme.usePalette(palette);
      addTearDown(() => AppTheme.usePalette(AppPalette.light));
      Future<void> show() async {
        await tester.pumpWidget(ProviderScope(
          key: UniqueKey(),
          overrides: [teacherDashboardRepositoryProvider.overrideWithValue(repo)],
          child: MaterialApp(
            theme: AppTheme.themeFor(palette),
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
              child: child!,
            ),
            home: const TeacherRiskScreen(),
          ),
        ));
        await tester.pumpAndSettle();
      }

      await show();
      expect(find.text('Nota 45 en el trimestre 2'), findsOneWidget);
      expect(find.text('3.º trim.: necesita 67'), findsOneWidget);
      expect(find.text('45'), findsOneWidget);
      expect(find.text('URGENTE'), findsOneWidget);

      students = [];
      await show();
      expect(find.text('NADIE EN RIESGO'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
