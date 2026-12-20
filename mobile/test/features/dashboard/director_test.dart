import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/network/api_client.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/auth/presentation/providers/auth_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/director_models.dart';
import 'package:uecg_app/features/dashboard/data/repositories/director_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/director_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/director_dashboard.dart';

import '../../support/fake_adapter.dart';

const _classroom = {'grade': 'TERCERO', 'section': 'A', 'level': 'SECUNDARIA'};
const _student = {'names': 'María Fernanda', 'lastNamePaterno': 'Ejemplo', 'lastNameMaterno': 'De Apellidos Largos'};

final _gradeChange = {
  'id': 'g1',
  'reason': 'Error al transcribir la nota del examen.',
  'createdAt': '2026-12-18T15:30:00.000Z',
  'proposedSer': null,
  'proposedSaber': 40,
  'proposedHacer': 30,
  'proposedAuto': null,
  'proposedRecovery': null,
  'requestedBy': {'id': 't1', 'fullName': 'Docente de Nombre Largo'},
  'projectedFinal': 82,
  'grade': {
    'scoreSer': 8,
    'scoreSaber': 20,
    'scoreHacer': 30,
    'scoreAuto': 4,
    'recoveryScore': null,
    'finalScore': 62,
    'enrollment': {'student': _student},
    'teacherAssignment': {
      'subject': {'name': 'Comunicación y Lenguajes: Lengua Castellana y Originaria'},
      'classroom': _classroom,
    },
    'trimester': {'name': 'TERCER_TRIMESTRE'},
  },
};

final _extension = {
  'id': 'x1',
  'reason': 'Estuve con baja médica.',
  'createdAt': '2026-12-18T15:30:00.000Z',
  'requestedUntil': '2020-01-01T03:59:00.000Z',
  'teacher': {'id': 't1', 'fullName': 'Docente de Nombre Largo'},
  'trimester': {'name': 'TERCER_TRIMESTRE'},
  'teacherAssignment': null,
};

final _justification = {
  'documentFileId': 'f1',
  'id': 'j1',
  'reason': 'Tuvo fiebre.',
  'createdAt': '2026-12-18T15:30:00.000Z',
  'startDate': '2026-12-16T00:00:00.000Z',
  'endDate': '2026-12-17T00:00:00.000Z',
  'enrollment': {'student': _student, 'classroom': _classroom},
};

Map<String, dynamic> _alert({required bool attended}) => {
      'enrollmentId': 'e1',
      'fullName': 'Muestra Luis',
      'classroom': _classroom,
      'level': 'URGENT',
      'attended': attended,
      'reasons': [
        {
          'text': '3 materias con nota menor a 51',
          'details': ['Física: 38'],
        },
      ],
      'followUps': attended
          ? [
              {'note': 'Se citó a la familia', 'author': 'Dirección', 'createdAt': '2026-12-20T15:00:00.000Z'},
            ]
          : [],
    };

class _FakeAuth extends Auth {
  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        user: {'fullName': 'ANA MUESTRA', 'role': 'DIRECTOR', 'email': 'direccion@ejemplo.bo'},
      );
}

void main() {
  late FakeAdapter adapter;
  late DirectorRepository repo;
  late Set<String> resolved;
  late bool attended;
  late int? failWith;

  setUp(() {
    GoogleFonts.config.allowRuntimeFetching = false;
    resolved = {};
    attended = false;
    failWith = null;
    ApiClient.dio.httpClientAdapter = FakeAdapter((_) => (status: 200, body: {'success': true, 'data': []}));
    adapter = FakeAdapter((o) {
      if (o.method != 'GET') {
        if (failWith != null) {
          return (
            status: failWith!,
            body: {
              'success': false,
              'error': {'message': 'Esta solicitud ya fue resuelta.'},
            },
          );
        }
        if (o.path.endsWith('/follow-ups')) attended = true;
        resolved.add(o.path);
        return (status: 200, body: {'success': true, 'data': {}});
      }
      bool pending(String id) => !resolved.any((p) => p.contains('/$id/'));
      final Object data = switch (o.path) {
        '/dashboard/global' => {
            'pending': {'enrollmentsInReview': 3, 'dataUpdates': 2, 'citations': 1},
            'today': {
              'departures': 4,
              'attendance': {'rate': 93, 'present': 300, 'late': 12, 'absent': 20, 'partial': 3, 'excused': 1},
            },
          },
        '/grades/change-requests/pending' => [if (pending('g1')) _gradeChange],
        '/grades/extension-requests' => [if (pending('x1')) _extension],
        '/attendance/justifications/pending' => [if (pending('j1')) _justification],
        '/early-alerts' => {
            'alerts': [_alert(attended: attended)],
          },
        _ => <String, dynamic>{},
      };
      return (status: 200, body: {'success': true, 'data': data});
    });
    repo = DirectorRepository(dio: dioWith(adapter));
  });

  RequestOptions sent(String path) => adapter.requests.singleWhere((r) => r.path == path);

  test('interpreta cada tipo de solicitud', () async {
    final grade = (await repo.pending(RequestKind.gradeChange)).single;
    expect(grade.title, 'Ejemplo De Apellidos Largos María Fernanda');
    expect(grade.subtitle, endsWith('3° "A" · SECUNDARIA · 3.er trimestre'));
    // Solo lo que cambia: HACER se propuso igual a la nota actual.
    expect(grade.changes.single, (label: 'SABER', from: 20, to: 40));
    expect((grade.finalFrom, grade.finalTo), (62, 82));

    final extension = (await repo.pending(RequestKind.extension)).single;
    expect(extension.title, 'Docente de Nombre Largo');
    expect(extension.subtitle, 'Todas sus materias · 3.er trimestre');
    expect(sent('/grades/extension-requests').queryParameters, {'status': 'PENDING'});

    // Días de calendario: la zona horaria no los corre.
    final justification = (await repo.pending(RequestKind.justification)).single;
    expect(justification.hasDocument, isTrue);
    expect((justification.start, justification.end), (DateTime(2026, 12, 16), DateTime(2026, 12, 17)));
  });

  test('sin asistencia tomada no inventa un porcentaje', () {
    expect(DirectorSummary.fromJson({'today': {'attendance': {'rate': null}}}).rate, isNull);
  });

  Future<void> open(WidgetTester tester, {Size size = const Size(393, 873), double scale = 1, AppPalette? palette}) async {
    tester.view.physicalSize = size * 2;
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    final p = palette ?? AppPalette.light;
    AppTheme.usePalette(p);
    addTearDown(() => AppTheme.usePalette(AppPalette.light));
    await tester.pumpWidget(ProviderScope(
      overrides: [
        directorRepositoryProvider.overrideWithValue(repo),
        authProvider.overrideWith(_FakeAuth.new),
      ],
      child: MaterialApp(
        theme: AppTheme.themeFor(p),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
          child: child!,
        ),
        home: const DirectorDashboard(),
      ),
    ));
    await tester.pumpAndSettle();
  }

  Future<void> tapVisible(WidgetTester tester, Finder f) async {
    await tester.ensureVisible(f);
    await tester.pumpAndSettle();
    await tester.tap(f);
    await tester.pumpAndSettle();
  }

  for (final (size, scale, palette) in [
    (const Size(320, 640), 1.3, AppPalette.light),
    (const Size(393, 873), 1.0, AppPalette.dark),
  ]) {
    testWidgets('resuelve solicitudes y alertas en ${size.width.toInt()} dp', (tester) async {
      await open(tester, size: size, scale: scale, palette: palette);

      // Cambio de nota: se aprueba solo tras confirmar.
      await tapVisible(tester, find.text('Cambios de nota'));
      await tapVisible(tester, find.text('APROBAR'));
      expect(adapter.requests.where((r) => r.method == 'PATCH'), isEmpty);
      await tapVisible(tester, find.byKey(const Key('resolve-confirm')));
      expect(sent('/grades/change-requests/g1/resolve').data, {'status': 'APPROVED'});
      expect(find.text('TODO AL DÍA'), findsOneWidget);
      // El aviso se va solo y deja libres los botones.
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();

      // Prórroga: la fecha pedida ya pasó, así que propone una futura.
      await tapVisible(tester, find.text('PRÓRROGAS (1)'));
      await tapVisible(tester, find.text('APROBAR'));
      await tapVisible(tester, find.byKey(const Key('resolve-confirm')));
      final until = (sent('/grades/extension-requests/x1/approve').data as Map)['expiresAt'] as String;
      expect(DateTime.parse(until).isAfter(DateTime.now()), isTrue);

      // Justificación: se rechaza sin motivo (la API no lo guarda).
      await tapVisible(tester, find.text('JUSTIFICACIONES (1)'));
      expect(find.text('VER CERTIFICADO'), findsOneWidget);
      expect(find.text('16 DIC 2026 al 17 DIC 2026'), findsOneWidget);
      await tapVisible(tester, find.text('RECHAZAR'));
      expect(find.text('Motivo del rechazo'), findsNothing);
      await tapVisible(tester, find.byKey(const Key('resolve-confirm')));
      expect(sent('/attendance/justifications/j1/review').data, {'approve': false});

      // Alerta: la nota la deja atendida.
      await tapVisible(tester, find.text('ALERTAS').last);
      await tapVisible(tester, find.text('Muestra Luis'));
      await tester.ensureVisible(find.byType(TextField));
      await tester.enterText(find.byType(TextField), ' Se citó a la familia ');
      await tapVisible(tester, find.text('GUARDAR NOTA'));
      expect(sent('/early-alerts/e1/follow-ups').data, {'note': 'Se citó a la familia'});
      expect(find.text('MOTIVOS · ATENDIDA'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('rechazar una nota pide el motivo y muestra si ya fue resuelta', (tester) async {
    await open(tester);
    await tapVisible(tester, find.text('Cambios de nota'));
    await tapVisible(tester, find.text('RECHAZAR'));
    await tapVisible(tester, find.byKey(const Key('resolve-confirm')));
    expect(find.textContaining('Escribe el motivo'), findsOneWidget);
    expect(adapter.requests.where((r) => r.method == 'PATCH'), isEmpty);

    failWith = 409;
    await tester.enterText(find.byType(TextField), 'Falta la evidencia');
    await tapVisible(tester, find.byKey(const Key('resolve-confirm')));
    expect(sent('/grades/change-requests/g1/resolve').data,
        {'status': 'REJECTED', 'rejectionReason': 'Falta la evidencia'});
    expect(find.text('Esta solicitud ya fue resuelta.'), findsOneWidget);
  });
}
