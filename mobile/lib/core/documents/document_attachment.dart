import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uecg_app/core/theme/app_theme.dart';

/// Igual que en la API.
const maxDocumentBytes = 5 * 1024 * 1024;

/// Ley de protección a menores: nunca fotos de personas, solo documentos.
String get noFacesNotice => tr('No subas fotos donde se vea el rostro de estudiantes o familiares.');

bool isPdf(Uint8List bytes) => bytes.length > 4 && String.fromCharCodes(bytes, 0, 5) == '%PDF-';

enum DocumentSource { camera, gallery, pdf }

/// Elige el archivo en el celular; `null` si la persona cancela. Se reemplaza en las pruebas.
typedef DocumentPicker = Future<Uint8List?> Function(DocumentSource source);

/// Las fotos se reducen en el celular: se envían rápido y gastan pocos datos.
Future<Uint8List?> pickDocument(DocumentSource source) async {
  if (source == DocumentSource.pdf) {
    final file = await FilePicker.pickFile(type: FileType.custom, allowedExtensions: const ['pdf']);
    if (file == null) return null;
    // Sin leerlo: un archivo enorme llenaría la memoria de un celular chico.
    if ((await file.length() ?? 0) > maxDocumentBytes) throw Exception(tr('El PDF no puede pesar más de 5 MB.'));
    return file.readAsBytes();
  }
  final photo = await ImagePicker().pickImage(
    source: source == DocumentSource.camera ? ImageSource.camera : ImageSource.gallery,
    maxWidth: 1600,
    maxHeight: 1600,
    imageQuality: 80,
    requestFullMetadata: false,
  );
  return photo?.readAsBytes();
}

/// Campo opcional para adjuntar un documento a un formulario.
class DocumentAttachmentField extends StatefulWidget {
  const DocumentAttachmentField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.enabled = true,
    this.picker = pickDocument,
  });

  final String label;
  final Uint8List? value;
  final ValueChanged<Uint8List?> onChanged;
  final bool enabled;
  final DocumentPicker picker;

  @override
  State<DocumentAttachmentField> createState() => _DocumentAttachmentFieldState();
}

class _DocumentAttachmentFieldState extends State<DocumentAttachmentField> {
  String? _error;

  Future<void> _pick() async {
    FocusScope.of(context).unfocus();
    final source = await showModalBottomSheet<DocumentSource>(
      context: context,
      backgroundColor: AppTheme.pureWhite,
      isScrollControlled: true,
      builder: (_) => const _SourceSheet(),
    );
    if (source == null) return;
    try {
      final bytes = await widget.picker(source);
      if (!mounted || bytes == null) return;
      if (bytes.length > maxDocumentBytes) throw Exception(tr('El archivo no puede pesar más de 5 MB.'));
      setState(() => _error = null);
      widget.onChanged(bytes);
    } catch (e) {
      if (!mounted) return;
      final text = e.toString();
      setState(() => _error = text.contains('5 MB')
          ? text.replaceFirst('Exception: ', '')
          : source == DocumentSource.camera
              ? tr('No se pudo usar la cámara. Revisa el permiso en los ajustes del celular.')
              : tr('No se pudo abrir el archivo. Intenta con otro.'));
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final small = textTheme.bodyLarge?.copyWith(fontSize: 12, color: AppTheme.slateGray);
    final value = widget.value;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (value == null)
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: widget.enabled ? _pick : null,
              icon: const Icon(Icons.attach_file_rounded, size: 18),
              label: Text(widget.label),
            ),
          )
        else
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: AppTheme.surfaceTint,
              borderRadius: BorderRadius.circular(AppTheme.radiusSm),
            ),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: SizedBox.square(
                    dimension: 52,
                    child: isPdf(value)
                        ? Icon(Icons.picture_as_pdf_rounded, color: AppTheme.danger, size: 30)
                        : Image.memory(value, fit: BoxFit.cover, cacheWidth: 160, gaplessPlayback: true),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    isPdf(value) ? tr('PDF adjunto') : tr('Foto adjunta'),
                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
                IconButton(
                  tooltip: tr('Quitar el archivo'),
                  onPressed: widget.enabled ? () => widget.onChanged(null) : null,
                  icon: const Icon(Icons.close_rounded),
                ),
              ],
            ),
          ),
        const SizedBox(height: 6),
        Text(_error ?? noFacesNotice, style: _error == null ? small : small?.copyWith(color: AppTheme.danger)),
      ],
    );
  }
}

class _SourceSheet extends StatelessWidget {
  const _SourceSheet();

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    Widget option(IconData icon, String text, DocumentSource source) => ListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 24),
          leading: Icon(icon, color: AppTheme.swissBlue),
          title: Text(text, style: textTheme.titleMedium),
          onTap: () => Navigator.of(context).pop(source),
        );

    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(vertical: 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              margin: const EdgeInsets.fromLTRB(24, 4, 24, 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppTheme.warningSoft,
                borderRadius: BorderRadius.circular(AppTheme.radiusSm),
              ),
              child: Text(
                tr('Solo el documento. {aviso}', {'aviso': noFacesNotice}),
                style: textTheme.bodyLarge?.copyWith(fontSize: 13, color: AppTheme.inkBlack),
              ),
            ),
            option(Icons.photo_camera_outlined, tr('Tomar foto del documento'), DocumentSource.camera),
            option(Icons.photo_library_outlined, tr('Elegir una foto'), DocumentSource.gallery),
            option(Icons.picture_as_pdf_outlined, tr('Elegir un PDF'), DocumentSource.pdf),
          ],
        ),
      ),
    );
  }
}
