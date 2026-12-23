import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/repositories/student_observations_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/student_observations_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/student_observations_screen.dart';

import '../../support/fake_adapter.dart';

void main() {
  late Map<String, dynamic> data;
  late List<(String, String, Object?)> writes;
  late StudentObservationsRepository repo;

  Map<String, dynamic> note(String id, {bool canEdit = false}) => {
        'id': id,
        'kind': 'FAMILY',
        'text': 'Texto $id',
        'createdAt': '2026-10-05T14:00:00Z',
        'editedAt': null,
        'author': 'Docente de Apellidos Bastante Largos',
        'subject': 'Comunicación y Lenguajes: Lengua Castellana y Originaria',
        'year': 2026,
        'canEdit': canEdit,
      };

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    writes = [];
    data = {
      'scope': 'OWN',
      'canWrite': true,
      'isAdvisor': true,
      'subjects': [
        {'id': 'm1', 'name': 'Comunicación y Lenguajes: Lengua Castellana y Originaria'},
      ],
      'items': [note('a', canEdit: true), note('b')],
    };
    repo = StudentObservationsRepository(
      dio: dioWith(FakeAdapter((o) {
        if (o.method != 'GET') writes.add((o.method, o.path, o.data));
        return (status: 200, body: {'success': true, 'data': data});
      })),
    );
  });

  Future<void> show(WidgetTester tester, Size size, double scale, AppPalette palette) async {
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    AppTheme.usePalette(palette);
    addTearDown(() => AppTheme.usePalette(AppPalette.light));
    await tester.pumpWidget(ProviderScope(
      overrides: [studentObservationsRepositoryProvider.overrideWithValue(repo)],
      child: MaterialApp(
        theme: AppTheme.themeFor(palette),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
          child: child!,
        ),
        home: const StudentObservationsScreen(enrollmentId: 'e1', fullName: 'Ejemplo de Apellidos Largos María'),
      ),
    ));
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  for (final (size, scale, palette) in [
    (const Size(320, 640), 1.3, AppPalette.light),
    (const Size(393, 873), 1.0, AppPalette.dark),
  ]) {
    testWidgets('escribe, corrige y borra en ${size.width.toInt()} dp', (tester) async {
      await show(tester, size, scale, palette);

      await tester.enterText(find.byType(TextField), ' No entregó la tarea ');
      await tap(tester, find.text('GUARDAR OBSERVACIÓN'));
      expect(writes.last.$1, 'POST');
      expect(writes.last.$2, '/student-observations/e1');
      expect(writes.last.$3, {'kind': 'ACADEMIC', 'text': 'No entregó la tarea', 'subjectId': 'm1'});

      // Solo la propia y reciente se puede tocar.
      expect(find.byTooltip('Corregir observación'), findsOneWidget);
      await tap(tester, find.byTooltip('Corregir observación'));
      await tester.enterText(find.byType(TextField), 'Vino la madre');
      await tap(tester, find.text('GUARDAR CORRECCIÓN'));
      expect(writes.last.$1, 'PATCH');
      expect(writes.last.$2, '/student-observations/a');
      expect(writes.last.$3, {'kind': 'FAMILY', 'text': 'Vino la madre'});
      expect(find.text('NUEVA OBSERVACIÓN'), findsOneWidget);

      await tap(tester, find.byTooltip('Borrar observación'));
      expect(writes.length, 2);
      await tap(tester, find.text('BORRAR'));
      expect(writes.last.$1, 'DELETE');
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('Dirección lee y no escribe', (tester) async {
    data = {...data, 'scope': 'ALL', 'canWrite': false, 'isAdvisor': false, 'subjects': [], 'items': [note('b')]};
    await show(tester, const Size(320, 640), 1.3, AppPalette.light);
    expect(find.text('Texto b'), findsOneWidget);
    expect(find.byType(TextField), findsNothing);
    expect(find.byTooltip('Borrar observación'), findsNothing);
  });
}
