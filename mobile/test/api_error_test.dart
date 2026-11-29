import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:uecg_app/core/network/api_error.dart';

DioException _error(int status, Object? body) {
  final options = RequestOptions(path: '/x');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(requestOptions: options, statusCode: status, data: body),
  );
}

void main() {
  group('apiErrorMessage', () {
    test('usa el detalle de validación en lugar del mensaje genérico', () {
      final e = _error(400, {
        'success': false,
        'error': {
          'code': 'VALIDATION_ERROR',
          'message': 'Error de validación en la petición',
          'details': [
            {'field': 'grades.0.scoreAuto', 'errors': ['La autoevaluación no puede exceder 5 puntos']},
          ],
        },
      });
      expect(apiErrorMessage(e), 'La autoevaluación no puede exceder 5 puntos');
    });

    test('usa error.message cuando no hay detalles', () {
      final e = _error(400, {
        'success': false,
        'error': {'code': 'BAD_REQUEST', 'message': 'El pase temporal ya ha sido utilizado o ha caducado.'},
      });
      expect(apiErrorMessage(e), 'El pase temporal ya ha sido utilizado o ha caducado.');
    });

    test('límite de intentos (429) con mensaje amable', () {
      final e = _error(429, {'success': false, 'error': {'message': 'ThrottlerException: Too Many Requests'}});
      expect(apiErrorMessage(e), contains('Demasiados intentos'));
    });

    test('sin conexión', () {
      final e = DioException(requestOptions: RequestOptions(path: '/x'), type: DioExceptionType.connectionError);
      expect(apiErrorMessage(e), contains('Sin conexión'));
    });

    test('respuesta sin cuerpo usa el texto de respaldo', () {
      expect(apiErrorMessage(_error(500, 'html'), 'No se pudo'), 'No se pudo');
    });
  });
}
