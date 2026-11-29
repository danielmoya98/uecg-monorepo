import React from 'react';
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';
import {
  QUALITATIVE_LEGEND,
  qualitativeOf,
} from '../../common/helpers/qualitative-scale';

/* ───────────────────────── Tipos de entrada ───────────────────────── */

export interface SheetSubject {
  id: string; // assignmentId
  name: string;
  teacherName: string;
}

export interface SheetTrimesterCell {
  ser: number | null;
  saber: number | null;
  hacer: number | null;
  auto: number | null;
  total: number | null; // nota definitiva legal aplicable
}

export interface SheetAnnualCell {
  t1: number | null;
  t2: number | null;
  t3: number | null;
  average: number | null; // promedio / nota anual definitiva
}

export interface SheetStudentRow<C> {
  fullName: string;
  rude?: string | null;
  cells: Record<string, C>; // por assignmentId
  result?: 'APROBADO' | 'OBSERVADO' | 'INCOMPLETO' | null;
  generalAverage?: number | null;
}

export interface GradeSheetData<C> {
  kind: 'TRIMESTER' | 'ANNUAL';
  periodLabel: string; // "PRIMER TRIMESTRE" | "RESUMEN ANUAL"
  yearLabel: string; // "2026"
  isDraft: boolean;
  draftReason?: string;
  isPartial: boolean;
  partialTeacherName?: string;
  institution: {
    name: string;
    rueCode?: string | null;
    district?: string | null;
    municipality?: string | null;
    directorName?: string | null;
  };
  classroom: {
    title: string; // Primero "A"
    level: string; // Primaria
    shift: string; // Mañana
    advisorName?: string | null;
  };
  subjects: SheetSubject[];
  students: SheetStudentRow<C>[];
  emittedBy: string;
  emittedAt: string; // texto ya formateado
  logoPath?: string | null;
}

/* ───────────────────────── Estilos ───────────────────────── */

const NAVY = '#0B1F6B';
const LINE = '#C9CED8';
const SOFT = '#F2F4F8';
const RED = '#B42318';
const GRAY = '#5B6475';

const styles = StyleSheet.create({
  page: {
    paddingTop: 26,
    paddingBottom: 38,
    paddingHorizontal: 28,
    fontFamily: 'Helvetica',
    fontSize: 8,
    color: '#111827',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: NAVY,
    paddingBottom: 6,
  },
  logo: { width: 52, height: 38, objectFit: 'contain' },
  headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 10 },
  country: { fontSize: 7, color: GRAY, letterSpacing: 1.2 },
  instName: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: NAVY,
    marginTop: 1,
    textAlign: 'center',
  },
  instMeta: { fontSize: 7, color: GRAY, marginTop: 1 },
  badge: {
    width: 92,
    paddingVertical: 4,
    borderWidth: 1,
    alignItems: 'center',
  },
  badgeText: { fontSize: 7, fontFamily: 'Helvetica-Bold', letterSpacing: 0.6 },
  titleBand: {
    marginTop: 6,
    backgroundColor: NAVY,
    paddingVertical: 4,
    alignItems: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 1,
  },
  infoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 5,
    marginBottom: 6,
  },
  infoItem: { marginRight: 18, flexDirection: 'row' },
  infoLabel: { color: GRAY, fontFamily: 'Helvetica-Bold' },
  infoValue: { marginLeft: 3 },
  partialNote: {
    marginBottom: 5,
    paddingVertical: 3,
    paddingHorizontal: 6,
    backgroundColor: '#FFF7E6',
    borderWidth: 0.5,
    borderColor: '#F0C36D',
    color: '#7A4B00',
    fontSize: 7,
  },
  /* tabla */
  row: { flexDirection: 'row' },
  cell: {
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: LINE,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 2,
  },
  th: {
    backgroundColor: NAVY,
    color: '#FFFFFF',
    fontFamily: 'Helvetica-Bold',
    fontSize: 7,
  },
  thSub: {
    backgroundColor: '#22358A',
    color: '#FFFFFF',
    fontFamily: 'Helvetica-Bold',
    fontSize: 6.5,
  },
  tableWrap: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: LINE },
  /* firmas */
  signatures: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
  },
  signBox: { width: 190, alignItems: 'center' },
  signLine: {
    width: '100%',
    borderTopWidth: 0.8,
    borderTopColor: '#111827',
    marginTop: 44,
    paddingTop: 3,
    alignItems: 'center',
  },
  signRole: { fontFamily: 'Helvetica-Bold', fontSize: 8 },
  signName: { fontSize: 7.5, color: GRAY, marginTop: 1 },
  sealBox: {
    width: 96,
    height: 70,
    borderWidth: 0.8,
    borderColor: '#9AA3B2',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 3,
  },
  sealText: { fontSize: 6.5, color: '#9AA3B2', letterSpacing: 1 },
  /* pie */
  footer: {
    position: 'absolute',
    bottom: 16,
    left: 28,
    right: 28,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: LINE,
    paddingTop: 3,
    fontSize: 6.5,
    color: GRAY,
  },
  watermark: {
    position: 'absolute',
    top: 210,
    left: 150,
    fontSize: 64,
    fontFamily: 'Helvetica-Bold',
    color: '#E6E8EE',
    transform: 'rotate(-18deg)',
  },
});

/* ───────────────────────── Utilidades de diseño ───────────────────────── */

const ROWS_PER_PAGE = 18;
const ROWS_LAST_PAGE = 13; // deja espacio para firmas y sello

export function chunkStudents<T>(items: T[]): T[][] {
  if (items.length === 0) return [[]];
  const pages: T[][] = [];
  let rest = items.slice();
  while (rest.length > ROWS_LAST_PAGE) {
    pages.push(rest.slice(0, ROWS_PER_PAGE));
    rest = rest.slice(ROWS_PER_PAGE);
  }
  pages.push(rest);
  return pages;
}

const fmt = (n: number | null | undefined) =>
  n === null || n === undefined ? '' : String(n);

/** Ancho de la columna de valoración cualitativa (ED/DA/DO/DP). */
const VAL_W = 24;

const scoreColor = (n: number | null | undefined) =>
  n !== null && n !== undefined && n < 51 ? RED : '#111827';

interface Column {
  key: string;
  label: string;
  width: number;
  pick: (cell: any) => number | null;
}

/** Calcula columnas por materia según el espacio disponible. */
function buildLayout(data: GradeSheetData<any>) {
  const usable = 842 - 56; // A4 horizontal menos márgenes
  const fixedLeft = 20 + 150; // N° + estudiante
  const extraRight = (data.kind === 'ANNUAL' && !data.isPartial ? 62 : 0) + 34 + VAL_W;
  const n = Math.max(data.subjects.length, 1);
  const space = usable - fixedLeft - extraRight;

  const full: Array<{ label: string; pick: (c: any) => number | null }> =
    data.kind === 'TRIMESTER'
      ? [
          { label: 'SER', pick: (c) => c?.ser ?? null },
          { label: 'SAB', pick: (c) => c?.saber ?? null },
          { label: 'HAC', pick: (c) => c?.hacer ?? null },
          { label: 'AUT', pick: (c) => c?.auto ?? null },
          { label: 'TOT', pick: (c) => c?.total ?? null },
        ]
      : [
          { label: '1T', pick: (c) => c?.t1 ?? null },
          { label: '2T', pick: (c) => c?.t2 ?? null },
          { label: '3T', pick: (c) => c?.t3 ?? null },
          { label: 'PA', pick: (c) => c?.average ?? null },
        ];
  const compact =
    data.kind === 'TRIMESTER'
      ? [{ label: 'TOT', pick: (c: any) => c?.total ?? null }]
      : [{ label: 'PA', pick: (c: any) => c?.average ?? null }];

  const minPerCol = 17;
  const useFull = n * full.length * minPerCol <= space;
  const dims = useFull ? full : compact;
  const subjectWidth = Math.min(space / n, useFull ? 140 : 70);
  const colWidth = subjectWidth / dims.length;

  return { dims, subjectWidth, colWidth, useFull, fixedLeft, extraRight };
}

/* ───────────────────────── Componentes ───────────────────────── */

function Header({ data }: { data: GradeSheetData<any> }) {
  const badgeColor = data.isDraft ? RED : '#067647';
  return (
    <View>
      <View style={styles.header}>
        {data.logoPath ? <Image src={data.logoPath} style={styles.logo} /> : <View style={styles.logo} />}
        <View style={styles.headerCenter}>
          <Text style={styles.country}>ESTADO PLURINACIONAL DE BOLIVIA · MINISTERIO DE EDUCACIÓN</Text>
          <Text style={styles.instName}>{data.institution.name.toUpperCase()}</Text>
          <Text style={styles.instMeta}>
            {[
              data.institution.rueCode ? `Código RUE: ${data.institution.rueCode}` : null,
              data.institution.district ? `Distrito: ${data.institution.district}` : null,
              data.institution.municipality,
            ]
              .filter(Boolean)
              .join('  ·  ')}
          </Text>
        </View>
        <View style={[styles.badge, { borderColor: badgeColor }]}>
          <Text style={[styles.badgeText, { color: badgeColor }]}>
            {data.isDraft ? 'BORRADOR' : 'DOCUMENTO OFICIAL'}
          </Text>
          {data.isDraft && data.draftReason ? (
            <Text style={{ fontSize: 6, color: badgeColor, marginTop: 1 }}>{data.draftReason}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.titleBand}>
        <Text style={styles.titleText}>
          {data.kind === 'TRIMESTER'
            ? `SÁBANA DE CALIFICACIONES · ${data.periodLabel} · GESTIÓN ${data.yearLabel}`
            : `SÁBANA DE CALIFICACIONES · RESUMEN ANUAL · GESTIÓN ${data.yearLabel}`}
        </Text>
      </View>

      <View style={styles.infoRow}>
        {[
          ['CURSO', data.classroom.title],
          ['NIVEL', data.classroom.level],
          ['TURNO', data.classroom.shift],
          ['ASESOR(A)', data.classroom.advisorName || 'Sin asignar'],
          ['ESTUDIANTES', String(data.students.length)],
        ].map(([l, v]) => (
          <View key={l} style={styles.infoItem}>
            <Text style={styles.infoLabel}>{l}:</Text>
            <Text style={styles.infoValue}>{v}</Text>
          </View>
        ))}
      </View>

      {data.isPartial ? (
        <Text style={styles.partialNote}>
          Sábana parcial: incluye únicamente las materias a cargo de {data.partialTeacherName || 'el docente emisor'}.
        </Text>
      ) : null}
    </View>
  );
}

function TableHead({ data, layout }: { data: GradeSheetData<any>; layout: ReturnType<typeof buildLayout> }) {
  const { dims, subjectWidth, colWidth, useFull } = layout;
  const showResult = data.kind === 'ANNUAL' && !data.isPartial;
  return (
    <View>
      <View style={styles.row}>
        <View style={[styles.cell, styles.th, { width: 20, height: useFull ? 26 : 38 }]}>
          <Text>N°</Text>
        </View>
        <View style={[styles.cell, styles.th, { width: 150, height: useFull ? 26 : 38 }]}>
          <Text>APELLIDOS Y NOMBRES</Text>
        </View>
        {data.subjects.map((s) => (
          <View key={s.id} style={[styles.cell, styles.th, { width: subjectWidth, height: useFull ? 26 : 38, paddingHorizontal: 2 }]}>
            <Text style={{ textAlign: 'center' }}>
              {s.name.length > (useFull ? 26 : 18) ? `${s.name.slice(0, useFull ? 24 : 16)}…` : s.name}
            </Text>
          </View>
        ))}
        <View style={[styles.cell, styles.th, { width: 34, height: useFull ? 26 : 38 }]}>
          <Text>PROM.</Text>
        </View>
        <View style={[styles.cell, styles.th, { width: VAL_W, height: useFull ? 26 : 38 }]}>
          <Text>VAL.</Text>
        </View>
        {showResult ? (
          <View style={[styles.cell, styles.th, { width: 62, height: useFull ? 26 : 38 }]}>
            <Text>RESULTADO</Text>
          </View>
        ) : null}
      </View>
      {useFull ? (
        <View style={styles.row}>
          <View style={[styles.cell, styles.thSub, { width: 20 }]} />
          <View style={[styles.cell, styles.thSub, { width: 150 }]} />
          {data.subjects.map((s) =>
            dims.map((d) => (
              <View key={`${s.id}-${d.label}`} style={[styles.cell, styles.thSub, { width: colWidth }]}>
                <Text>{d.label}</Text>
              </View>
            )),
          )}
          <View style={[styles.cell, styles.thSub, { width: 34 }]} />
          <View style={[styles.cell, styles.thSub, { width: VAL_W }]} />
          {showResult ? <View style={[styles.cell, styles.thSub, { width: 62 }]} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function TableRows({
  data,
  rows,
  offset,
  layout,
}: {
  data: GradeSheetData<any>;
  rows: SheetStudentRow<any>[];
  offset: number;
  layout: ReturnType<typeof buildLayout>;
}) {
  const { dims, colWidth } = layout;
  const showResult = data.kind === 'ANNUAL' && !data.isPartial;
  return (
    <View>
      {rows.map((r, i) => (
        <View key={`${r.fullName}-${offset + i}`} style={[styles.row, { backgroundColor: i % 2 ? SOFT : '#FFFFFF' }]} wrap={false}>
          <View style={[styles.cell, { width: 20, height: 17 }]}>
            <Text>{offset + i + 1}</Text>
          </View>
          <View style={[styles.cell, { width: 150, height: 17, alignItems: 'flex-start', paddingLeft: 3 }]}>
            <Text>{r.fullName.length > 38 ? `${r.fullName.slice(0, 37)}…` : r.fullName}</Text>
          </View>
          {data.subjects.map((s) =>
            dims.map((d) => {
              const v = d.pick(r.cells[s.id]);
              const isTotal = d.label === 'TOT' || d.label === 'PA';
              return (
                <View key={`${s.id}-${d.label}`} style={[styles.cell, { width: colWidth, height: 17 }]}>
                  <Text
                    style={{
                      fontFamily: isTotal ? 'Helvetica-Bold' : 'Helvetica',
                      color: isTotal ? scoreColor(v) : '#111827',
                    }}
                  >
                    {fmt(v)}
                  </Text>
                </View>
              );
            }),
          )}
          <View style={[styles.cell, { width: 34, height: 17 }]}>
            <Text style={{ fontFamily: 'Helvetica-Bold', color: scoreColor(r.generalAverage) }}>
              {fmt(r.generalAverage)}
            </Text>
          </View>
          <View style={[styles.cell, { width: VAL_W, height: 17 }]}>
            <Text style={{ fontFamily: 'Helvetica-Bold', color: scoreColor(r.generalAverage) }}>
              {qualitativeOf(r.generalAverage)?.code ?? ''}
            </Text>
          </View>
          {showResult ? (
            <View style={[styles.cell, { width: 62, height: 17 }]}>
              <Text
                style={{
                  fontSize: 6.5,
                  fontFamily: 'Helvetica-Bold',
                  color: r.result === 'APROBADO' ? '#067647' : r.result === 'OBSERVADO' ? RED : GRAY,
                }}
              >
                {r.result ?? ''}
              </Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Signatures({ data }: { data: GradeSheetData<any> }) {
  const first = data.isPartial
    ? { role: 'DOCENTE', name: data.partialTeacherName }
    : { role: 'ASESOR(A) DE CURSO', name: data.classroom.advisorName };
  return (
    <View style={styles.signatures} wrap={false}>
      <View style={styles.signBox}>
        <View style={styles.signLine}>
          <Text style={styles.signRole}>{first.role}</Text>
          <Text style={styles.signName}>{first.name || ' '}</Text>
        </View>
      </View>
      <View style={styles.sealBox}>
        <Text style={styles.sealText}>SELLO</Text>
      </View>
      <View style={styles.signBox}>
        <View style={styles.signLine}>
          <Text style={styles.signRole}>DIRECTOR(A)</Text>
          <Text style={styles.signName}>{data.institution.directorName || ' '}</Text>
        </View>
      </View>
    </View>
  );
}

function Legend({ data }: { data: GradeSheetData<any> }) {
  return (
    <Text style={{ marginTop: 6, fontSize: 6.5, color: GRAY }}>
      {data.kind === 'TRIMESTER'
        ? 'SER (máx. 10) · SABER (máx. 45) · HACER (máx. 40) · AUTOEVALUACIÓN (máx. 5) · TOT = nota definitiva del trimestre (incluye reforzamiento si corresponde). Las notas en rojo están por debajo de 51.'
        : '1T, 2T, 3T = nota definitiva de cada trimestre · PA = promedio anual de la materia · PROM. = promedio general. Las notas en rojo están por debajo de 51.'}
      {` · VAL. = valoración cualitativa del promedio: ${QUALITATIVE_LEGEND}.`}
    </Text>
  );
}

export function GradeSheetPdf({ data }: { data: GradeSheetData<any> }) {
  const layout = buildLayout(data);
  const pages = chunkStudents(data.students);
  let offset = 0;

  return (
    <Document
      title={`Sábana de calificaciones - ${data.classroom.title} - ${data.periodLabel}`}
      author={data.institution.name}
    >
      {pages.map((rows, pageIdx) => {
        const start = offset;
        offset += rows.length;
        const isLast = pageIdx === pages.length - 1;
        return (
          <Page key={pageIdx} size="A4" orientation="landscape" style={styles.page}>
            {data.isDraft ? <Text style={styles.watermark} fixed>BORRADOR</Text> : null}
            <Header data={data} />
            <View style={styles.tableWrap}>
              <TableHead data={data} layout={layout} />
              <TableRows data={data} rows={rows} offset={start} layout={layout} />
            </View>
            {isLast ? <Legend data={data} /> : null}
            {isLast ? <Signatures data={data} /> : null}
            <View style={styles.footer} fixed>
              <Text>
                Emitido por {data.emittedBy} el {data.emittedAt}
              </Text>
              <Text>{data.institution.name} · Documento generado por el sistema UECG</Text>
              <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
            </View>
          </Page>
        );
      })}
    </Document>
  );
}
