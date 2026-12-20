import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/advised_course_model.dart';
import 'package:uecg_app/features/dashboard/data/repositories/course_advisor_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/course_advisor_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/advised_course_screen.dart';

import '../../support/fake_adapter.dart';

const _course = AdvisedCourse(id: 'c1', grade: 'TERCERO', section: 'A', level: 'SECUNDARIA', students: 2);

final _overview = {
  'graded': true,
  'trimester': 2,
  'students': [
    {
      'enrollmentId': 'e1',
      'fullName': 'Ejemplo de Apellidos Largos María Fernanda',
      'average': 48,
      'failing': 3,
      'absences': 4,
      'lates': 12,
      'faults': 1,
      'alert': {
        'level': 'URGENT',
        'attended': false,
        'reasons': ['3 materias con nota menor a 51'],
      },
    },
    {'enrollmentId': 'e2', 'fullName': 'Muestra Luis', 'average': null},
  ],
};

final _detail = {
  'graded': true,
  'subjects': [
    {
      'subject': 'Comunicación y Lenguajes: Lengua Castellana y Originaria',
      'teacher': 'Docente de Nombre Largo Apellido',
      'scores': [70, 48, null],
    },
  ],
  'attendance': {
    'totals': {'PRESENT': 90, 'ABSENT': 4, 'LATE': 12, 'EXCUSED': 1},
    'days': [
      {'day': '2026-03-02', 'status': 'ESCAPE'},
    ],
  },
  'conduct': [
    {
      'title': 'Pelea',
      'description': 'En la cancha',
      'faultType': 'MUY_GRAVE',
      'incidentDate': '2026-03-05T14:00:00.000Z',
    },
  ],
  'alert': {
    'level': 'URGENT',
    'attended': true,
    'reasons': [
      {
        'text': '3 materias con nota menor a 51',
        'details': ['Física: 38', 'Química: 44'],
      },
    ],
  },
  'notes': [],
};

void main() {
  late FakeAdapter adapter;
  late CourseAdvisorRepository repo;

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    adapter = FakeAdapter((o) {
      final Object data = switch (o.path) {
        '/my-classroom' => [
            {'id': 'c1', 'grade': 'TERCERO', 'section': 'A', 'level': 'SECUNDARIA', 'students': 2},
          ],
        '/my-classroom/c1' => _overview,
        '/my-classroom/students/e1' => _detail,
        _ => <String, dynamic>{},
      };
      return (status: 200, body: {'success': true, 'data': data});
    });
    repo = CourseAdvisorRepository(dio: dioWith(adapter));
  });

  test('interpreta el curso, la alerta y el detalle del estudiante', () async {
    expect((await repo.courses()).single.displayName, '3° "A" · SECUNDARIA');
    final overview = await repo.course('c1');
    expect(overview.withAlert, 1);
    expect(overview.students.last.average, isNull);

    final d = await repo.student('e1');
    expect(d.subjects.single.scores, [70, 48, null]);
    expect(d.days.single.label, 'Llegó y luego faltó a clases');
    expect(d.alert!.reasons.single.details, 'Física: 38 · Química: 44');
    expect(d.conduct.single.fault, 'MUY GRAVE');
  });

  // Celular chico con letra grande y Redmi, en claro y oscuro.
  for (final (size, scale, palette) in [
    (const Size(320, 640), 1.3, AppPalette.light),
    (const Size(393, 873), 1.0, AppPalette.dark),
  ]) {
    testWidgets('el curso y el estudiante caben en ${size.width.toInt()} dp', (tester) async {
      tester.view.physicalSize = size * 2;
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      AppTheme.usePalette(palette);
      addTearDown(() => AppTheme.usePalette(AppPalette.light));

      await tester.pumpWidget(ProviderScope(
        overrides: [courseAdvisorRepositoryProvider.overrideWithValue(repo)],
        child: MaterialApp(
          theme: AppTheme.themeFor(palette),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
            child: child!,
          ),
          home: const AdvisedCourseScreen(course: _course),
        ),
      ));
      await tester.pumpAndSettle();
      // En el celular chico el segundo estudiante queda bajo el pliegue.
      expect(find.text('Muestra Luis'), size.height > 800 ? findsOneWidget : findsNothing);

      await tester.tap(find.text('CON ALERTA (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Muestra Luis'), findsNothing);

      await tester.tap(find.text('Ejemplo de Apellidos Largos María Fernanda'));
      await tester.pumpAndSettle();
      expect(find.text('ALERTA · ATENDIDA'), findsOneWidget);

      final save = find.text('GUARDAR NOTA');
      await tester.ensureVisible(save);
      await tester.pumpAndSettle();
      await tester.tap(save);
      await tester.pump();
      expect(find.text('Escribe al menos 5 letras.'), findsOneWidget);

      await tester.enterText(find.byType(TextField), '  Conversé con ella  ');
      await tester.ensureVisible(save);
      await tester.pumpAndSettle();
      await tester.tap(save);
      await tester.pumpAndSettle();
      final post = adapter.requests.singleWhere((r) => r.method == 'POST');
      expect(post.path, '/my-classroom/students/e1/notes');
      expect(post.data, {'note': 'Conversé con ella'});
      expect(tester.takeException(), isNull);
    });
  }
}
