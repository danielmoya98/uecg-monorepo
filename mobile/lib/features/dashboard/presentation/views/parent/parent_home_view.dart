import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../../core/theme/app_theme.dart';
import '../../../../../core/widgets/swiss_card.dart';
import '../../../../../core/widgets/swiss_header.dart';
import '../../../../auth/presentation/providers/auth_provider.dart';
import '../../providers/discipline_provider.dart';
import '../../widgets/temporary_pass_dialog.dart';

class ParentHomeView extends ConsumerWidget {
  const ParentHomeView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;

    // Leemos la memoria global de Riverpod
    final user = ref.watch(authProvider).user;

    // Extracción segura
    final firstName = user?['firstName'] ?? 'TUTOR';
    final students = user?['students'] as List<dynamic>? ?? [];

    // Primer hijo para el selector rápido
    final firstStudentName = students.isNotEmpty ? students[0]['firstName'] : 'S/A';

    return RefreshIndicator(
      color: AppTheme.pureWhite,
      backgroundColor: AppTheme.swissBlue,
      onRefresh: () async {
        // Dispara la recarga de datos al tirar hacia abajo
        await ref.read(authProvider.notifier).refreshProfile();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(), // Necesario para RefreshIndicator
        padding: const EdgeInsets.all(24.0),
        children: [
          SwissHeader(
            greeting: 'BUENOS DÍAS 👋',
            title: firstName.toString().toUpperCase(),
            trailing: Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(border: Border.all(color: AppTheme.swissBlue)),
              child: Text('$firstStudentName ▼'.toUpperCase(), style: textTheme.labelSmall),
            ),
          ),
          const SizedBox(height: 24),

          // Sección de Citaciones de Regencia
          _buildCitationsSection(context, ref, textTheme),

          // Tarjeta de Retiro Seguro y Pases Temporales
          if (students.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 20.0),
              child: Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: AppTheme.pureWhite,
                  border: Border.all(color: AppTheme.swissBlue, width: 1.5),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.shield_outlined,
                            color: AppTheme.swissBlue, size: 20),
                        const SizedBox(width: 8),
                        Text(
                          'RETIRO SEGURO DE MENORES',
                          style: textTheme.labelSmall?.copyWith(
                            color: AppTheme.swissBlue,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '¿Necesita que un familiar o tercero recoja a su hijo hoy? Emita un pase digital de salida con validación de carnet y C.I. en portería.',
                      style: textTheme.bodySmall
                          ?.copyWith(color: AppTheme.slateGray),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.swissBlue,
                          foregroundColor: AppTheme.pureWhite,
                          shape: const RoundedRectangleBorder(
                              borderRadius: BorderRadius.zero),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        icon: const Icon(Icons.qr_code, size: 18),
                        label: const Text(
                          'GENERAR PASE TEMPORAL QR',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 1,
                          ),
                        ),
                        onPressed: () {
                          showDialog(
                            context: context,
                            builder: (ctx) =>
                                TemporaryPassDialog(students: students),
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),

          // Dibujo dinámico de los hijos
          if (students.isEmpty)
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(border: Border.all(color: AppTheme.lineGray)),
              child: Text(
                'Aún no tiene estudiantes vinculados a su perfil. Acérquese a secretaría.',
                style: textTheme.bodyLarge?.copyWith(color: AppTheme.slateGray),
              ),
            )
          else
          // Pintamos una SwissCard por cada estudiante en el JSON
            ...students.map((student) => _buildDynamicStudentCard(student, textTheme)),

          const SizedBox(height: 24),

          SwissCard(
            label: 'ASISTENCIA RECIENTE',
            content: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Sin novedades el día de hoy.', style: textTheme.bodyLarge?.copyWith(color: AppTheme.slateGray)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCitationsSection(
      BuildContext context, WidgetRef ref, TextTheme textTheme) {
    final citationsAsync = ref.watch(parentCitationsProvider);

    return citationsAsync.when(
      loading: () => const SizedBox.shrink(),
      error: (_, __) => const SizedBox.shrink(),
      data: (citations) {
        if (citations.isEmpty) return const SizedBox.shrink();

        return Padding(
          padding: const EdgeInsets.only(bottom: 20.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'CITACIONES DE REGENCIA Y DIRECCIÓN',
                style: textTheme.labelSmall?.copyWith(
                  color: const Color(0xFFDC2626),
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1,
                ),
              ),
              const SizedBox(height: 10),
              ...citations.map((c) {
                final isPending = c.status == 'PENDING';
                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: isPending
                        ? const Color(0xFFFEF2F2)
                        : AppTheme.pureWhite,
                    border: Border.all(
                      color: isPending
                          ? const Color(0xFFEF4444)
                          : AppTheme.lineGray,
                      width: isPending ? 1.5 : 1.0,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 4),
                            color: isPending
                                ? const Color(0xFFEF4444)
                                : const Color(0xFF10B981),
                            child: Text(
                              c.serialNumber,
                              style: const TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                                fontSize: 11,
                              ),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 4),
                            color: isPending
                                ? const Color(0xFFFEE2E2)
                                : const Color(0xFFD1FAE5),
                            child: Text(
                              isPending
                                  ? 'PENDIENTE DE ASISTENCIA'
                                  : 'ASISTENCIA CONFIRMADA',
                              style: TextStyle(
                                color: isPending
                                    ? const Color(0xFF991B1B)
                                    : const Color(0xFF065F46),
                                fontWeight: FontWeight.bold,
                                fontSize: 10,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'ESTUDIANTE: ${c.studentName.toUpperCase()} (RUDE: ${c.studentRude})',
                        style: textTheme.labelSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: AppTheme.inkBlack,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'MOTIVO: ${c.reason} — ${c.detailedReason}',
                        style: textTheme.bodySmall?.copyWith(
                          color: AppTheme.inkBlack,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        children: [
                          const Icon(Icons.schedule,
                              size: 14, color: AppTheme.slateGray),
                          const SizedBox(width: 4),
                          Text(
                            c.scheduledAt,
                            style: textTheme.bodySmall?.copyWith(
                              color: AppTheme.slateGray,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(width: 12),
                          const Icon(Icons.room,
                              size: 14, color: AppTheme.slateGray),
                          const SizedBox(width: 4),
                          Text(
                            c.location,
                            style: textTheme.bodySmall?.copyWith(
                              color: AppTheme.slateGray,
                            ),
                          ),
                        ],
                      ),
                      if (isPending) ...[
                        const SizedBox(height: 14),
                        SizedBox(
                          width: double.infinity,
                          child: ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFFDC2626),
                              foregroundColor: Colors.white,
                              elevation: 0,
                              shape: const RoundedRectangleBorder(
                                  borderRadius: BorderRadius.zero),
                              padding:
                                  const EdgeInsets.symmetric(vertical: 12),
                            ),
                            icon: const Icon(Icons.check_circle_outline,
                                size: 16),
                            label: const Text(
                              'CONFIRMAR ASISTENCIA DIGITAL',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 1,
                              ),
                            ),
                            onPressed: () =>
                                _showConfirmationDialog(context, ref, c),
                          ),
                        ),
                      ],
                    ],
                  ),
                );
              }),
            ],
          ),
        );
      },
    );
  }

  void _showConfirmationDialog(
    BuildContext context,
    WidgetRef ref,
    ParentCitationModel citation,
  ) {
    final notesController = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          'ACUSE DE RECIBO Y CITACIÓN',
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                fontWeight: FontWeight.bold,
                letterSpacing: 1,
              ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Al confirmar, el colegio registra formalmente que usted ha recibido la citación ${citation.serialNumber} y asistirá en la fecha programada.',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 16),
            TextField(
              controller: notesController,
              decoration: const InputDecoration(
                labelText: 'Nota o comentario al regente (Opcional)',
                border: OutlineInputBorder(borderRadius: BorderRadius.zero),
              ),
              maxLines: 2,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('CANCELAR'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFDC2626),
              foregroundColor: Colors.white,
              shape:
                  const RoundedRectangleBorder(borderRadius: BorderRadius.zero),
            ),
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                final repo = ref.read(disciplineMobileRepositoryProvider);
                await repo.confirmCitation(citation.id,
                    notes: notesController.text.trim());
                ref.invalidate(parentCitationsProvider);
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Asistencia confirmada exitosamente.'),
                      backgroundColor: Color(0xFF10B981),
                    ),
                  );
                }
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(e.toString().replaceAll('Exception: ', '')),
                      backgroundColor: const Color(0xFFEF4444),
                    ),
                  );
                }
              }
            },
            child: const Text('CONFIRMAR ASISTENCIA'),
          ),
        ],
      ),
    );
  }

  Widget _buildDynamicStudentCard(dynamic student, TextTheme textTheme) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16.0),
      child: SwissCard(
        label: 'RENDIMIENTO ACADÉMICO (${student['firstName'].toString().toUpperCase()})',
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('CURSO: ${student['course'] ?? 'S/A'}', style: textTheme.labelSmall?.copyWith(color: AppTheme.slateGray)),
            const SizedBox(height: 16),
            Text('PROMEDIO ACTUAL', style: textTheme.labelSmall?.copyWith(color: AppTheme.slateGray)),
            Text('S/N', style: textTheme.displayLarge?.copyWith(color: AppTheme.swissBlue)),
          ],
        ),
        actionText: 'VER NOTAS COMPLETAS',
        onAction: () {},
      ),
    );
  }
}