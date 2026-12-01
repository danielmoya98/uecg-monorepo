import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_year_summary_model.dart';

void main() {
  test('vacaciones: lee el inicio de la gestión, la carga nueva y el resultado anterior', () {
    final s = TeacherDashboardStats.fromJson({
      'mode': 'VACATION',
      'upcomingYear': {'year': 2027, 'startDate': '2027-02-01T00:00:00.000Z'},
      'nextYearLoad': [
        {'subject': 'Física', 'group': 'TERCERO "A"', 'grade': 'TERCERO', 'section': 'A', 'level': 'SECUNDARIA'},
      ],
      'yearSummary': {
        'year': {'id': 'y26', 'year': 2026, 'status': 'CLOSED'},
        'studentsCount': 20,
        'outcomes': {'promoted': 18, 'retained': 2, 'graduated': 0, 'pending': 0},
        'attendance': {'total': 100, 'present': 88, 'late': 2, 'absent': 10, 'excused': 0, 'rate': 90},
        'courses': [
          {'subject': 'Matemáticas', 'grade': 'SEGUNDO', 'section': 'A', 'students': 20, 'average': 67, 'approved': 17, 'failed': 3},
        ],
      },
    });

    expect(s.isVacation, isTrue);
    expect(s.upcomingYear, 2027);
    expect(s.upcomingStart!.day, 1);
    expect(s.upcomingStart!.month, 2);
    expect(s.nextYearLoad.single.subject, 'Física');
    expect(s.yearSummary!.year, 2026);
    expect(s.yearSummary!.attendanceRate, 90);
    expect(s.yearSummary!.courses.single.failed, 3);
  });

  test('con clases o con un API antiguo no entra en vacaciones', () {
    expect(TeacherDashboardStats.fromJson({'mode': 'IN_SESSION'}).isVacation, isFalse);
    final old = TeacherDashboardStats.fromJson({'studentsCount': 40});
    expect(old.isVacation, isFalse);
    expect(old.yearSummary, isNull);
  });
}
