import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';

Map<String, dynamic> assignment({Map<String, dynamic>? substitution}) => {
      'id': 'a1',
      'classroom': {'id': 'aula-2A', 'grade': '2', 'section': 'A', 'level': 'PRIMARIA', 'shift': 'MORNING'},
      'subject': {'name': 'Matemática'},
      if (substitution != null) 'substitution': substitution,
    };

void main() {
  test('sin suplencia, el titular edita', () {
    final c = TeacherCourseModel.fromJson(assignment());
    expect(c.substitution, isNull);
    expect(c.gradesReadOnly, isFalse);
  });

  test('el suplente edita y ve a quién cubre', () {
    final c = TeacherCourseModel.fromJson(assignment(substitution: {
      'role': 'SUBSTITUTE',
      'teacherName': 'Nancy Pérez',
      'endDate': '2028-03-20T00:00:00.000Z',
    }));
    expect(c.gradesReadOnly, isFalse);
    expect(c.substitution!.note, 'Suplencia: cubres a Nancy Pérez hasta el 20/3');
  });

  test('el titular cubierto queda en solo lectura', () {
    final c = TeacherCourseModel.fromJson(assignment(substitution: {
      'role': 'COVERED',
      'teacherName': 'Ana Suplente',
      'endDate': '2028-03-20T00:00:00.000Z',
    }));
    expect(c.gradesReadOnly, isTrue);
    expect(c.substitution!.note, 'Te suple Ana Suplente hasta el 20/3');
  });
}
