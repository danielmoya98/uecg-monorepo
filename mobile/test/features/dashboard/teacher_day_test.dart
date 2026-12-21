import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/dashboard/data/models/attendance_block_model.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_day_model.dart';
import 'package:uecg_app/features/dashboard/data/repositories/teacher_dashboard_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_courses_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/teacher_day_section.dart';

import '../../support/fake_adapter.dart';

const _room = {'grade': 'TERCERO', 'section': 'A', 'level': 'SECUNDARIA'};

Map<String, dynamic> _class(String subject, String start, String end, Map<String, dynamic> more) => {
      'id': subject,
      'classroomId': 'c1',
      'classroom': _room,
      'subjectName': subject,
      'teacherName': 'Titular Ejemplo',
      'startTime': start,
      'endTime': end,
      'classPeriodIds': ['p1', 'p2'],
      'room': 'Aula 3',
      ...more,
    };

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  // Desde las 00:00 hasta las 23:59: en curso a cualquier hora en que corra la prueba.
  final body = {
    'noClassesToday': null,
    'classes': [
      _class('Física', '00:00', '00:00', {'attendance': 'TAKEN'}),
      _class('Comunicación y Lenguajes: Lengua Castellana y Originaria', '00:00', '23:59',
          {'attendance': 'PENDING', 'isSubstitution': true}),
      _class('Biología', '00:00', '23:59', {'attendance': 'COVERED', 'coveredBy': 'Suplente Ejemplo'}),
    ],
    'missedAttendance': [
      for (var i = 1; i <= 7; i++)
        {'date': '2027-05-1$i', 'startTime': '11:00', 'endTime': '12:20', 'subject': 'Arte $i', 'classroom': _room},
    ],
    'pendingGrades': [
      {'assignmentId': 'a1', 'subject': 'Química', 'classroom': _room, 'missing': 5, 'total': 30, 'drafts': 2, 'overdue': true},
    ],
    'atRisk': {'total': 4, 'urgent': 1},
  };

  Future<void> show(WidgetTester tester, TeacherDay day, {double scale = 1, AppPalette palette = AppPalette.light}) async {
    await tester.pumpWidget(ProviderScope(
      key: UniqueKey(),
      overrides: [
        teacherDayProvider.overrideWith((ref) async => day),
        teacherDashboardRepositoryProvider.overrideWithValue(
          TeacherDashboardRepository(dio: dioWith(FakeAdapter((_) => (status: 200, body: {'data': <dynamic>[]})))),
        ),
      ],
      child: MaterialApp(
        theme: AppTheme.themeFor(palette),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(scale)),
          child: child!,
        ),
        home: const Scaffold(body: SingleChildScrollView(padding: EdgeInsets.all(24), child: TeacherDaySection())),
      ),
    ));
    await tester.pumpAndSettle();
  }

  for (final (size, scale, palette) in [
    (const Size(320, 640), 1.3, AppPalette.light),
    (const Size(393, 873), 1.0, AppPalette.dark),
  ]) {
    testWidgets('mi día cabe en ${size.width.toInt()} dp con clases y pendientes', (tester) async {
      tester.view.physicalSize = size * 2;
      tester.view.devicePixelRatio = 2;
      addTearDown(tester.view.reset);
      AppTheme.usePalette(palette);
      addTearDown(() => AppTheme.usePalette(AppPalette.light));

      await show(tester, TeacherDay.fromJson(body), scale: scale, palette: palette);
      expect(find.text('CLASE EN CURSO'), findsOneWidget);
      // Solo la propia sin lista: ni la ya tomada ni la que dicta el suplente.
      expect(find.text('PASAR LISTA'), findsOneWidget);
      expect(find.byTooltip('Lista tomada'), findsOneWidget);
      expect(find.text('Suplencia: cubres a Titular Ejemplo'), findsOneWidget);
      expect(find.text('Hoy la dicta Suplente Ejemplo'), findsOneWidget);
      expect(find.text('Faltan 5 de 30 · 2 en borrador · plazo vencido'), findsOneWidget);
      expect(find.text('1 con urgencia'), findsOneWidget);
      expect(find.text('y 2 más'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('en feriado dice el motivo y la próxima clase', (tester) async {
    await show(
      tester,
      TeacherDay.fromJson({
        'noClassesToday': 'Feriado local',
        'next': {..._class('Física', '08:00', '09:20', const {}), 'date': '2027-05-17'},
      }),
    );
    expect(find.text('Hoy no hay clases: Feriado local.'), findsOneWidget);
    expect(find.text('lun 17/5 · 08:00 - 09:20'), findsOneWidget);
    expect(find.text('Estás al día.'), findsOneWidget);
  });

  testWidgets('sin conexión deja pasar lista y no afirma que esté al día', (tester) async {
    final block = AttendanceDailyBlockModel.fromJson(_class('Física', '00:00', '23:59', const {}));
    await show(tester, TeacherDay.fromSavedSchedule([block]));
    expect(find.text('PASAR LISTA'), findsOneWidget);
    expect(find.text('PENDIENTES'), findsNothing);
  });
}
