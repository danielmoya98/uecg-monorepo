import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:printing/printing.dart';
import 'package:uecg_app/core/network/api_error.dart';
import 'package:uecg_app/core/theme/app_theme.dart';
import 'document_attachment.dart';

/// Descarga un documento privado. Solo queda en memoria: no se guarda en el celular.
Future<Uint8List> fetchDocument(Dio dio, String path) async {
  try {
    final response = await dio.get<List<int>>(path, options: Options(responseType: ResponseType.bytes));
    return Uint8List.fromList(response.data ?? const []);
  } on DioException catch (e) {
    // Con respuesta en bytes, el mensaje de la API no llega como texto.
    throw Exception(e.response?.statusCode == 404
        ? tr('El archivo ya no está disponible.')
        : apiErrorMessage(e, tr('No se pudo abrir el documento.')));
  }
}

Future<void> showDocument(BuildContext context, {required String title, required Future<Uint8List> Function() load}) {
  return Navigator.of(context, rootNavigator: true).push(
    MaterialPageRoute<void>(fullscreenDialog: true, builder: (_) => DocumentViewer(title: title, load: load)),
  );
}

/// Documento a pantalla completa, con zoom.
class DocumentViewer extends StatefulWidget {
  const DocumentViewer({super.key, required this.title, required this.load});

  final String title;
  final Future<Uint8List> Function() load;

  @override
  State<DocumentViewer> createState() => _DocumentViewerState();
}

class _DocumentViewerState extends State<DocumentViewer> {
  late Future<List<Uint8List>> _pages = _load();

  /// Una foto es una página; un PDF se dibuja página por página.
  Future<List<Uint8List>> _load() async {
    final bytes = await widget.load();
    if (!isPdf(bytes)) return [bytes];
    return [
      // Un certificado tiene una o dos hojas; el límite cuida la memoria.
      await for (final page in Printing.raster(bytes, dpi: 130).take(10)) await page.toPng(),
    ];
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.pureWhite,
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: FutureBuilder<List<Uint8List>>(
          future: _pages,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            final pages = snapshot.data ?? const <Uint8List>[];
            if (pages.isEmpty) {
              return _Failure(
                message: apiErrorMessage(snapshot.error ?? '', tr('No se pudo abrir el documento.')),
                onRetry: () => setState(() {
                  _pages = _load();
                }),
              );
            }
            return InteractiveViewer(
              maxScale: 5,
              child: ListView.separated(
                padding: const EdgeInsets.all(12),
                itemCount: pages.length,
                separatorBuilder: (_, __) => const SizedBox(height: 12),
                itemBuilder: (_, i) => Image.memory(
                  pages[i],
                  fit: BoxFit.contain,
                  semanticLabel: pages.length == 1 ? widget.title : tr('Página {numero} de {total}', {'numero': i + 1, 'total': pages.length}),
                  errorBuilder: (_, __, ___) => Text(tr('No se pudo mostrar esta página.')),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _Failure extends StatelessWidget {
  const _Failure({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(message, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 16),
            OutlinedButton(onPressed: onRetry, child: Text(tr('REINTENTAR'))),
          ],
        ),
      ),
    );
  }
}

/// Botón de una tarjeta para abrir su documento adjunto.
class DocumentButton extends StatelessWidget {
  const DocumentButton({super.key, required this.label, required this.title, required this.load});

  final String label;
  final String title;
  final Future<Uint8List> Function() load;

  @override
  Widget build(BuildContext context) => TextButton.icon(
        style: TextButton.styleFrom(padding: EdgeInsets.zero),
        onPressed: () => showDocument(context, title: title, load: load),
        icon: const Icon(Icons.description_outlined, size: 18),
        label: Text(label),
      );
}
