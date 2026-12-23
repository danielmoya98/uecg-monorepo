import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../../../core/theme/app_theme.dart';
import '../../data/repositories/departures_mobile_repository.dart';

class TemporaryPassDialog extends StatefulWidget {
  final List<dynamic> students;
  final VoidCallback? onPassCreated;

  const TemporaryPassDialog({
    super.key,
    required this.students,
    this.onPassCreated,
  });

  @override
  State<TemporaryPassDialog> createState() => _TemporaryPassDialogState();
}

class _TemporaryPassDialogState extends State<TemporaryPassDialog> {
  final _formKey = GlobalKey<FormState>();
  final _repository = DeparturesMobileRepository();

  late String _selectedStudentId;
  final _namesCtrl = TextEditingController();
  final _paternoCtrl = TextEditingController();
  final _maternoCtrl = TextEditingController();
  final _ciCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _reasonCtrl = TextEditingController();

  String _relationship = 'Abuela/Abuelo';
  bool _isLoading = false;
  Map<String, dynamic>? _createdPass;

  @translatable
  final List<String> _relationshipOptions = [
    'Abuela/Abuelo',
    'Tío/Tía',
    'Hermano/a Mayor',
    'Transporte Escolar',
    'Vecino/Familiar de Confianza',
    'Otro',
  ];

  @override
  void initState() {
    super.initState();
    _selectedStudentId = widget.students.isNotEmpty
        ? (widget.students[0]['id'] ?? widget.students[0]['studentId']).toString()
        : '';
  }

  @override
  void dispose() {
    _namesCtrl.dispose();
    _paternoCtrl.dispose();
    _maternoCtrl.dispose();
    _ciCtrl.dispose();
    _phoneCtrl.dispose();
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedStudentId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(tr('Seleccione un estudiante'))),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      // Vigencia por defecto: fin de la jornada de hoy (19:00)
      final now = DateTime.now();
      final validUntil = DateTime(now.year, now.month, now.day, 19, 0, 0);

      final res = await _repository.createTemporaryPass(
        studentId: _selectedStudentId,
        guestNames: _namesCtrl.text.trim(),
        guestLastNamePaterno: _paternoCtrl.text.trim(),
        guestLastNameMaterno: _maternoCtrl.text.trim().isNotEmpty
            ? _maternoCtrl.text.trim()
            : null,
        guestCi: _ciCtrl.text.trim(),
        guestPhone: _phoneCtrl.text.trim(),
        relationship: _relationship,
        validUntil: validUntil,
        reason: _reasonCtrl.text.trim().isNotEmpty ? _reasonCtrl.text.trim() : null,
      );

      setState(() {
        _createdPass = res['pass'] as Map<String, dynamic>? ?? res;
      });

      widget.onPassCreated?.call();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceAll('Exception: ', '')),
            backgroundColor: Colors.red.shade800,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Dialog(
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
      backgroundColor: AppTheme.pureWhite,
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 450),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: _createdPass != null
              ? _buildSuccessView(textTheme)
              : _buildFormView(textTheme),
        ),
      ),
    );
  }

  Widget _buildFormView(TextTheme textTheme) {
    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                tr('PASE TEMPORAL DE SALIDA'),
                style: textTheme.labelSmall?.copyWith(
                  color: AppTheme.swissBlue,
                  fontWeight: FontWeight.bold,
                ),
              ),
              IconButton(
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                icon: const Icon(Icons.close, size: 20),
                onPressed: () => Navigator.of(context).pop(),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            tr('Autorizar a un tercero (abuela, tío, transporte) para retirar a su hijo/a del colegio.'),
            style: textTheme.bodySmall?.copyWith(color: AppTheme.slateGray),
          ),
          const SizedBox(height: 20),

          // Selector de Estudiante
          if (widget.students.length > 1) ...[
            Text(tr('ESTUDIANTE A RETIRAR'), style: textTheme.labelSmall),
            const SizedBox(height: 6),
            DropdownButtonFormField<String>(
              initialValue: _selectedStudentId,
              decoration: const InputDecoration(
                border: OutlineInputBorder(borderRadius: BorderRadius.zero),
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 12, vertical: 12),
              ),
              items: widget.students.map((s) {
                final id = (s['id'] ?? s['studentId']).toString();
                final name = '${s['firstName']} ${s['lastName'] ?? ''}'.trim();
                return DropdownMenuItem(value: id, child: Text(name));
              }).toList(),
              onChanged: (val) {
                if (val != null) setState(() => _selectedStudentId = val);
              },
            ),
            const SizedBox(height: 16),
          ],

          // Datos del Tercero
          Text(tr('NOMBRES DEL TERCERO'), style: textTheme.labelSmall),
          const SizedBox(height: 6),
          TextFormField(
            controller: _namesCtrl,
            decoration: const InputDecoration(
              hintText: 'Ej. Carmen Rosa',
              border: OutlineInputBorder(borderRadius: BorderRadius.zero),
              contentPadding:
                  EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            ),
            validator: (v) =>
                v == null || v.trim().isEmpty ? tr('Ingrese los nombres') : null,
          ),
          const SizedBox(height: 14),

          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('AP. PATERNO'), style: textTheme.labelSmall),
                    const SizedBox(height: 6),
                    TextFormField(
                      controller: _paternoCtrl,
                      decoration: const InputDecoration(
                        hintText: 'Ej. Mendoza',
                        border:
                            OutlineInputBorder(borderRadius: BorderRadius.zero),
                        contentPadding: EdgeInsets.symmetric(
                            horizontal: 12, vertical: 12),
                      ),
                      validator: (v) => v == null || v.trim().isEmpty
                          ? tr('Requerido')
                          : null,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('AP. MATERNO'), style: textTheme.labelSmall),
                    const SizedBox(height: 6),
                    TextFormField(
                      controller: _maternoCtrl,
                      decoration: InputDecoration(
                        hintText: tr('Opcional'),
                        border:
                            OutlineInputBorder(borderRadius: BorderRadius.zero),
                        contentPadding: EdgeInsets.symmetric(
                            horizontal: 12, vertical: 12),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('CÉDULA DE IDENTIDAD (CI)'), style: textTheme.labelSmall),
                    const SizedBox(height: 6),
                    TextFormField(
                      controller: _ciCtrl,
                      keyboardType: TextInputType.text,
                      decoration: const InputDecoration(
                        hintText: 'Ej. 7894561 LP',
                        border:
                            OutlineInputBorder(borderRadius: BorderRadius.zero),
                        contentPadding: EdgeInsets.symmetric(
                            horizontal: 12, vertical: 12),
                      ),
                      validator: (v) => v == null || v.trim().isEmpty
                          ? tr('Ingrese el CI')
                          : null,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('TELÉFONO / CELULAR'), style: textTheme.labelSmall),
                    const SizedBox(height: 6),
                    TextFormField(
                      controller: _phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: const InputDecoration(
                        hintText: 'Ej. 71234567',
                        border:
                            OutlineInputBorder(borderRadius: BorderRadius.zero),
                        contentPadding: EdgeInsets.symmetric(
                            horizontal: 12, vertical: 12),
                      ),
                      validator: (v) => v == null || v.trim().isEmpty
                          ? tr('Ingrese el teléfono')
                          : null,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          Text(tr('PARENTESCO / RELACIÓN'), style: textTheme.labelSmall),
          const SizedBox(height: 6),
          DropdownButtonFormField<String>(
            initialValue: _relationship,
            decoration: const InputDecoration(
              border: OutlineInputBorder(borderRadius: BorderRadius.zero),
              contentPadding:
                  EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            ),
            items: _relationshipOptions
                .map((r) => DropdownMenuItem(value: r, child: Text(tr(r))))
                .toList(),
            onChanged: (val) {
              if (val != null) setState(() => _relationship = val);
            },
          ),
          const SizedBox(height: 14),

          Text(tr('MOTIVO DEL RETIRO'), style: textTheme.labelSmall),
          const SizedBox(height: 6),
          TextFormField(
            controller: _reasonCtrl,
            maxLines: 2,
            decoration: InputDecoration(
              hintText: tr('Ej. Cita médica, viaje familiar...'),
              border: OutlineInputBorder(borderRadius: BorderRadius.zero),
              contentPadding:
                  EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            ),
          ),
          const SizedBox(height: 24),

          // Botón de emisión
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.swissBlue,
                foregroundColor: AppTheme.onBlue,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: const RoundedRectangleBorder(
                    borderRadius: BorderRadius.zero),
              ),
              onPressed: _isLoading ? null : _submit,
              child: _isLoading
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        color: AppTheme.onBlue,
                        strokeWidth: 2,
                      ),
                    )
                  : Text(
                      tr('EMITIR PASE TEMPORAL CON QR'),
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        letterSpacing: 1,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSuccessView(TextTheme textTheme) {
    final token = _createdPass!['qrToken']?.toString() ?? '';
    final guestNames =
        _createdPass!['authorizedPersonName']?.toString() ?? _namesCtrl.text;
    final guestCi = _createdPass!['authorizedPersonCi']?.toString() ?? _ciCtrl.text;

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppTheme.successSoft,
            border: Border.all(color: const Color(0xFF34D399)),
          ),
          child: Row(
            children: [
              Icon(Icons.check_circle, color: AppTheme.success, size: 28),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      tr('PASE EMITIDO CON ÉXITO'),
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.success,
                      ),
                    ),
                    Text(
                      tr('Válido únicamente para el día de hoy hasta las 19:00.'),
                      style: TextStyle(
                        fontSize: 10,
                        color: AppTheme.success,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),

        // QR Efímero
        Container(
          padding: const EdgeInsets.all(16),
          color: Colors.white,
          child: QrImageView(
            data: token,
            version: QrVersions.auto,
            size: 200.0,
            gapless: true,
          ),
        ),
        const SizedBox(height: 12),

        Text(
          tr('AUTORIZADO: {nombre}', {'nombre': guestNames}).toUpperCase(),
          textAlign: TextAlign.center,
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
        ),
        const SizedBox(height: 4),
        Text(
          'C.I.: $guestCi',
          style: const TextStyle(
            fontWeight: FontWeight.bold,
            color: Colors.red,
            fontSize: 13,
          ),
        ),
        const SizedBox(height: 8),

        Container(
          padding: const EdgeInsets.all(10),
          color: AppTheme.warningSoft,
          child: Text(
            tr('IMPORTANTE: La persona autorizada debe presentar este código QR y su cédula física de identidad en portería para concretar la salida del menor.'),
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 10, color: AppTheme.warning),
          ),
        ),
        const SizedBox(height: 20),

        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.night,
              foregroundColor: AppTheme.onBlue,
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape:
                  const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
            ),
            onPressed: () => Navigator.of(context).pop(),
            child: Text(tr('ENTENDIDO / FINALIZAR')),
          ),
        ),
      ],
    );
  }
}
