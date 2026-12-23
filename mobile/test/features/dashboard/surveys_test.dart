import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/survey_model.dart';
import 'package:uecg_app/features/dashboard/data/repositories/surveys_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/surveys_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/survey_card.dart';

import '../../support/fake_adapter.dart';

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('el tutor elige, envía una vez y ya no puede cambiarla', (tester) async {
    // Celular chico con la letra más grande.
    tester.view.physicalSize = const Size(640, 1600);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final sent = <Object?>[];
    final repo = SurveysRepository(
      dio: dioWith(FakeAdapter((o) {
        if (o.method == 'POST') sent.add([o.path, o.data]);
        return (
          status: 200,
          body: {
            'success': true,
            'data': [
              {
                'id': 's1',
                'question': '¿Qué horario prefieres para la entrega de notas del segundo trimestre?',
                'closesOn': '2027-06-04',
                'options': [
                  {'id': 'o1', 'text': 'Por la mañana, antes de que empiecen las clases'},
                  {'id': 'o2', 'text': 'Por la tarde'},
                ],
                'answered': sent.isNotEmpty,
              },
            ],
          },
        );
      })),
    );
    await tester.pumpWidget(ProviderScope(
      overrides: [surveysRepositoryProvider.overrideWithValue(repo)],
      child: MaterialApp(
        theme: AppTheme.themeFor(AppPalette.light),
        builder: (context, child) =>
            MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(1.6)), child: child!),
        home: Scaffold(
          body: Consumer(
            builder: (_, ref, __) => ListView(
              children: [for (final s in ref.watch(surveysProvider).value ?? const <Survey>[]) SurveyCard(survey: s)],
            ),
          ),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('SIN RESPONDER'), findsOneWidget);

    await tester.ensureVisible(find.text('ENVIAR RESPUESTA'));
    await tester.tap(find.text('ENVIAR RESPUESTA'));
    await tester.pumpAndSettle();
    expect(sent, isEmpty, reason: 'Sin elegir no se envía nada');

    await tester.tap(find.text('Por la tarde'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('ENVIAR RESPUESTA'));
    await tester.tap(find.text('ENVIAR RESPUESTA'));
    await tester.pumpAndSettle();
    expect(sent, [
      ['/surveys/s1/reply', {'optionId': 'o2'}],
    ]);
    expect(find.text('RESPONDIDA'), findsOneWidget);
    expect(find.text('ENVIAR RESPUESTA'), findsNothing);
  });

  test('ignora una encuesta sin fecha', () => expect(Survey.listFrom([{'id': 's'}, null]), isEmpty));
}
