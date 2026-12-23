import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/director_models.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_grades_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/continuous_assessment_repository.dart';
import 'package:uecg_app/features/dashboard/data/repositories/director_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/continuous_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/discipline_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/grade_change_requests_screen.dart';
import 'package:uecg_app/features/dashboard/presentation/views/parent/parent_notices_view.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/grade_change_request_sheet.dart';

import '../../support/fake_adapter.dart';

final _photo = File('test/support/certificado_prueba.png').readAsBytesSync();

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  late FakeAdapter api;
  setUp(() => api = FakeAdapter((_) => (status: 200, body: {'success': true, 'data': {}})));

  Future<void> pump(WidgetTester tester, Widget child, {Size size = const Size(390, 844), double text = 1}) async {
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      overrides: [
        continuousRepositoryProvider.overrideWithValue(ContinuousAssessmentRepository(dio: dioWith(api))),
        disciplineMobileRepositoryProvider.overrideWithValue(DisciplineMobileRepository(dio: dioWith(api))),
      ],
      child: MaterialApp(
        theme: AppTheme.swissTheme,
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(text)),
          child: child!,
        ),
        home: child,
      ),
    ));
    await tester.pumpAndSettle();
  }

  final row = GradeSheetRow.fromJson(const {
    'enrollmentId': 'e1',
    'grade': {'id': 'g1'},
    'student': {'names': 'Ana', 'lastNamePaterno': 'Quispe'},
  });

  Future<RequestOptions> sendChange(WidgetTester tester, {required bool attach}) async {
    await pump(tester, Scaffold(body: GradeChangeRequestSheet(row: row, picker: (_) async => _photo)));
    if (attach) {
      await tester.tap(find.text('ADJUNTAR RESPALDO (OPCIONAL)'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Tomar foto del documento'));
      await tester.pumpAndSettle();
    }
    await tester.enterText(find.byKey(const Key('change-saber')), '38');
    await tester.enterText(find.byKey(const Key('change-reason')), 'Error al transcribir');
    await tester.ensureVisible(find.byKey(const Key('change-send')));
    await tester.tap(find.byKey(const Key('change-send')));
    await tester.pumpAndSettle();
    return api.requests.singleWhere((r) => r.method == 'POST');
  }

  testWidgets('el docente envía el respaldo con su solicitud', (tester) async {
    final form = (await sendChange(tester, attach: true)).data as FormData;
    expect(Map.fromEntries(form.fields), containsPair('proposedSaber', '38'));
    expect(form.files.single.key, 'file');
    expect(form.files.single.value.length, _photo.length);
  });

  testWidgets('sin respaldo la solicitud se envía igual que antes', (tester) async {
    expect((await sendChange(tester, attach: false)).data, containsPair('proposedSaber', 38));
  });

  testWidgets('la solicitud con respaldo cabe en un celular chico con letra grande', (tester) async {
    await pump(tester, Scaffold(body: GradeChangeRequestSheet(row: row, picker: (_) async => _photo)),
        size: const Size(320, 568), text: 1.3);
    expect(tester.takeException(), isNull);
  });

  testWidgets('el docente ve el respaldo que envió', (tester) async {
    api = FakeAdapter((o) => (
          status: 200,
          body: {
            'success': true,
            'data': [
              {'id': 'r1', 'status': 'PENDING', 'reason': 'Error', 'documentFileId': 'f1'},
              {'id': 'r2', 'status': 'PENDING', 'reason': 'Error', 'documentFileId': null},
            ],
          },
        ));
    await pump(tester, const GradeChangeRequestsScreen());
    expect(find.text('VER RESPALDO'), findsOneWidget);
    await tester.tap(find.text('VER RESPALDO'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.byType(DocumentViewer), findsOneWidget);
    expect(api.requests.last.path, '/grades/change-requests/r1/document');
  });

  testWidgets('el tutor abre el documento de la citación', (tester) async {
    ParentCitationModel citation(String? file) => ParentCitationModel.fromJson({
          'id': 'c1',
          'citationNumber': 'CIT-1',
          'title': 'Reunión',
          'status': 'CONFIRMED_BY_PARENT',
          'documentFileId': file,
        });
    await pump(tester, Scaffold(body: CitationCard(citation: citation(null))));
    expect(find.text('VER DOCUMENTO'), findsNothing);
    await pump(tester, Scaffold(body: CitationCard(citation: citation('f1'))));
    await tester.tap(find.text('VER DOCUMENTO'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(api.requests.last.path, '/discipline/citations/c1/document');
  });

  test('Dirección abre el respaldo de un cambio de nota, no un certificado', () async {
    final request = PendingRequest.fromJson(RequestKind.gradeChange, const {'id': 'r1', 'documentFileId': 'f1'});
    expect(request.hasDocument, isTrue);
    await DirectorRepository(dio: dioWith(api)).document(request);
    expect(api.requests.single.path, '/grades/change-requests/r1/document');
  });
}
