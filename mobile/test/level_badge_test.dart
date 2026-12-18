import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'package:uecg_app/core/theme/education_level.dart';
import 'package:uecg_app/core/widgets/level_badge.dart';

void main() {
  group('EducationLevel.tryParse', () {
    test('reconoce el código y el nivel dentro del curso', () {
      expect(EducationLevel.tryParse('PRIMARIA'), EducationLevel.primaria);
      expect(EducationLevel.tryParse('Quinto "A" - Secundaria'), EducationLevel.secundaria);
      expect(EducationLevel.tryParse('inicial'), EducationLevel.inicial);
      expect(EducationLevel.tryParse('Segundo "A" Sec.'), EducationLevel.secundaria);
      expect(EducationLevel.tryParse('Sin curso'), isNull);
      expect(EducationLevel.tryParse(null), isNull);
    });

    test('usa los mismos colores que la web y cambia en modo oscuro', () {
      AppTheme.usePalette(AppPalette.light);
      expect(EducationLevel.primaria.strong, const Color(0xFF0284C7));
      AppTheme.usePalette(AppPalette.dark);
      expect(EducationLevel.primaria.strong, const Color(0xFF0EA5E9));
      expect(EducationLevel.primaria.ink, const Color(0xFF7DD3FC));
      AppTheme.usePalette(AppPalette.light);
    });
  });

  testWidgets('LevelBadge muestra el nombre del nivel con su color', (tester) async {
    AppTheme.usePalette(AppPalette.light);
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: LevelBadge(level: 'SECUNDARIA'))));
    expect(find.text('SECUNDARIA'), findsOneWidget);
    final text = tester.widget<Text>(find.text('SECUNDARIA'));
    expect(text.style?.color, EducationLevel.secundaria.inkLight);
  });

  testWidgets('LevelBadge sin nivel reconocido queda neutro', (tester) async {
    AppTheme.usePalette(AppPalette.light);
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: LevelBadge(level: 'OTRO'))));
    final text = tester.widget<Text>(find.text('OTRO'));
    expect(text.style?.color, AppTheme.slateGray);
  });
}
