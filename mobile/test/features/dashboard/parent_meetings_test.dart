import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/parent_meeting_model.dart';
import 'package:uecg_app/features/dashboard/data/repositories/parent_meetings_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/parent_meetings_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/meeting_card.dart';

import '../../support/fake_adapter.dart';

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('el tutor confirma, y luego avisa que no podrá con su motivo', (tester) async {
    tester.view.physicalSize = const Size(640, 1600);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    bool? attending;
    final sent = <Object?>[];
    final repo = ParentMeetingsRepository(
      dio: dioWith(FakeAdapter((o) {
        if (o.method == 'PATCH') {
          sent.add([o.path, o.data]);
          attending = (o.data as Map)['attending'] as bool;
        }
        return (
          status: 200,
          body: {
            'success': true,
            'data': [
              {
                'id': 'm1',
                'title': 'Entrega de notas del segundo trimestre',
                'topics': 'Notas, conducta y fecha del aniversario',
                'date': '2027-06-04',
                'time': '18:00',
                'place': 'Salón de actos del bloque nuevo',
                'children': ['Ana', 'Beto'],
                'attending': attending,
                'canReply': true,
              },
            ],
          },
        );
      })),
    );
    await tester.pumpWidget(ProviderScope(
      overrides: [parentMeetingsRepositoryProvider.overrideWithValue(repo)],
      child: MaterialApp(
        theme: AppTheme.themeFor(AppPalette.light),
        builder: (context, child) =>
            MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(1.3)), child: child!),
        home: Scaffold(
          body: Consumer(
            builder: (_, ref, __) => ListView(
              children: [
                for (final m in ref.watch(parentMeetingsProvider).value ?? const <ParentMeeting>[]) MeetingCard(meeting: m),
              ],
            ),
          ),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('SIN RESPONDER'), findsOneWidget);
    expect(find.text('Por Ana y Beto'), findsOneWidget);

    await tester.tap(find.text('ASISTIRÉ'));
    await tester.pumpAndSettle();
    expect(find.text('ASISTIRÁS'), findsOneWidget);
    expect(find.text('ASISTIRÉ'), findsNothing);

    await tester.tap(find.text('YA NO PODRÉ IR'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), ' Trabajo ');
    await tester.tap(find.text('AVISAR'));
    await tester.pumpAndSettle();
    expect(find.text('NO PODRÁS IR'), findsOneWidget);
    expect(sent, [
      ['/parent-meetings/m1/reply', {'attending': true}],
      ['/parent-meetings/m1/reply', {'attending': false, 'comment': 'Trabajo'}],
    ]);
  });

  test('una reunión cancelada no espera respuesta', () {
    final m = ParentMeeting.tryParse({'id': 'm', 'date': '2027-06-04', 'cancelled': true, 'canReply': false})!;
    expect(m.needsReply, isFalse);
    expect(ParentMeeting.tryParse({'id': 'm'}), isNull);
  });
}
