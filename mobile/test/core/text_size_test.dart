import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uecg_app/core/theme/text_size_provider.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
    TextSizeNotifier.initial = AppTextSize.normal;
  });
  tearDown(() => TextSizeNotifier.initial = AppTextSize.normal);

  test('se suma al tamaño del celular, con tope y sin achicarlo nunca', () {
    double scaled(double system, AppTextSize size) =>
        AppTextScaler(TextScaler.linear(system), size.factor).scale(10);
    expect(scaled(1, AppTextSize.extraLarge), closeTo(13, 0.01));
    expect(scaled(1.3, AppTextSize.large), closeTo(14.95, 0.01));
    expect(scaled(1.8, AppTextSize.extraLarge), 20);
    expect(scaled(2.5, AppTextSize.large), 25);
  });

  for (final system in [1.0, 2.0]) {
    testWidgets('elegir «Muy grande» agranda toda la app y se recuerda (celular a $system)', (tester) async {
      tester.view.physicalSize = const Size(320, 568);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      late TextScaler seen;
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: TextScaler.linear(system)),
              child: AppTextSizeScope(child: child!),
            ),
            home: Scaffold(
              body: Builder(builder: (context) {
                seen = MediaQuery.textScalerOf(context);
                return const Padding(padding: EdgeInsets.all(24), child: AppearanceSettings());
              }),
            ),
          ),
        ),
      );
      expect(seen.scale(10), 10 * system);

      await tester.tap(find.text('Muy grande'));
      await tester.pumpAndSettle();

      expect(seen.scale(10), closeTo(system == 1 ? 13 : 20, 0.01));
      TextSizeNotifier.initial = AppTextSize.normal;
      await TextSizeNotifier.load();
      expect(TextSizeNotifier.initial, AppTextSize.extraLarge);
    });
  }
}
