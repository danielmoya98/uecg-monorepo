import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/features/auth/presentation/providers/current_user_provider.dart';
import 'package:uecg_app/features/dashboard/data/models/attendance_block_model.dart';
import 'package:uecg_app/features/dashboard/data/models/schedule_slot_model.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_substitution_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/teacher_requests_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/screens/my_substitutions_screen.dart';

Map<String, dynamic> _sub({
  String id = 's1',
  String status = 'ACTIVE',
  required String start,
  required String end,
  String original = 'u-tit',
  String substitute = 'u-sup',
}) =>
    {
      'id': id,
      'status': status,
      'startDate': '${start}T00:00:00.000Z',
      'endDate': '${end}T00:00:00.000Z',
      'reason': 'Licencia médica',
      'originalTeacherId': original,
      'substituteTeacherId': substitute,
      'teacherAssignment': {
        'subject': {'name': 'Física'},
        'classroom': {'grade': 'TERCERO', 'section': 'A', 'level': 'SECUNDARIA'},
      },
      'originalTeacher': {'id': original, 'fullName': 'Ana Titular'},
      'substituteTeacher': {'id': substitute, 'fullName': 'Luis Suplente'},
    };

String _ymd(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

void main() {
  group('Horario con suplencias', () {
    test('el suplente ve a quién cubre', () {
      final slot = ScheduleSlotModel.fromJson({
        'id': 'x',
        'dayOfWeek': 3,
        'isSubstitution': true,
        'substitution': {'originalTeacherName': 'Ana Titular'},
      });
      expect(slot.substitutionNote, 'Suplencia: cubres a Ana Titular');
    });

    test('titular, alumnos y tutores ven quién dicta la clase', () {
      final slot = ScheduleSlotModel.fromJson({
        'id': 'x',
        'dayOfWeek': 3,
        'coveredBy': {'substituteName': 'Luis Suplente'},
      });
      expect(slot.substitutionNote, 'Suplencia: la dicta Luis Suplente');
      expect(ScheduleSlotModel.fromJson({'id': 'y', 'dayOfWeek': 1}).substitutionNote, isNull);
    });

    test('la etiqueta sobrevive al caché local (toJson → fromJson)', () {
      final slot = ScheduleSlotModel.fromJson({
        'id': 'x',
        'dayOfWeek': 3,
        'coveredBy': {'substituteName': 'Luis'}
      });
      expect(ScheduleSlotModel.fromJson(slot.toJson()).coveredBy, 'Luis');
    });

    test('el bloque de asistencia del titular cubierto lo indica', () {
      final block = AttendanceDailyBlockModel.fromJson({'id': 'b', 'coveredBy': 'Luis Suplente'});
      expect(block.coveredBy, 'Luis Suplente');
      expect(AttendanceDailyBlockModel.fromJson({'id': 'c'}).coveredBy, isNull);
    });
  });

  group('Modelo de suplencia', () {
    test('curso, fechas y quién cubre a quién', () {
      final s = TeacherSubstitutionModel.fromJson(_sub(start: '2026-06-01', end: '2026-06-03'));
      expect(s.course, '3° "A" Sec.');
      expect(s.rangeLabel, '01/06 – 03/06');
      expect(s.coveredBy('u-sup'), isTrue);
      expect(s.coveredBy('u-tit'), isFalse);
      expect(s.isCurrent(DateTime(2026, 6, 3, 18)), isTrue);
      expect(s.isCurrent(DateTime(2026, 6, 4)), isFalse);
      expect(s.isUpcoming(DateTime(2026, 5, 31)), isTrue);
    });
  });

  testWidgets('Mis suplencias separa vigentes del historial y habla en primera persona', (tester) async {
    GoogleFonts.config.allowRuntimeFetching = false;
    tester.view.physicalSize = const Size(393, 873) * 2.75;
    tester.view.devicePixelRatio = 2.75;
    addTearDown(tester.view.reset);
    final today = DateTime.now();
    final items = [
      TeacherSubstitutionModel.fromJson(
          _sub(id: 'a', start: _ymd(today), end: _ymd(today.add(const Duration(days: 2))))),
      TeacherSubstitutionModel.fromJson(
        _sub(
            id: 'b',
            status: 'COMPLETED',
            start: '2026-03-02',
            end: '2026-03-04',
            original: 'u-sup',
            substitute: 'u-otro'),
      ),
    ];

    await tester.pumpWidget(ProviderScope(
      overrides: [
        currentUserIdProvider.overrideWithValue('u-sup'),
        mySubstitutionsProvider.overrideWith((ref) async => items),
      ],
      child: MaterialApp(theme: AppTheme.themeFor(AppPalette.light), home: const MySubstitutionsScreen()),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.text('VIGENTES Y PRÓXIMAS'), findsOneWidget);
    expect(find.text('HISTORIAL'), findsOneWidget);
    expect(find.text('EN CURSO'), findsOneWidget);
    expect(find.text('Cubres a Ana Titular'), findsOneWidget);
    expect(find.text('TERMINADA'), findsOneWidget);
    expect(find.text('Te cubre Luis Suplente'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
