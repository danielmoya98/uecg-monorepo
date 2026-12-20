import 'dart:io';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/documents/document_attachment.dart';
import 'package:uecg_app/core/documents/document_viewer.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/repositories/guardian_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/justification_request_sheet.dart';

import '../support/fake_adapter.dart';

final _photo = File('test/support/certificado_prueba.png').readAsBytesSync();
final _pdf = Uint8List.fromList('%PDF-1.7'.codeUnits);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  late FakeAdapter api;
  setUp(() => api = FakeAdapter((_) => (status: 201, body: {'success': true, 'data': {}})));

  Future<void> pumpSheet(
    WidgetTester tester, {
    DocumentPicker? picker,
    Size size = const Size(390, 844),
    double text = 1,
  }) async {
    tester.view
      ..physicalSize = size
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(ProviderScope(
      overrides: [guardianRepositoryProvider.overrideWithValue(GuardianRepository(dio: dioWith(api)))],
      child: MaterialApp(
        theme: AppTheme.swissTheme,
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(text)),
          child: child!,
        ),
        home: Scaffold(
          body: Align(
            alignment: Alignment.bottomCenter,
            child: JustificationRequestSheet(childId: 's1', picker: picker ?? (_) async => null),
          ),
        ),
      ),
    ));
    await tester.pumpAndSettle();
  }

  Future<void> attach(WidgetTester tester, String option) async {
    final button = find.text('ADJUNTAR CERTIFICADO (OPCIONAL)');
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(find.textContaining('Solo el documento.'), findsOneWidget);
    await tester.tap(find.text(option));
    await tester.pumpAndSettle();
  }

  Future<RequestOptions> submit(WidgetTester tester) async {
    await tester.enterText(find.byType(TextFormField), 'Control médico');
    await tester.ensureVisible(find.text('ENVIAR SOLICITUD'));
    await tester.tap(find.text('ENVIAR SOLICITUD'));
    await tester.pumpAndSettle();
    return api.requests.singleWhere((r) => r.method == 'POST');
  }

  testWidgets('envía la foto del certificado junto con la solicitud', (tester) async {
    DocumentSource? source;
    await pumpSheet(tester, picker: (s) async {
      source = s;
      return _photo;
    });
    await attach(tester, 'Tomar foto del documento');
    expect(source, DocumentSource.camera);
    expect(find.text('Foto adjunta'), findsOneWidget);

    final form = (await submit(tester)).data as FormData;
    expect(Map.fromEntries(form.fields)['reason'], 'Control médico');
    expect(form.files.single.key, 'file');
    expect(form.files.single.value.length, _photo.length);
  });

  testWidgets('sin certificado la solicitud se envía igual', (tester) async {
    await pumpSheet(tester, picker: (_) async => _pdf);
    await attach(tester, 'Elegir un PDF');
    expect(find.text('PDF adjunto'), findsOneWidget);
    await tester.tap(find.byTooltip('Quitar el archivo'));
    await tester.pumpAndSettle();
    expect((await submit(tester)).data, isA<Map>());
  });

  testWidgets('explica por qué no se pudo adjuntar', (tester) async {
    await pumpSheet(tester, picker: (s) async {
      if (s == DocumentSource.camera) throw Exception('camera_access_denied');
      return Uint8List(maxDocumentBytes + 1);
    });
    await attach(tester, 'Tomar foto del documento');
    expect(find.textContaining('Revisa el permiso'), findsOneWidget);
    await attach(tester, 'Elegir una foto');
    expect(find.text('El archivo no puede pesar más de 5 MB.'), findsOneWidget);
  });

  for (final (size, text) in const [(Size(320, 568), 1.3), (Size(360, 640), 2.0), (Size(780, 360), 1.0)]) {
    testWidgets('cabe en ${size.width.round()}x${size.height.round()} con texto $text', (tester) async {
      await pumpSheet(tester, picker: (_) async => _photo, size: size, text: text);
      await attach(tester, 'Elegir una foto');
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('el visor muestra el documento y deja reintentar si falla', (tester) async {
    var calls = 0;
    await tester.pumpWidget(MaterialApp(
      home: DocumentViewer(
        title: 'Certificado',
        load: () async => calls++ == 0 ? throw Exception('El archivo ya no está disponible.') : _photo,
      ),
    ));
    await tester.pumpAndSettle();
    expect(find.text('El archivo ya no está disponible.'), findsOneWidget);
    await tester.tap(find.text('REINTENTAR'));
    await tester.pumpAndSettle();
    // Sin decodificar todavía mide cero: cuenta aunque esté fuera de la vista.
    expect(find.byType(Image, skipOffstage: false), findsOneWidget);
  });

  test('el documento del hijo se pide como bytes', () async {
    await GuardianRepository(dio: dioWith(api)).getJustificationDocument('s1', 'j1');
    expect(api.requests.single.path, '/guardians/students/s1/justifications/j1/document');
    expect(api.requests.single.responseType, ResponseType.bytes);
  });
}
