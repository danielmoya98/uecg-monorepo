import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/agenda_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/agenda_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/agenda_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/course_agenda_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/date_labels.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/agenda_card.dart';

import '../../support/fake_adapter.dart';

void main() {
  late Object data;
  late List<(String, String, Object?)> calls;
  late AgendaRepository repo;

  final today = DateTime.now();
  String iso(int days) => DateTime.utc(today.year, today.month, today.day + days).toIso8601String().substring(0, 10);
  Map<String, dynamic> entry(String id, int days, String kind, {String? subject}) => {
        'id': id,
        'date': iso(days),
        'kind': kind,
        'title': 'Tema $id',
        'subject': subject,
        'notes': kind == 'EXAM' ? 'Traer regla' : null,
        'time': kind == 'EVENT' ? '10:00' : null,
      };

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    calls = [];
    repo = AgendaRepository(
      dio: dioWith(FakeAdapter((o) {
        calls.add((o.method, o.path, o.data));
        return (status: 200, body: {'success': true, 'data': data});
      })),
    );
  });

  Future<void> show(WidgetTester tester, Widget home, Size size, double scale, AppPalette palette) async {
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    AppTheme.usePalette(palette);
    addTearDown(() => AppTheme.usePalette(AppPalette.light));
    await tester.pumpWidget(ProviderScope(
      overrides: [agendaRepositoryProvider.overrideWithValue(repo)],
      child: MaterialApp(
        theme: AppTheme.themeFor(palette),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
          child: child!,
        ),
        home: home,
      ),
    ));
    await tester.pumpAndSettle();
  }

  test('nombra los días cercanos y descarta fechas ilegibles', () {
    final now = DateTime(2027, 3, 14, 23, 50);
    expect(dayLabel(DateTime(2027, 3, 14), now: now), 'Hoy');
    expect(dayLabel(DateTime(2027, 3, 15), now: now), 'Mañana');
    expect(dayLabel(DateTime(2027, 3, 16), now: now), 'mar 16 mar');
    expect(AgendaEntry.listFrom([{'date': 'x'}, null, {'date': '2027-03-15', 'kind': 'NUEVO'}]).single.kind, AgendaKind.event);
  });

  for (final (size, scale, palette) in [
    (const Size(320, 640), 1.3, AppPalette.light),
    (const Size(393, 873), 1.0, AppPalette.dark),
  ]) {
    testWidgets('la familia ve lo próximo y la agenda completa en ${size.width.toInt()} dp', (tester) async {
      const subject = 'Comunicación y Lenguajes: Lengua Castellana y Originaria';
      data = [
        entry('a', 0, 'TASK', subject: subject),
        entry('b', 1, 'EXAM', subject: subject),
        entry('c', 1, 'EVENT'),
        entry('d', 5, 'HOLIDAY'),
      ];
      await show(
        tester,
        const Scaffold(body: SingleChildScrollView(child: AgendaCard(childId: 'h1', childName: 'María Fernanda'))),
        size,
        scale,
        palette,
      );
      expect(calls.single.$2, '/agenda/student/h1');
      expect(find.text('Hoy'), findsOneWidget);
      expect(find.text('Examen de $subject'), findsOneWidget);
      expect(find.text('Tema d'), findsNothing);

      await tester.ensureVisible(find.text('VER AGENDA COMPLETA'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('VER AGENDA COMPLETA'));
      await tester.pumpAndSettle();
      expect(find.text('MAÑANA'), findsOneWidget);
      expect(find.text('Traer regla'), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Sin clases'), 200);
      expect(tester.takeException(), isNull);
    });

    testWidgets('el docente anota y quita en ${size.width.toInt()} dp', (tester) async {
      data = {
        'canWrite': true,
        'isNotebookMode': true,
        'items': [entry('b', 1, 'EXAM')],
      };
      await show(tester, const CourseAgendaScreen(assignmentId: 'm1', courseLabel: '3ro B · Física'), size, scale, palette);
      Future<void> tap(Finder f) async {
        await tester.ensureVisible(f);
        await tester.pumpAndSettle();
        await tester.tap(f);
        await tester.pumpAndSettle();
      }

      await tester.enterText(find.byType(TextField).first, ' Óptica ');
      await tap(find.text('ANOTAR Y AVISAR AL CURSO'));
      expect(find.text('Elige la fecha.'), findsOneWidget);
      expect(calls.where((c) => c.$1 == 'POST'), isEmpty);
      await tap(find.text('ELEGIR FECHA'));
      await tap(find.text('OK'));
      await tap(find.text('ANOTAR Y AVISAR AL CURSO'));
      final post = calls.firstWhere((c) => c.$1 == 'POST');
      expect(post.$2, '/agenda/assignments/m1');
      expect(post.$3, {'kind': 'EXAM', 'title': 'Óptica', 'date': iso(0)});

      await tap(find.byTooltip('Quitar Tema b'));
      await tap(find.text('QUITAR'));
      expect(calls.any((c) => c.$1 == 'DELETE' && c.$2 == '/agenda/b'), isTrue);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('sin permiso para anotar, solo lee', (tester) async {
    data = {'canWrite': false, 'isNotebookMode': false, 'items': []};
    await show(tester, const CourseAgendaScreen(assignmentId: 'm1', courseLabel: '3ro B'), const Size(320, 640), 1.3, AppPalette.light);
    expect(find.byType(TextField), findsNothing);
    expect(find.text('Todavía no hay nada anotado.'), findsOneWidget);
  });
}
