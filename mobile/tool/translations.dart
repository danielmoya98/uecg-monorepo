// Lista de textos de la app para traducir. Ver docs/traduccion/README.md.
//
//   dart run tool/translations.dart exportar             → docs/traduccion/quechua.csv
//   dart run tool/translations.dart importar             → assets/i18n/qu.json (aún oculto)
//   dart run tool/translations.dart importar --revisado  → igual, y la app ya ofrece el idioma
import 'dart:convert';
import 'dart:io';

import 'package:analyzer/dart/analysis/utilities.dart';
import 'package:analyzer/dart/ast/ast.dart';
import 'package:analyzer/dart/ast/visitor.dart';

const csvPath = '../docs/traduccion/quechua.csv';
const jsonPath = 'assets/i18n/qu.json';
const header = ['N°', 'Dónde aparece', 'Español', 'Quechua', 'Comentarios'];

/// Dónde ve la persona cada texto. Se usa la primera que coincida con el archivo.
const places = [
  ('onboarding_screen', 'Recorrido inicial'),
  ('welcome_screen', 'Bienvenida'),
  ('register_screen', 'Crear cuenta'),
  ('student_qr_login', 'Ingreso con carnet QR'),
  ('forgot_password', 'Olvidé mi contraseña'),
  ('setup_password', 'Contraseña nueva'),
  ('request_access', 'Solicitar acceso'),
  ('pin_', 'PIN y huella'),
  ('connected_devices', 'Dispositivos conectados'),
  ('features/auth/', 'Ingreso'),
  ('parent_dashboard', 'Menú y títulos'),
  ('parent_home', 'Inicio del tutor'),
  ('go_to_school', 'Inicio · Ir al colegio'),
  ('season_banner', 'Inicio · Aviso de temporada'),
  ('parent_follow_up', 'Seguimiento'),
  ('attendance', 'Asistencia'),
  ('justification', 'Asistencia · Justificar faltas'),
  ('grade', 'Notas'),
  ('average_line', 'Notas'),
  ('visual_report', 'Boletín visual'),
  ('annual_report', 'Boletín anual'),
  ('discipline', 'Conducta'),
  ('schedule', 'Horario'),
  ('departures', 'Salidas y permisos'),
  ('temporary_pass', 'Salidas · Pase temporal'),
  ('agenda', 'Agenda'),
  ('homework', 'Tareas'),
  ('student_activities', 'Actividades'),
  ('meeting', 'Avisos · Reuniones'),
  ('survey', 'Avisos · Encuestas'),
  ('weekly_digest', 'Avisos · Resumen semanal'),
  ('notification', 'Notificaciones'),
  ('parent_notices', 'Avisos'),
  ('parent_profile', 'Mi perfil'),
  ('core/theme/', 'Mi perfil · Apariencia'),
  ('document_', 'Adjuntar o ver un documento'),
  ('key_moment', 'Momentos clave'),
  ('time_utils', 'Fechas y saludos'),
  ('date_labels', 'Fechas y saludos'),
];

String placeOf(String path) => places.where((p) => path.contains(p.$1)).firstOrNull?.$2 ?? 'Mensajes generales';

/// Los saltos de línea se muestran como « // » para que cada texto sea una sola celda.
String toCell(String text) => text.trim().replaceAll('\n', ' // ');
String fromCell(String cell) => cell.trim().replaceAll(RegExp(r'\s*//\s*'), '\n');

Set<String> placeholders(String text) => RegExp(r'\{\w+\}').allMatches(text).map((m) => m[0]!).toSet();

class _Finder extends RecursiveAstVisitor<void> {
  _Finder(this.add);

  final void Function(String text) add;

  @override
  void visitMethodInvocation(MethodInvocation node) {
    if (node.target == null) {
      final first = node.argumentList.arguments.firstOrNull;
      if (node.methodName.name == 'tr' && first is StringLiteral) add(first.stringValue!);
      if (node.methodName.name == 'trLines') _lines(first);
    }
    super.visitMethodInvocation(node);
  }

  void _lines(AstNode? list) {
    if (list is ListLiteral) add(list.elements.map((e) => (e as StringLiteral).stringValue!).join('\n'));
  }

  void _marked(AnnotatedNode node) {
    if (node.metadata.any((m) => m.name.name == 'translatable')) node.accept(_Constants(add, _lines));
  }

  @override
  void visitEnumDeclaration(EnumDeclaration node) {
    _marked(node);
    super.visitEnumDeclaration(node);
  }

  @override
  void visitFieldDeclaration(FieldDeclaration node) {
    _marked(node);
    super.visitFieldDeclaration(node);
  }

  @override
  void visitTopLevelVariableDeclaration(TopLevelVariableDeclaration node) {
    _marked(node);
    super.visitTopLevelVariableDeclaration(node);
  }
}

/// Textos de una constante marcada con `@translatable`; `lines:` es un titular en varias líneas.
class _Constants extends RecursiveAstVisitor<void> {
  _Constants(this.add, this.lines);

  final void Function(String text) add;
  final void Function(AstNode? list) lines;

  @override
  void visitListLiteral(ListLiteral node) =>
      node.parent.toString().startsWith('lines:') ? lines(node) : super.visitListLiteral(node);

  // Los métodos de un enum comparan códigos de la API, no textos.
  @override
  void visitMethodDeclaration(MethodDeclaration node) {}

  @override
  void visitSimpleStringLiteral(SimpleStringLiteral node) {
    if (node.value.isNotEmpty) add(node.value);
  }
}

/// Texto en español → dónde aparece, en el orden de [places].
Map<String, String> findTexts() {
  final found = <String, String>{};
  final files = Directory('lib').listSync(recursive: true).whereType<File>().where((f) => f.path.endsWith('.dart'));
  for (final file in files) {
    final path = file.path.replaceAll(r'\', '/');
    if (path.contains('core/i18n/')) continue;
    parseString(content: file.readAsStringSync(), path: path).unit.accept(_Finder((text) {
          final place = placeOf(path);
          final before = found[text];
          if (before == null || _order(place) < _order(before)) found[text] = place;
        }));
  }
  final sorted = found.entries.toList()
    ..sort((a, b) {
      final byPlace = _order(a.value).compareTo(_order(b.value));
      return byPlace != 0 ? byPlace : a.key.compareTo(b.key);
    });
  return Map.fromEntries(sorted);
}

int _order(String place) {
  final i = places.indexWhere((p) => p.$2 == place);
  return i < 0 ? places.length : i;
}

/// Filas de un CSV; Excel puede guardarlo con «;» o con «,».
List<List<String>> parseCsv(String source) {
  final text = source.replaceFirst('\uFEFF', '');
  final separator = text.split('\n').first.contains(';') ? ';' : ',';
  final rows = <List<String>>[];
  var row = <String>[];
  final cell = StringBuffer();
  var quoted = false;
  void endCell() {
    row.add(cell.toString());
    cell.clear();
  }

  void endRow() {
    endCell();
    if (row.any((c) => c.trim().isNotEmpty)) rows.add(row);
    row = [];
  }

  for (var i = 0; i < text.length; i++) {
    final c = text[i];
    if (quoted) {
      if (c != '"') {
        cell.write(c);
      } else if (i + 1 < text.length && text[i + 1] == '"') {
        cell.write('"');
        i++;
      } else {
        quoted = false;
      }
    } else if (c == '"') {
      quoted = true;
    } else if (c == separator) {
      endCell();
    } else if (c == '\n') {
      endRow();
    } else if (c != '\r') {
      cell.write(c);
    }
  }
  if (cell.isNotEmpty || row.isNotEmpty) endRow();
  return rows;
}

String toCsv(List<List<String>> rows) =>
    '\uFEFF${rows.map((r) => r.map((c) => '"${c.replaceAll('"', '""')}"').join(';')).join('\r\n')}\r\n';

typedef Row = ({String translation, String comment});

/// Celda en español → lo escrito en su fila.
Map<String, Row> readCsv(String source) {
  final rows = parseCsv(source);
  String at(List<String> row, int i) => i < row.length ? row[i].trim() : '';
  return {for (final r in rows.skip(1)) at(r, 2): (translation: at(r, 3), comment: at(r, 4))};
}

/// Lo que se puede usar de [rows] y los problemas para corregir.
({Map<String, String> texts, List<String> problems}) check(Iterable<String> spanish, Map<String, Row> rows) {
  final texts = <String, String>{};
  final problems = <String>[];
  final cells = {for (final s in spanish) toCell(s): s};
  for (final MapEntry(:key, :value) in rows.entries) {
    if (value.translation.isEmpty) continue;
    final source = cells[key];
    if (source == null) {
      problems.add('Este texto ya no está en la app, o se cambió su celda en español: «$key»');
      continue;
    }
    final wanted = placeholders(source);
    final got = placeholders(value.translation);
    if (wanted.length != got.length || !got.containsAll(wanted)) {
      problems.add('Los datos entre llaves deben quedar igual (${wanted.join(', ')}): «$key»');
      continue;
    }
    if (value.translation.contains('\uFFFD')) {
      problems.add('Hay letras dañadas; guarda el archivo como «CSV UTF-8»: «$key»');
      continue;
    }
    // Algunos textos empiezan o terminan en espacio porque van pegados a otro.
    final start = source.substring(0, source.length - source.trimLeft().length);
    final end = source.substring(source.trimRight().length);
    texts[source] = '$start${fromCell(value.translation)}$end';
  }
  return (texts: texts, problems: problems);
}

void main(List<String> args) {
  final file = File(csvPath);
  final texts = findTexts();
  final rows = file.existsSync() ? readCsv(file.readAsStringSync()) : <String, Row>{};

  switch (args.firstOrNull) {
    case 'exportar':
      var n = 0;
      final lines = [
        header,
        for (final MapEntry(:key, :value) in texts.entries)
          ['${++n}', value, toCell(key), rows[toCell(key)]?.translation ?? '', rows[toCell(key)]?.comment ?? ''],
      ];
      // Una traducción cuyo texto cambió no se pierde: queda al final para reusarla.
      final current = texts.keys.map(toCell).toSet();
      for (final MapEntry(:key, :value) in rows.entries) {
        if (!current.contains(key) && value.translation.isNotEmpty) {
          lines.add(['', 'Ya no se usa', key, value.translation, value.comment]);
        }
      }
      file.parent.createSync(recursive: true);
      file.writeAsStringSync(toCsv(lines));
      stdout.writeln('${texts.length} textos en $csvPath');
    case 'importar':
      final result = check(texts.keys, rows);
      result.problems.forEach(stdout.writeln);
      final reviewed = args.contains('--revisado');
      if (reviewed && result.problems.isNotEmpty) {
        stdout.writeln('No se activó el idioma: primero corrige lo anterior.');
        exitCode = 1;
        return;
      }
      File(jsonPath).writeAsStringSync(
        '${const JsonEncoder.withIndent('  ').convert({'reviewed': reviewed, 'texts': result.texts})}\n',
      );
      stdout.writeln('${result.texts.length} de ${texts.length} textos traducidos. '
          '${reviewed ? 'La app ya ofrece el idioma.' : 'El idioma sigue oculto.'}');
    default:
      stdout.writeln('Uso: dart run tool/translations.dart exportar | importar [--revisado]');
      exitCode = 64;
  }
}
