import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../../../core/network/api_error.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_state_views.dart';
import '../../../../core/widgets/reveal.dart';
import '../../../../core/widgets/skeleton.dart';
import '../../data/models/student_card_model.dart';
import '../providers/student_card_provider.dart';

Future<void> showStudentCardSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const StudentCardSheet(),
  );
}

/// Carnet estudiantil digital: datos y QR firmado (`GET /identity/my-card`).
class StudentCardSheet extends ConsumerWidget {
  const StudentCardSheet({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(studentCardProvider);

    return DraggableScrollableSheet(
      initialChildSize: 0.88,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: AppTheme.pureWhite,
            borderRadius: BorderRadius.vertical(top: Radius.circular(AppTheme.radiusLg)),
          ),
          child: Column(
            children: [
              const SizedBox(height: 10),
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: AppTheme.lineGray,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 18, 24, 12),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text('CARNET ESTUDIANTIL', style: textTheme.labelSmall),
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: state.when(
                  loading: () => ListView(
                    controller: scrollController,
                    padding: const EdgeInsets.all(24),
                    children: const [SkeletonBox(height: 420, radius: 24)],
                  ),
                  error: (error, _) => ListView(
                    controller: scrollController,
                    padding: const EdgeInsets.all(24),
                    children: [
                      AppErrorState(
                        message: apiErrorMessage(error, 'No se pudo cargar tu carnet.'),
                        onRetry: () => ref.invalidate(studentCardProvider),
                      ),
                    ],
                  ),
                  // Deslizar hacia abajo vuelve a pedir el carnet: tras una reposición aparece el QR nuevo.
                  data: (card) => RefreshIndicator(
                    onRefresh: () => ref.refresh(studentCardProvider.future),
                    child: ListView(
                      controller: scrollController,
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(24, 24, 24, 40),
                      children: [
                        Reveal(child: _CardFace(card: card)),
                        const SizedBox(height: 16),
                        Reveal(
                          index: 1,
                          child: Text(
                            card.statusMessage,
                            key: const Key('student-card-status'),
                            textAlign: TextAlign.center,
                            style: textTheme.bodyLarge?.copyWith(
                              fontSize: 12.5,
                              color: card.isRevoked ? AppTheme.danger : null,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _CardFace extends StatelessWidget {
  const _CardFace({required this.card});

  final StudentCardModel card;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final white70 = AppTheme.onBlue.withValues(alpha: 0.7);

    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AppTheme.radiusLg),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppTheme.deepNight, AppTheme.swissBlue],
        ),
        boxShadow: [
          BoxShadow(
            color: AppTheme.swissBlue.withValues(alpha: 0.3),
            blurRadius: 28,
            offset: const Offset(0, 14),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text('UECG', style: textTheme.displayLarge?.copyWith(fontSize: 22, color: AppTheme.onBlue, letterSpacing: 2)),
              const Spacer(),
              Text(
                (card.academicYearName ?? '').toUpperCase(),
                style: textTheme.labelSmall?.copyWith(fontSize: 10, color: white70),
              ),
            ],
          ),
          const SizedBox(height: 24),
          Text('ESTUDIANTE', style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: white70)),
          const SizedBox(height: 4),
          Text(
            card.fullName,
            style: textTheme.headlineMedium?.copyWith(fontSize: 20, color: AppTheme.onBlue),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(child: _Field(label: 'CURSO', value: card.classroomLabel)),
              Expanded(child: _Field(label: 'TURNO', value: card.shiftLabel)),
            ],
          ),
          const SizedBox(height: 12),
          _Field(label: 'CÓDIGO RUDE', value: card.rudeCode ?? '—'),
          const SizedBox(height: 24),
          Center(
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppTheme.onBlue,
                borderRadius: BorderRadius.circular(AppTheme.radiusMd),
              ),
              child: card.hasQr
                  ? QrImageView(
                      data: card.token!,
                      size: 190,
                      padding: EdgeInsets.zero,
                      errorCorrectionLevel: QrErrorCorrectLevel.H,
                      eyeStyle: QrEyeStyle(eyeShape: QrEyeShape.square, color: AppTheme.inkBlack),
                      dataModuleStyle: QrDataModuleStyle(
                        dataModuleShape: QrDataModuleShape.square,
                        color: AppTheme.inkBlack,
                      ),
                    )
                  : SizedBox(
                      width: 190,
                      height: 190,
                      child: Icon(
                        card.isRevoked ? Icons.block_rounded : Icons.qr_code_2_rounded,
                        size: 96,
                        color: card.isRevoked ? AppTheme.danger : AppTheme.lineGray,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Field extends StatelessWidget {
  const _Field({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: textTheme.labelSmall?.copyWith(fontSize: 9.5, color: AppTheme.onBlue.withValues(alpha: 0.7))),
        const SizedBox(height: 3),
        Text(
          value.isEmpty ? '—' : value,
          style: textTheme.titleMedium?.copyWith(color: AppTheme.onBlue, fontWeight: FontWeight.w700),
        ),
      ],
    );
  }
}
