import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/repositories/agenda_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/homework_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/agenda_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/homework_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/course_agenda_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/homework_screen.dart';

import '../../support/fake_adapter.dart';

final _photo = File('test/support/certificado_prueba.png').readAsBytesSync();

void main() {
  late FakeAdapter api;
  late List<Object?> mine;
  int status = 200;

  String inHours(int h) => DateTime.now().toUtc().add(Duration(hours: h)).toIso8601String();
  Map<String, dynamic> submission({String? feedback, bool late = false, String? text = 'Mi respuesta'}) => {
        'id': 's1', 'text': text, 'hasDocument': true, 'submittedAt': inHours(-1), 'late': late, //
        'feedback': feedback, 'reviewed': feedback != null,
      };
  Map<String, dynamic> homework(String id, int hours, {bool canSubmit = false, Map<String, dynamic>? sent}) => {
        'id': id, 'title': 'Tarea $id', 'notes': 'Páginas 10 a 12', //
        'subject': 'Comunicación y Lenguajes: Lengua Castellana y Originaria',
        'submitBy': inHours(hours), 'acceptsLate': false, 'canSubmit': canSubmit, 'submission': sent,
      };

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    status = 200;
    api = FakeAdapter((o) {
      if (o.method != 'GET') {
        return (status: status, body: status == 200 ? {'success': true, 'data': {}} : {'error': {'message': 'El plazo de entrega terminó.'}});
      }
      final Object data = switch (o.path) {
        '/homework/h/submissions' => {
            'title': 'Ensayo', 'submitBy': inHours(5), 'acceptsLate': true, 'canReview': true, //
            'students': [
              {'enrollmentId': 'e1', 'name': 'Mamani Quispe Ana', 'submission': submission(late: true)},
              {'enrollmentId': 'e2', 'name': 'Quispe Luis', 'submission': null},
            ],
          },
        '/homework/assignments/m1' => [
            {'id': 'h', 'title': 'Ensayo', 'submitBy': inHours(5), 'students': 2, 'submitted': 1, 'toReview': 1},
          ],
        '/agenda/assignments/m1' => {'canWrite': true, 'isNotebookMode': false, 'items': []},
        _ => mine,
      };
      return (status: 200, body: {'success': true, 'data': data});
    });
  });

  Future<void> show(WidgetTester tester, Widget home, {Size size = const Size(320, 640), double scale = 1.6}) async {
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      overrides: [
        homeworkRepositoryProvider.overrideWithValue(HomeworkRepository(dio: dioWith(api))),
        agendaRepositoryProvider.overrideWithValue(AgendaRepository(dio: dioWith(api))),
      ],
      child: MaterialApp(
        theme: AppTheme.themeFor(AppPalette.light),
        builder: (context, child) =>
            MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)), child: child!),
        home: home,
      ),
    ));
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder f) async {
    await tester.ensureVisible(f);
    await tester.pumpAndSettle();
    await tester.tap(f);
    await tester.pumpAndSettle();
  }

  testWidgets('el estudiante entrega un texto con una foto de la hoja', (tester) async {
    mine = [homework('a', 5, canSubmit: true)];
    await show(tester, HomeworkDetailScreen(id: 'a', picker: (_) async => _photo));
    final send = find.widgetWithText(ElevatedButton, 'ENTREGAR TAREA');
    expect(tester.widget<ElevatedButton>(send).onPressed, isNull);
    await tester.enterText(find.byType(TextField), ' Listo ');
    await tap(tester, find.text('ADJUNTAR FOTO DE LA HOJA O PDF'));
    expect(find.textContaining('rostro'), findsWidgets);
    await tap(tester, find.text('Elegir una foto'));
    mine = [homework('a', 5, canSubmit: true, sent: submission())];
    await tap(tester, send);
    final post = api.requests.firstWhere((r) => r.method == 'POST');
    expect(post.path, '/homework/a/submission');
    final form = post.data as FormData;
    expect(form.fields.single.value, 'Listo');
    expect(form.files, hasLength(1));
    expect(find.text('Entregada'), findsOneWidget);
    expect(find.text('CAMBIAR TU ENTREGA'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('un rechazo se muestra y no borra lo escrito; al salir pregunta', (tester) async {
    status = 409;
    mine = [homework('a', 5, canSubmit: true)];
    await show(tester, const HomeworkScreen());
    await tap(tester, find.text('Tarea a'));
    await tester.enterText(find.byType(TextField), 'Listo');
    await tester.pump();
    await tap(tester, find.text('ENTREGAR TAREA'));
    expect(find.textContaining('El plazo de entrega terminó'), findsOneWidget);
    expect(find.text('Listo'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('¿Salir sin entregar?'), findsOneWidget);
    await tap(tester, find.text('SALIR'));
    expect(find.text('POR ENTREGAR'), findsOneWidget);
  });

  testWidgets('el tutor ve cómo va cada tarea, pero no entrega', (tester) async {
    mine = [homework('a', 5), homework('b', -5, sent: submission(feedback: 'Buen trabajo')), homework('c', -50)];
    await show(tester, const HomeworkScreen(childId: 'h1', childName: 'Ana'));
    expect(api.requests.single.path, '/homework/student/h1');
    expect(find.text('Por entregar'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('No entregada'), 150);
    await tap(tester, find.text('Tarea b'));
    expect(find.text('Buen trabajo'), findsOneWidget);
    expect(find.byType(TextField), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('el docente crea una tarea en línea, revisa y comenta', (tester) async {
    await show(tester, const CourseAgendaScreen(assignmentId: 'm1', courseLabel: '3ro B · Física'));
    expect(find.text('Se entrega por la app'), findsNothing);
    await tap(tester, find.text('Tarea'));
    await tap(tester, find.text('Se entrega por la app'));
    await tester.enterText(find.byType(TextField).first, 'Óptica');
    await tap(tester, find.text('ELEGIR FECHA'));
    await tap(tester, find.text('OK'));
    await tap(tester, find.text('ANOTAR Y AVISAR AL CURSO'));
    expect(api.requests.firstWhere((r) => r.method == 'POST').data,
        allOf(containsPair('submitTime', '20:00'), containsPair('acceptsLate', false), containsPair('kind', 'TASK')));

    await tap(tester, find.text('Ensayo'));
    expect(find.text('Con retraso'), findsOneWidget);
    expect(find.text('FALTAN (1)'), findsOneWidget);
    await tap(tester, find.text('COMENTAR'));
    await tester.enterText(find.byType(TextField), 'Bien');
    await tester.pump();
    await tap(tester, find.text('ENVIAR'));
    final post = api.requests.lastWhere((r) => r.method == 'POST');
    expect((post.path, post.data.toString()), ('/homework/submissions/s1/feedback', '{feedback: Bien}'));
    await tap(tester, find.text('ELIMINAR ARCHIVO'));
    await tap(tester, find.text('ELIMINAR'));
    expect(api.requests.any((r) => r.method == 'DELETE' && r.path == '/homework/submissions/s1/document'), isTrue);
    expect(tester.takeException(), isNull);
  });
}
