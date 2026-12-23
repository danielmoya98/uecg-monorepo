import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/core/widgets/app_state_views.dart';
import 'package:uecg_app/core/widgets/kuntur.dart';

void main() {
  Widget app(Widget child, {bool reduced = false, double text = 1}) => MaterialApp(
        home: Builder(
          builder: (context) => MediaQuery(
            data: MediaQuery.of(context).copyWith(disableAnimations: reduced, textScaler: TextScaler.linear(text)),
            child: Scaffold(body: SingleChildScrollView(child: child)),
          ),
        ),
      );

  testWidgets('cada pose hace su gesto una vez y queda quieta', (tester) async {
    for (final pose in KunturPose.values) {
      await tester.pumpWidget(app(KunturFigure(key: ValueKey(pose), pose: pose, size: 100)));
      await tester.pump(const Duration(milliseconds: 700));
      expect(tester.takeException(), isNull);
      // Con una animación sin fin, esto no terminaría.
      await tester.pumpAndSettle();
      expect(tester.widget<Kuntur>(find.byType(Kuntur)).motion, 1);
      expect(find.bySemanticsLabel(RegExp(pose.label)), findsOneWidget);
    }
  });

  testWidgets('con «reducir animaciones» aparece ya quieto', (tester) async {
    await tester.pumpWidget(app(const KunturFigure(pose: KunturPose.greet, size: 100), reduced: true));
    expect(tester.widget<Kuntur>(find.byType(Kuntur)).motion, 1);
    expect(tester.hasRunningAnimations, isFalse);
  });

  testWidgets('las pantallas vacías, de error y de apoyo caben en un celular chico con letra grande', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(app(
      Column(
        children: [
          const AppEmptyState(pose: KunturPose.rest, title: 'TODO AL DÍA', message: 'No hay solicitudes de este tipo por responder.'),
          const AppEmptyState(icon: Icons.groups_outlined, title: 'SIN ESTUDIANTES'),
          AppErrorState(message: 'Sin conexión con el colegio.', onRetry: () {}),
          const SupportNote(),
        ],
      ),
      text: 1.6,
    ));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(
      tester.widgetList<Kuntur>(find.byType(Kuntur)).map((k) => k.pose),
      [KunturPose.rest, KunturPose.encourage, KunturPose.encourage],
    );
    expect(find.byIcon(Icons.groups_outlined), findsOneWidget);
  });
}
