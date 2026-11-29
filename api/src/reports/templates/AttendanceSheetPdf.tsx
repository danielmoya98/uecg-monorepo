import React from 'react';
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from '@react-pdf/renderer';

/* ───────────────────────── Tipos de entrada ───────────────────────── */

export interface AttendanceSheetDay {
  key: string; // YYYY-MM-DD
  day: string; // "05"
  dow: string; // "L" "M" "X" "J" "V"
  holiday?: string | null;
}

export interface AttendanceSheetStudent {
  fullName: string;
  rude?: string | null;
  codes: Record<string, string>; // por key de día: P | L | A | F | J | - | FER
  present: number;
  late: number;
  absent: number;
  excused: number;
  percent: number | null;
}

export interface AttendanceSheetClassroom {
  title: string; // Primero "A"
  level: string;
  shift: string;
  advisorName?: string | null;
  scopeLabel?: string | null; // "Materias: Matemática, Física" (docente)
  days: AttendanceSheetDay[];
  students: AttendanceSheetStudent[];
}

export interface AttendanceSheetData {
  institution: {
    name: string;
    rueCode?: string | null;
    district?: string | null;
    municipality?: string | null;
    directorName?: string | null;
  };
  periodTitle: string; // "PLANILLA DE ASISTENCIA — MENSUAL"
  rangeLabel: string; // "Del 01/03/2026 al 31/03/2026"
  yearLabel: string;
  isPartial: boolean;
  partialTeacherName?: string;
  classrooms: AttendanceSheetClassroom[];
  emittedBy: string;
  emittedAt: string;
  logoPath?: string | null;
}

/* ───────────────────────── Estilos ───────────────────────── */

const NAVY = '#0B1F6B';
const LINE = '#C9CED8';
const SOFT = '#F2F4F8';
const GRAY = '#5B6475';

const CODE_STYLE: Record<string, { color: string; bg?: string }> = {
  P: { color: '#166534' },
  L: { color: '#92400E', bg: '#FEF3C7' },
  A: { color: '#9A3412', bg: '#FFEDD5' },
  F: { color: '#FFFFFF', bg: '#B42318' },
  J: { color: '#1D4ED8', bg: '#DBEAFE' },
  '-': { color: '#9CA3AF' },
  FER: { color: '#6B7280', bg: '#E5E7EB' },
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 26,
    paddingBottom: 40,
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
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 5, marginBottom: 5 },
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
  table: { borderWidth: 0.5, borderColor: LINE },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: LINE },
  trHead: { backgroundColor: SOFT, borderBottomWidth: 1, borderBottomColor: NAVY },
  cell: {
    borderRightWidth: 0.5,
    borderRightColor: LINE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2.5,
  },
  headTxt: { fontFamily: 'Helvetica-Bold', fontSize: 6.5, color: NAVY },
  name: { paddingLeft: 4, alignItems: 'flex-start' },
  signatures: {
    marginTop: 26,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  signBox: { width: 190, alignItems: 'center' },
  signLine: { width: '100%', borderTopWidth: 0.8, borderTopColor: '#111827', marginBottom: 2 },
  signLabel: { fontSize: 7, fontFamily: 'Helvetica-Bold' },
  signSub: { fontSize: 6.5, color: GRAY },
  selloBox: {
    width: 70,
    height: 70,
    borderWidth: 0.8,
    borderColor: LINE,
    borderStyle: 'dashed',
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 12 },
  legendChip: {
    width: 12,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 3,
  },
  footer: {
    position: 'absolute',
    bottom: 16,
    left: 28,
    right: 28,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 6.5,
    color: GRAY,
    borderTopWidth: 0.5,
    borderTopColor: LINE,
    paddingTop: 3,
  },
});

/* ───────────────────────── Componentes ───────────────────────── */

const W_NUM = 20;
const W_NAME = 158;
const W_TOT = 25;
const W_PCT = 32;

function dayWidth(count: number): number {
  const usable = 786 - W_NUM - W_NAME - W_TOT * 4 - W_PCT;
  return Math.max(12, Math.min(28, Math.floor(usable / Math.max(count, 1))));
}

function CodeCell({ code, w }: { code: string; w: number }) {
  const st = CODE_STYLE[code] ?? CODE_STYLE['-'];
  return (
    <View style={[styles.cell, { width: w, backgroundColor: st.bg }]}>
      <Text style={{ color: st.color, fontFamily: 'Helvetica-Bold', fontSize: code === 'FER' ? 5 : 7 }}>
        {code === '-' ? '·' : code}
      </Text>
    </View>
  );
}

function HeaderRow({ days, w }: { days: AttendanceSheetDay[]; w: number }) {
  return (
    <View style={[styles.tr, styles.trHead]} fixed>
      <View style={[styles.cell, { width: W_NUM }]}>
        <Text style={styles.headTxt}>N°</Text>
      </View>
      <View style={[styles.cell, styles.name, { width: W_NAME }]}>
        <Text style={styles.headTxt}>APELLIDOS Y NOMBRES</Text>
      </View>
      {days.map((d) => (
        <View
          key={d.key}
          style={[styles.cell, { width: w, backgroundColor: d.holiday ? '#E5E7EB' : undefined }]}
        >
          <Text style={styles.headTxt}>{d.day}</Text>
          <Text style={{ fontSize: 5.5, color: GRAY }}>{d.dow}</Text>
        </View>
      ))}
      {['P', 'A', 'F', 'J'].map((t) => (
        <View key={t} style={[styles.cell, { width: W_TOT }]}>
          <Text style={styles.headTxt}>{t === 'P' ? 'PRES' : t === 'A' ? 'ATR' : t === 'F' ? 'FALT' : 'LIC'}</Text>
        </View>
      ))}
      <View style={[styles.cell, { width: W_PCT, borderRightWidth: 0 }]}>
        <Text style={styles.headTxt}>% ASIST</Text>
      </View>
    </View>
  );
}

function ClassroomPages({
  data,
  c,
  pageCount,
}: {
  data: AttendanceSheetData;
  c: AttendanceSheetClassroom;
  pageCount: boolean;
}) {
  const w = dayWidth(c.days.length);
  const inst = data.institution;
  const meta = [inst.rueCode ? `RUE: ${inst.rueCode}` : null, inst.district, inst.municipality]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <Page size="A4" orientation="landscape" style={styles.page} wrap>
      <View style={styles.header}>
        {data.logoPath ? <Image src={data.logoPath} style={styles.logo} /> : <View style={styles.logo} />}
        <View style={styles.headerCenter}>
          <Text style={styles.country}>ESTADO PLURINACIONAL DE BOLIVIA · MINISTERIO DE EDUCACIÓN</Text>
          <Text style={styles.instName}>{inst.name.toUpperCase()}</Text>
          {meta ? <Text style={styles.instMeta}>{meta}</Text> : null}
        </View>
        <View style={{ width: 52 }} />
      </View>

      <View style={styles.titleBand}>
        <Text style={styles.titleText}>{data.periodTitle}</Text>
      </View>

      <View style={styles.infoRow}>
        {[
          ['CURSO:', c.title],
          ['NIVEL:', c.level],
          ['TURNO:', c.shift],
          ['GESTIÓN:', data.yearLabel],
          ['PERÍODO:', data.rangeLabel],
          ...(c.advisorName ? [['ASESOR:', c.advisorName]] : []),
        ].map(([l, v]) => (
          <View key={l} style={styles.infoItem}>
            <Text style={styles.infoLabel}>{l}</Text>
            <Text style={styles.infoValue}>{v}</Text>
          </View>
        ))}
      </View>

      {data.isPartial ? (
        <Text style={styles.partialNote}>
          Planilla del docente {data.partialTeacherName}: solo incluye los registros de asistencia de sus propias clases
          {c.scopeLabel ? ` (${c.scopeLabel})` : ''}.
        </Text>
      ) : null}

      <View style={styles.table}>
        <HeaderRow days={c.days} w={w} />
        {c.students.map((s, i) => (
          <View key={s.fullName + i} style={[styles.tr, i % 2 ? { backgroundColor: '#FAFBFD' } : {}]} wrap={false}>
            <View style={[styles.cell, { width: W_NUM }]}>
              <Text>{i + 1}</Text>
            </View>
            <View style={[styles.cell, styles.name, { width: W_NAME }]}>
              <Text>{s.fullName}</Text>
            </View>
            {c.days.map((d) => (
              <CodeCell key={d.key} code={d.holiday ? 'FER' : (s.codes[d.key] ?? '-')} w={w} />
            ))}
            <View style={[styles.cell, { width: W_TOT }]}><Text>{s.present}</Text></View>
            <View style={[styles.cell, { width: W_TOT }]}><Text>{s.late}</Text></View>
            <View style={[styles.cell, { width: W_TOT }]}><Text>{s.absent}</Text></View>
            <View style={[styles.cell, { width: W_TOT }]}><Text>{s.excused}</Text></View>
            <View style={[styles.cell, { width: W_PCT, borderRightWidth: 0 }]}>
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>
                {s.percent === null ? '—' : `${s.percent}%`}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.legend} wrap={false}>
        {[
          ['P', 'Presente'],
          ['L', 'Atraso'],
          ['A', 'Ausencia parcial'],
          ['F', 'Falta'],
          ['J', 'Licencia / justificado'],
          ['·', 'Sin registro'],
          ['FER', 'Feriado'],
        ].map(([code, label]) => {
          const st = CODE_STYLE[code === '·' ? '-' : code];
          return (
            <View key={code} style={styles.legendItem}>
              <View style={[styles.legendChip, { backgroundColor: st.bg }]}>
                <Text style={{ color: st.color, fontFamily: 'Helvetica-Bold', fontSize: 6 }}>{code}</Text>
              </View>
              <Text style={{ fontSize: 6.5, color: GRAY }}>{label}</Text>
            </View>
          );
        })}
        <Text style={{ fontSize: 6.5, color: GRAY }}>
          · El estado del día resume las clases registradas. % = (presentes + atrasos + licencias) / días con registro.
        </Text>
      </View>

      <View style={styles.signatures} wrap={false}>
        <View style={styles.signBox}>
          <View style={styles.signLine} />
          <Text style={styles.signLabel}>{data.isPartial ? data.partialTeacherName : (c.advisorName ?? 'Asesor / Docente')}</Text>
          <Text style={styles.signSub}>{data.isPartial ? 'Docente' : 'Asesor de curso'}</Text>
        </View>
        <View style={styles.selloBox}>
          <Text style={{ fontSize: 6, color: LINE }}>SELLO</Text>
        </View>
        <View style={styles.signBox}>
          <View style={styles.signLine} />
          <Text style={styles.signLabel}>{inst.directorName ?? 'Dirección'}</Text>
          <Text style={styles.signSub}>Director(a)</Text>
        </View>
      </View>

      <View style={styles.footer} fixed>
        <Text>
          Emitido por {data.emittedBy} · {data.emittedAt}
        </Text>
        <Text>{c.title}</Text>
        {pageCount ? (
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        ) : (
          <Text />
        )}
      </View>
    </Page>
  );
}

export function AttendanceSheetPdf({ data }: { data: AttendanceSheetData }) {
  return (
    <Document title={data.periodTitle} author={data.institution.name}>
      {data.classrooms.map((c) => (
        <ClassroomPages key={c.title + c.shift + c.level} data={data} c={c} pageCount />
      ))}
    </Document>
  );
}
