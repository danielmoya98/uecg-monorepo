import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/auth/presentation/providers/current_user_provider.dart';
import 'package:uecg_app/features/dashboard/data/repositories/guardian_repository.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/guardian_providers.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/weekly_digest_card.dart';

import '../../support/fake_adapter.dart';

void main() {
  Future<FakeAdapter> show(WidgetTester tester, {bool school = true, bool failSave = false}) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    var enabled = true;
    final adapter = FakeAdapter((o) {
      if (o.method == 'PATCH') {
        if (failSave) return (status: 500, body: {'message': 'Error'});
        enabled = (o.data as Map)['enabled'] as bool;
      }
      return (
        status: 200,
        body: {
          'success': true,
          'data': {'enabled': enabled, 'schoolEnabled': school, 'weekday': 0, 'time': '19:00'},
        },
      );
    });
    await tester.pumpWidget(ProviderScope(
      retry: (_, __) => null,
      overrides: [
        currentUserIdProvider.overrideWithValue('u1'),
        guardianRepositoryProvider.overrideWithValue(GuardianRepository(dio: dioWith(adapter))),
      ],
      child: const MaterialApp(home: Scaffold(body: SingleChildScrollView(child: WeeklyDigestCard()))),
    ));
    await tester.pumpAndSettle();
    return adapter;
  }

  testWidgets('el tutor lo apaga y ve cuándo llega', (tester) async {
    final adapter = await show(tester);
    expect(find.textContaining('los domingos a las 19:00'), findsOneWidget);
    await tester.tap(find.byType(Switch));
    await tester.pumpAndSettle();
    expect(adapter.requests.firstWhere((r) => r.method == 'PATCH').data, {'enabled': false});
    expect(tester.widget<Switch>(find.byType(Switch)).value, isFalse);
  });

  testWidgets('si no se guarda, avisa y queda como estaba', (tester) async {
    await show(tester, failSave: true);
    await tester.tap(find.byType(Switch));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.byType(SnackBar), findsOneWidget);
    expect(tester.widget<Switch>(find.byType(Switch)).value, isTrue);
    await tester.pumpAndSettle();
  });

  testWidgets('no aparece si el colegio lo apagó', (tester) async {
    await show(tester, school: false);
    expect(find.byType(Switch), findsNothing);
  });
}
