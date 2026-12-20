import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/presentation/widgets/pin_lock_gate.dart';
import '../data/key_moments_repository.dart';
import 'key_moment_screen.dart';

/// Envuelve el panel de cada rol: al abrirlo, pregunta si hay algo que celebrar.
///
/// Nunca interrumpe: espera a que se quite el PIN y, si la persona ya entró a otra pantalla o abrió
/// un formulario mientras llegaba la respuesta, lo deja para la próxima vez que abra la app.
class KeyMomentsGate extends ConsumerStatefulWidget {
  const KeyMomentsGate({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<KeyMomentsGate> createState() => _KeyMomentsGateState();
}

class _KeyMomentsGateState extends ConsumerState<KeyMomentsGate> {
  /// Deja ver primero el panel: la celebración llega sobre algo, no en el vacío.
  static const _settle = Duration(milliseconds: 700);

  List<KeyMoment> _ready = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final repo = ref.read(keyMomentsRepositoryProvider);
    final (moments, _) = await (repo.pending(), Future<void>.delayed(_settle)).wait;
    if (!mounted || moments.isEmpty) return;
    _ready = moments;
    _show();
  }

  void _show() {
    if (_ready.isEmpty || ref.read(appLockedProvider)) return;
    final moments = _ready;
    _ready = const [];
    if (!(ModalRoute.of(context)?.isCurrent ?? false)) return;
    final repo = ref.read(keyMomentsRepositoryProvider);
    Navigator.of(context).push(KeyMomentScreen.route(moments, (m) => repo.markSeen(m.key)));
  }

  @override
  Widget build(BuildContext context) {
    // Estaba esperando detrás del PIN.
    ref.listen(appLockedProvider, (_, locked) {
      if (!locked) _show();
    });
    return widget.child;
  }
}
