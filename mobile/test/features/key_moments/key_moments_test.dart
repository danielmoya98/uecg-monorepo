import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/auth/presentation/widgets/pin_lock_gate.dart';
import 'package:uecg_app/features/dashboard/data/repositories/grades_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/grades_provider.dart';
import 'package:uecg_app/features/key_moments/data/key_moments_repository.dart';
import 'package:uecg_app/features/key_moments/presentation/key_moments_gate.dart';
import 'package:uecg_app/features/key_moments/presentation/kuntur.dart';

import '../../support/fake_adapter.dart';

Map<String, dynamic> _promotion(String name, {String id = 'e1'}) => {
      'key': 'promotion:$id:PROMOVIDO',
      'pose': 'GRADUATE',
      'kicker': 'Gestión 2026',
      'title': '¡$name fue promovida!',
      'message': 'Felicidades a toda la familia. Pasa a 1.º de Secundaria.',
      'stats': [
        {'label': 'Promedio anual', 'value': '78'},
        {'label': 'Mejor materia', 'value': 'Comunicación y Lenguajes: Lengua Castellana'},
        {'label': 'Asistencia', 'value': '96 %'},
      ],
      'report': {'academicYearId': 'y1', 'studentId': 's1'},
    };

class _Locked extends AppLocked {
  @override
  bool build() => true;
}

void main() {
  late FakeAdapter api;
  late GlobalKey<NavigatorState> nav;

  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  List<String> seen() =>
      [for (final r in api.requests.where((r) => r.method == 'POST')) (r.data as Map)['key'] as String];

  Future<void> open(
    WidgetTester tester,
    List<Map<String, dynamic>> moments, {
    Size size = const Size(390, 844),
    double textScale = 1,
    bool reduced = false,
    bool locked = false,
    ({int status, Object? body}) Function()? answer,
  }) async {
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    nav = GlobalKey();
    api = FakeAdapter((r) => answer != null && r.path == '/key-moments'
        ? answer()
        : (status: 200, body: {'success': true, 'data': r.path == '/key-moments' ? moments : {}}));
    await tester.pumpWidget(ProviderScope(
      overrides: [
        keyMomentsRepositoryProvider.overrideWithValue(KeyMomentsRepository(dio: dioWith(api))),
        gradesRepositoryProvider.overrideWithValue(GradesRepository(dio: dioWith(api))),
        if (locked) appLockedProvider.overrideWith(_Locked.new),
      ],
      child: MaterialApp(
        navigatorKey: nav,
        theme: AppTheme.themeFor(AppPalette.light),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(textScale), disableAnimations: reduced),
          child: child!,
        ),
        home: const KeyMomentsGate(child: Scaffold(body: Text('PANEL'))),
      ),
    ));
  }

  /// La espera inicial y la apertura de la pantalla, sin completar la animación.
  Future<void> arrive(WidgetTester tester) async {
    await tester.pump(const Duration(milliseconds: 800));
    await tester.pump(const Duration(milliseconds: 100));
    await tester.pump(const Duration(milliseconds: 400));
  }

  testWidgets('celebra una vez, se marca como visto y vuelve al panel', (tester) async {
    await open(tester, [_promotion('Ana')]);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.byType(Kuntur), findsNothing, reason: 'primero se ve el panel');
    await arrive(tester);
    expect(find.byType(Kuntur), findsOneWidget);
    expect(seen(), ['promotion:e1:PROMOVIDO']);

    await tester.pumpAndSettle();
    expect(find.text('¡Ana fue promovida!'), findsOneWidget);
    expect(tester.hasRunningAnimations, isFalse, reason: 'terminada la entrada, nada sigue animándose');

    await tester.tap(find.byKey(const Key('key-moment-next')));
    await tester.pumpAndSettle();
    expect(find.byType(Kuntur), findsNothing);
    expect(find.text('PANEL'), findsOneWidget);
  });

  testWidgets('el primer toque completa la animación y el segundo cierra', (tester) async {
    await open(tester, [_promotion('Ana')]);
    await arrive(tester);
    await tester.tapAt(const Offset(10, 400));
    await tester.pumpAndSettle();
    expect(find.byType(Kuntur), findsOneWidget);
    await tester.tapAt(const Offset(10, 400));
    await tester.pumpAndSettle();
    expect(find.byType(Kuntur), findsNothing);
  });

  testWidgets('con dos hijos pasa de uno a otro', (tester) async {
    await open(tester, [_promotion('Ana'), _promotion('Luz', id: 'e2')]);
    await arrive(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Siguiente (1 de 2)'));
    await tester.pumpAndSettle();
    expect(find.text('¡Luz fue promovida!'), findsOneWidget);
    expect(seen(), hasLength(2));
    expect(find.text('Continuar'), findsOneWidget);
  });

  testWidgets('el boletín que abre es el de esa gestión y ese hijo', (tester) async {
    await open(tester, [_promotion('Ana')]);
    await arrive(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('key-moment-report')));
    await tester.pump(); // abre la hoja
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pump(const Duration(milliseconds: 500));
    final request = api.requests.last;
    expect(request.path, '/annual-closure/student-report/s1');
    expect(request.queryParameters, {'academicYearId': 'y1'});
    await tester.pumpAndSettle();
  });

  testWidgets('no interrumpe si la persona ya entró a otra pantalla', (tester) async {
    await open(tester, [_promotion('Ana')]);
    await tester.pump(const Duration(milliseconds: 100));
    nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => const Scaffold(body: Text('FORMULARIO'))));
    await arrive(tester);
    await tester.pumpAndSettle();
    expect(find.text('FORMULARIO'), findsOneWidget);
    expect(seen(), isEmpty, reason: 'queda pendiente para la próxima vez');
  });

  testWidgets('espera a que se quite el PIN', (tester) async {
    await open(tester, [_promotion('Ana')], locked: true);
    await arrive(tester);
    expect(seen(), isEmpty);
    ProviderScope.containerOf(tester.element(find.text('PANEL'))).read(appLockedProvider.notifier).set(false);
    await tester.pumpAndSettle();
    expect(find.byType(Kuntur), findsOneWidget);
  });

  testWidgets('sin nada que celebrar, o con la API caída o antigua, solo se ve el panel', (tester) async {
    for (final answer in <({int status, Object? body}) Function()?>[
      null,
      () => (status: 404, body: {'message': 'Cannot GET'}),
      () => (status: 200, body: {'data': [{'sin': 'clave'}]}),
    ]) {
      await open(tester, const [], answer: answer);
      await arrive(tester);
      await tester.pumpAndSettle();
      expect(find.text('PANEL'), findsOneWidget);
      expect(find.byType(Kuntur), findsNothing);
      await tester.pumpWidget(const SizedBox());
    }
  });

  testWidgets('con «reducir animaciones» aparece completo al instante', (tester) async {
    await open(tester, [_promotion('Ana')], reduced: true);
    await arrive(tester);
    expect(tester.hasRunningAnimations, isFalse);
    expect(tester.widget<Kuntur>(find.byType(Kuntur)).cap, 1);
  });

  const devices = {
    'chico': (Size(320, 568), 1.0),
    'angosto con texto al doble': (Size(360, 640), 2.0),
    'horizontal': (Size(780, 360), 1.0),
    'tablet': (Size(800, 1280), 1.0),
  };
  for (final device in devices.entries) {
    testWidgets('cabe en ${device.key} y se llega al botón', (tester) async {
      final (size, scale) = device.value;
      await open(tester, [_promotion('Maximiliana')], size: size, textScale: scale);
      await arrive(tester);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.ensureVisible(find.byKey(const Key('key-moment-next')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('key-moment-next')));
      await tester.pumpAndSettle();
      expect(find.byType(Kuntur), findsNothing);
    });
  }
}
