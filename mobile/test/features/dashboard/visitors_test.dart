import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/repositories/portero_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/portero_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/visitors_screen.dart';

import '../../support/fake_adapter.dart';

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  Map<String, dynamic> visitor(String id, String name, String status) => {
        'id': id,
        'fullName': name,
        'visiting': 'Dirección',
        'reason': 'Entrega de documentos del estudiante',
        'ci': '5678901-1A',
        'enteredAt': '2027-03-10T13:05:00.000Z',
        'exitedAt': status == 'LEFT' ? '2027-03-10T14:00:00.000Z' : null,
        'status': status,
      };

  Future<FakeAdapter> pump(
    WidgetTester tester, {
    List<Map<String, dynamic>> items = const [],
    String? postError,
    Size size = const Size(390, 844),
    double text = 1,
  }) async {
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final api = FakeAdapter((o) => o.method == 'POST' && postError != null
        ? (status: 400, body: {'success': false, 'message': postError})
        : (status: 200, body: {'success': true, 'data': {'items': items}}));
    await tester.pumpWidget(ProviderScope(
      overrides: [porteroRepositoryProvider.overrideWithValue(PorteroRepository(dio: dioWith(api)))],
      child: MaterialApp(
        theme: AppTheme.swissTheme,
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(text)),
          child: child!,
        ),
        home: const VisitorsScreen(),
      ),
    ));
    await tester.pumpAndSettle();
    return api;
  }

  testWidgets('primero quienes siguen adentro, y marca su salida', (tester) async {
    final api = await pump(tester, items: [visitor('v2', 'Juan Mamani', 'LEFT'), visitor('v1', 'Rosa Choque', 'INSIDE')]);
    expect(tester.getTopLeft(find.text('Rosa Choque')).dy, lessThan(tester.getTopLeft(find.text('Juan Mamani')).dy));
    await tester.tap(find.text('MARCAR SALIDA'));
    await tester.pumpAndSettle();
    expect(api.requests.singleWhere((r) => r.method == 'PATCH').path, '/visitors/v1/exit');
    expect(find.text('Salida registrada: Rosa Choque.'), findsOneWidget);
  });

  testWidgets('registra un ingreso y pide los datos obligatorios', (tester) async {
    final api = await pump(tester);
    await tester.tap(find.byKey(const Key('visitor-add')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('visitor-save')));
    await tester.pumpAndSettle();
    expect(find.text('Completa este dato.'), findsNWidgets(2));
    await tester.enterText(find.byKey(const Key('visitor-name')), ' Rosa Choque ');
    await tester.enterText(find.byKey(const Key('visitor-visiting')), 'Regencia');
    await tester.tap(find.byKey(const Key('visitor-save')));
    await tester.pumpAndSettle();
    expect(api.requests.singleWhere((r) => r.method == 'POST').data, {'fullName': 'Rosa Choque', 'visiting': 'Regencia'});
    expect(find.byType(VisitorSheet), findsNothing);
  });

  testWidgets('si la API lo rechaza, conserva lo escrito', (tester) async {
    await pump(tester, postError: 'Esa persona ya figura adentro. Marca primero su salida.');
    await tester.tap(find.byKey(const Key('visitor-add')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('visitor-name')), 'Rosa Choque');
    await tester.enterText(find.byKey(const Key('visitor-visiting')), 'Regencia');
    await tester.tap(find.byKey(const Key('visitor-save')));
    await tester.pumpAndSettle();
    expect(find.textContaining('ya figura adentro'), findsOneWidget);
    expect(find.text('Rosa Choque'), findsOneWidget);
  });

  for (final (size, text) in const [(Size(320, 568), 1.3), (Size(360, 640), 2.0), (Size(780, 360), 1.0)]) {
    testWidgets('cabe en ${size.width.round()}x${size.height.round()} con texto $text', (tester) async {
      await pump(tester, items: [visitor('v1', 'Rosa Elena Choque Mamani de Quispe', 'INSIDE')], size: size, text: text);
      await tester.tap(find.byKey(const Key('visitor-add')));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });
  }
}
