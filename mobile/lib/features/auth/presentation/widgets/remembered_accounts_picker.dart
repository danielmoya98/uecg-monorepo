import 'package:flutter/material.dart';
import 'package:uecg_app/core/i18n/app_language.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/remembered_accounts.dart';

/// «Continuar como…»: cuentas con las que ya se entró en este celular.
class RememberedAccountsPicker extends StatelessWidget {
  const RememberedAccountsPicker({
    super.key,
    required this.accounts,
    required this.selected,
    required this.onSelect,
    required this.onForget,
    this.enabled = true,
  });

  final List<RememberedAccount> accounts;
  final RememberedAccount? selected;
  final ValueChanged<RememberedAccount> onSelect;
  final ValueChanged<RememberedAccount> onForget;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (final account in accounts)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: _AccountTile(
              account: account,
              selected: account.identifier == selected?.identifier,
              onTap: enabled ? () => onSelect(account) : null,
              onForget: enabled ? () => onForget(account) : null,
            ),
          ),
      ],
    );
  }
}

class _AccountTile extends StatelessWidget {
  const _AccountTile({required this.account, required this.selected, this.onTap, this.onForget});

  final RememberedAccount account;
  final bool selected;
  final VoidCallback? onTap;
  final VoidCallback? onForget;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final radius = BorderRadius.circular(AppTheme.radiusMd);
    return Material(
      color: AppTheme.surfaceTint,
      shape: RoundedRectangleBorder(
        borderRadius: radius,
        side: BorderSide(color: selected ? AppTheme.swissBlue : AppTheme.lineGray, width: selected ? 2 : 1),
      ),
      child: Row(
        children: [
          Expanded(
            child: Semantics(
              button: true,
              selected: selected,
              child: InkWell(
                key: Key('account-${account.identifier}'),
                borderRadius: radius,
                onTap: onTap,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 12, 0, 12),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 22,
                        backgroundColor: AppTheme.brandBlue,
                        child: ExcludeSemantics(
                          child: Text(
                            account.initials,
                            textScaler: TextScaler.noScaling,
                            style: const TextStyle(color: AppTheme.onBlue, fontWeight: FontWeight.w800, fontSize: 15),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              account.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.titleSmall
                                  ?.copyWith(color: AppTheme.inkBlack, fontWeight: FontWeight.w800),
                            ),
                            Text(
                              '${account.roleLabel} · ${account.maskedIdentifier}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.bodySmall?.copyWith(color: AppTheme.slateGray),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: tr('Olvidar la cuenta de {nombre}', {'nombre': account.name}),
            onPressed: onForget,
            icon: Icon(Icons.close_rounded, size: 20, color: AppTheme.slateGray),
          ),
        ],
      ),
    );
  }
}
