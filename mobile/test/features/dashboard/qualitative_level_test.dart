import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/presentation/utils/grade_insights.dart';

void main() {
  test('escala cualitativa ED/DA/DO/DP (art. 50)', () {
    expect(QualitativeLevel.of(null), isNull);
    expect(QualitativeLevel.of(0)!.code, 'ED');
    expect(QualitativeLevel.of(50)!.code, 'ED');
    expect(QualitativeLevel.of(51)!.code, 'DA');
    expect(QualitativeLevel.of(68)!.code, 'DA');
    expect(QualitativeLevel.of(69)!.code, 'DO');
    expect(QualitativeLevel.of(84)!.code, 'DO');
    expect(QualitativeLevel.of(85)!.code, 'DP');
    expect(QualitativeLevel.of(100)!.code, 'DP');
    expect(QualitativeLevel.of(50)!.promoted, isFalse);
    expect(QualitativeLevel.of(51)!.promoted, isTrue);
  });
}
