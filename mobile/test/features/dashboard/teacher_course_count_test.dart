import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/data/models/teacher_course_model.dart';

Map<String, dynamic> assignment(String id, String classroomId, String subject, int enrolled) => {
      'id': id,
      'classroom': {
        'id': classroomId,
        'grade': '2',
        'section': 'A',
        'level': 'PRIMARIA',
        'shift': 'MORNING',
        '_count': {'enrollments': enrolled},
      },
      'subject': {'name': subject},
    };

void main() {
  test('varias materias en el mismo curso cuentan a los estudiantes una sola vez', () {
    final courses = List.generate(7, (i) => TeacherCourseModel.fromJson(assignment('a$i', 'aula-2A', 'Materia $i', 32)));
    expect(courses.length, 7);
    expect(distinctStudentCount(courses), 32);
  });

  test('cursos distintos se suman', () {
    final courses = [
      TeacherCourseModel.fromJson(assignment('a1', 'aula-2A', 'Matemática', 32)),
      TeacherCourseModel.fromJson(assignment('a2', 'aula-2A', 'Lenguaje', 32)),
      TeacherCourseModel.fromJson(assignment('a3', 'aula-3B', 'Matemática', 28)),
    ];
    expect(distinctStudentCount(courses), 60);
  });
}
