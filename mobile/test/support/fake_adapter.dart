import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

/// Adaptador HTTP de prueba: registra las peticiones y responde con lo que
/// devuelva [handler]. Lanzar un [DioException] simula un fallo de red.
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.handler);

  final ({int status, Object? body}) Function(RequestOptions options) handler;
  final List<RequestOptions> requests = [];

  /// Simula que no hay conexión con el servidor.
  static Never offline(RequestOptions options) =>
      throw DioException(requestOptions: options, type: DioExceptionType.connectionError);

  @override
  Future<ResponseBody> fetch(RequestOptions options, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    requests.add(options);
    final r = handler(options);
    return ResponseBody.fromString(
      jsonEncode(r.body),
      r.status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

Dio dioWith(FakeAdapter adapter) => Dio(BaseOptions(baseUrl: 'http://test/api/v1'))..httpClientAdapter = adapter;
