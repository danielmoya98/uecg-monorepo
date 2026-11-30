import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/features/dashboard/data/models/student_card_model.dart';
import 'package:uecg_app/features/dashboard/presentation/providers/student_card_provider.dart';
import 'package:uecg_app/features/dashboard/presentation/widgets/student_card_sheet.dart';

Map<String, dynamic> _json({required String status, bool isActive = false, String? token}) => {
      'status': status,
      'isActive': isActive,
      'token': token,
      'student': {'fullName': 'Ana Rojas', 'rudeCode': '123'},
      'classroom': {'grade': 'PRIMERO', 'section': 'A', 'level': 'SECUNDARIA', 'shift': 'MANANA'},
      'academicYear': {'name': 'Gestión 2026'},
    };

void main() {
  group('StudentCardModel', () {
    test('activo con token muestra el QR', () {
      final card = StudentCardModel.fromJson(_json(status: 'ACTIVE', isActive: true, token: 's:1:abc'));
      expect(card.hasQr, isTrue);
      expect(card.statusMessage, contains('Presenta este código'));
    });

    test('anulado: sin QR y explica que fue anulado', () {
      final card = StudentCardModel.fromJson(_json(status: 'REVOKED'));
      expect(card.hasQr, isFalse);
      expect(card.isRevoked, isTrue);
      expect(card.statusMessage, contains('anulado'));
    });

    test('sin inscripción vigente: no muestra QR aunque llegue un token', () {
      final card = StudentCardModel.fromJson(_json(status: 'NOT_ENROLLED', isActive: true, token: 's:1:abc'));
      expect(card.hasQr, isFalse);
      expect(card.statusMessage, contains('inscripción vigente'));
    });

    test('respuesta antigua sin status: se deduce de isActive', () {
      final json = _json(status: 'X')..remove('status');
      expect(StudentCardModel.fromJson(json).status, 'NOT_ISSUED');
    });
  });

  testWidgets('la hoja del carnet avisa cuando el carnet fue anulado', (tester) async {
    // Pantalla alta: la lista es perezosa y el aviso va debajo del carnet.
    await tester.binding.setSurfaceSize(const Size(500, 1600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          studentCardProvider.overrideWith((ref) async => StudentCardModel.fromJson(_json(status: 'REVOKED'))),
        ],
        child: const MaterialApp(home: Scaffold(body: StudentCardSheet())),
      ),
    );
    await tester.pumpAndSettle();
    final status = tester.widget<Text>(find.byKey(const Key('student-card-status')));
    expect(status.data, contains('anulado'));
    expect(find.byIcon(Icons.block_rounded), findsOneWidget);
  });
}
