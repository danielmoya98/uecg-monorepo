class GradeFormatter {
  static String format(String? grade) {
    if (grade == null || grade.isEmpty) return '';
    switch (grade.toUpperCase()) {
      case 'PRIMERO':
        return '1°';
      case 'SEGUNDO':
        return '2°';
      case 'TERCERO':
        return '3°';
      case 'CUARTO':
        return '4°';
      case 'QUINTO':
        return '5°';
      case 'SEXTO':
        return '6°';
      default:
        return grade;
    }
  }

  static String toSpanishWord(String? grade) {
    if (grade == null || grade.isEmpty) return '';
    switch (grade.toUpperCase()) {
      case 'PRIMERO':
        return 'Primero';
      case 'SEGUNDO':
        return 'Segundo';
      case 'TERCERO':
        return 'Tercero';
      case 'CUARTO':
        return 'Cuarto';
      case 'QUINTO':
        return 'Quinto';
      case 'SEXTO':
        return 'Sexto';
      default:
        return grade;
    }
  }
}
