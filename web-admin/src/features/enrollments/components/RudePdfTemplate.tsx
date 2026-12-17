import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import type { EnrollmentDetails } from "../types/enrollments.types";
import {
  buildRudeModel,
  type RudeDate,
  type RudePrintGuardian,
} from "../lib/rude-pdf-model";
import {
  ABANDON_REASONS,
  DISABILITY_TYPES,
  FOREIGN_DOCUMENTS,
  NATIONS,
  TALENT_MODALITY_DIRECT,
  TALENT_MODALITY_INDIRECT,
  TALENT_SPECIFICS,
  WORK_TYPES,
  rudeText,
} from "@/features/students/lib/rude-catalog";

/**
 * Formulario RUDE — réplica del modelo oficial (R.M. N° 0684/2025), autocompletado
 * con el expediente del estudiante. Anverso, reverso y página de ayuda.
 */

const INK = "#000";
const SHADE = "#d9d9d9";
const CELL_W = 9;
const CELL_H = 10;

const st = StyleSheet.create({
  page: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    fontFamily: "Helvetica",
    fontSize: 5.6,
    color: INK,
  },
  row: { flexDirection: "row" },
  center: { alignItems: "center" },
  bold: { fontFamily: "Helvetica-Bold" },
  frame: {
    border: `0.75pt solid ${INK}`,
    borderRadius: 4,
    padding: 2.5,
    marginBottom: 2,
  },
  sectionTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.4,
    marginBottom: 1.5,
    marginTop: 1,
  },
  q: { fontFamily: "Helvetica-Bold", fontSize: 6, marginBottom: 1.5 },
  small: { fontSize: 4.8 },
  cellRow: {
    flexDirection: "row",
    borderTop: `0.5pt solid ${INK}`,
    borderBottom: `0.5pt solid ${INK}`,
    borderLeft: `0.5pt solid ${INK}`,
  },
  cell: {
    width: CELL_W,
    height: CELL_H,
    borderRight: `0.5pt solid ${INK}`,
    alignItems: "center",
    justifyContent: "center",
  },
  cellText: { fontFamily: "Helvetica-Bold", fontSize: 6.6, lineHeight: 1 },
  box: {
    width: 8,
    height: 8,
    border: `0.6pt solid ${INK}`,
    alignItems: "center",
    justifyContent: "center",
  },
  mark: { fontFamily: "Helvetica-Bold", fontSize: 6.6, lineHeight: 1 },
  line: {
    borderBottom: `0.5pt solid ${INK}`,
    minHeight: 8,
    justifyContent: "flex-end",
    paddingHorizontal: 2,
  },
  lineText: { fontFamily: "Helvetica-Bold", fontSize: 6.4 },
});

// ─────────────────────────────────────────────────────────────────────────────
// Primitivas
// ─────────────────────────────────────────────────────────────────────────────

/** Un cuadro por carácter, desde el primer cuadro y de izquierda a derecha. */
function Cells({
  value,
  n,
  shade,
  w = CELL_W,
}: {
  value?: string;
  n: number;
  shade?: boolean;
  w?: number;
}) {
  const chars = Array.from(value ?? "").slice(0, n);
  return (
    <View style={st.cellRow}>
      {Array.from({ length: n }, (_, i) => (
        <View
          key={i}
          style={[
            st.cell,
            { width: w },
            shade ? { backgroundColor: SHADE } : {},
          ]}
        >
          <Text style={st.cellText}>
            {chars[i] && chars[i] !== " " ? chars[i] : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Box({ on }: { on?: boolean | null }) {
  return (
    <View style={st.box}>{on ? <Text style={st.mark}>X</Text> : null}</View>
  );
}

/** Opción con su casilla a la derecha del rótulo, como en el formulario. */
function Opt({
  label,
  on,
  style,
  labelWidth,
}: {
  label: string;
  on?: boolean | null;
  style?: Style;
  labelWidth?: number;
}) {
  return (
    <View
      style={[
        st.row,
        st.center,
        { marginRight: 5, marginBottom: 1 },
        style ?? {},
      ]}
    >
      <Text
        style={[
          { marginRight: 2 },
          labelWidth ? { width: labelWidth, textAlign: "right" } : {},
        ]}
      >
        {label}
      </Text>
      <Box on={on} />
    </View>
  );
}

function Label({
  children,
  width,
  style,
}: {
  children: string;
  width: number;
  style?: Style;
}) {
  return (
    <Text style={[{ width, textAlign: "right", paddingRight: 3 }, style ?? {}]}>
      {children}
    </Text>
  );
}

function LabeledCells({
  label,
  labelWidth,
  value,
  n,
}: {
  label: string;
  labelWidth: number;
  value?: string;
  n: number;
}) {
  return (
    <View style={[st.row, st.center, { marginBottom: 1 }]}>
      <Label width={labelWidth}>{label}</Label>
      <Cells value={value} n={n} />
    </View>
  );
}

function DateCells({
  date,
  caption = true,
}: {
  date: RudeDate;
  caption?: boolean;
}) {
  return (
    <View>
      <View style={st.row}>
        <Cells value={date.day} n={2} />
        <View style={{ width: 4 }} />
        <Cells value={date.month} n={2} />
        <View style={{ width: 4 }} />
        <Cells value={date.year} n={4} />
      </View>
      {caption && (
        <View style={[st.row, st.small]}>
          <Text style={{ width: 22, textAlign: "center" }}>Día</Text>
          <Text style={{ width: 22, textAlign: "center" }}>Mes</Text>
          <Text style={{ width: 36, textAlign: "center" }}>Año</Text>
        </View>
      )}
    </View>
  );
}

function Line({ value, style }: { value?: string | null; style?: Style }) {
  return (
    <View style={[st.line, style ?? {}]}>
      <Text style={st.lineText}>{rudeText(value)}</Text>
    </View>
  );
}

const has = (list: string[] | undefined | null, value: string) =>
  !!list?.includes(value);

// ─────────────────────────────────────────────────────────────────────────────
// Bloques de padre / madre / tutor
// ─────────────────────────────────────────────────────────────────────────────

const GL = 86; // ancho de los rótulos del bloque
const GN = 19; // cuadros por nombre

function GuardianCiRow({ g }: { g: RudePrintGuardian }) {
  return (
    <View style={[st.row, { alignItems: "flex-end", marginBottom: 1.5 }]}>
      <Label width={GL}>(**)Cédula de Identidad o DNI</Label>
      <Cells value={g.ci} n={12} />
      <View style={{ width: 3 }} />
      <View>
        <Text style={[st.small, { textAlign: "center" }]}>Complemento</Text>
        <Cells value={g.complement} n={2} />
      </View>
      <View style={{ width: 2 }} />
      <View>
        <Text style={[st.small, { textAlign: "center" }]}>Expedido</Text>
        <Cells value={g.expedition} n={2} />
      </View>
    </View>
  );
}

function GuardianBlock({
  title,
  g,
  kind,
}: {
  title: string;
  g: RudePrintGuardian;
  kind: "parent" | "tutor" | "extra";
}) {
  return (
    <View style={[st.frame, { flex: 1, marginBottom: 0 }]}>
      <Text style={st.q}>{title}</Text>
      <GuardianCiRow g={g} />
      <LabeledCells
        label="Apellido Paterno"
        labelWidth={GL}
        value={g.lastNamePaterno}
        n={GN}
      />
      <LabeledCells
        label="Apellido Materno"
        labelWidth={GL}
        value={g.lastNameMaterno}
        n={GN}
      />
      <LabeledCells
        label="Nombres (s)"
        labelWidth={GL}
        value={g.names}
        n={GN}
      />
      {kind === "extra" ? (
        <>
          <View style={[st.row, st.center, { marginBottom: 2 }]}>
            <Label width={GL}>Cargo actual</Label>
            <Line value={g.jobTitle} style={{ flex: 1 }} />
          </View>
          <View style={[st.row, st.center, { marginBottom: 4 }]}>
            <Label width={GL}>Nombre de la Institución</Label>
            <Line value={g.institution} style={{ flex: 1 }} />
          </View>
          <View style={[st.row, { alignItems: "flex-start" }]}>
            <Label width={GL}>Fecha de registro:</Label>
            <DateCells date={g.registeredAt} />
          </View>
        </>
      ) : (
        <>
          <View style={[st.row, st.center, { marginBottom: 2 }]}>
            <Label width={GL}>Idioma que habla frecuentemente</Label>
            <Line value={g.language} style={{ flex: 1 }} />
          </View>
          <View style={[st.row, st.center, { marginBottom: 2 }]}>
            <Label width={GL}>Ocupación laboral actual</Label>
            <Line value={g.occupation} style={{ flex: 1 }} />
          </View>
          <View style={[st.row, st.center, { marginBottom: 2 }]}>
            <Label width={GL}>Mayor grado de instrucción alcanzado</Label>
            <Line value={g.educationLevel} style={{ flex: 1 }} />
          </View>
          {kind === "tutor" && (
            <View style={[st.row, st.center, { marginBottom: 2 }]}>
              <Label width={GL}>
                ¿Cuál es su parentesco con el estudiante?
              </Label>
              <Line value={g.kinship} style={{ flex: 1 }} />
            </View>
          )}
          <View style={[st.row, { alignItems: "flex-start" }]}>
            <Label width={GL}>Fecha de nacimiento</Label>
            <DateCells date={g.birthDate} />
          </View>
        </>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Plantilla
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  data: EnrollmentDetails | null;
}

export default function RudePdfTemplate({ data }: Props) {
  if (!data)
    return (
      <Document>
        <Page>
          <Text>Error cargando datos</Text>
        </Page>
      </Document>
    );

  const stu = buildRudeModel(data).student;
  return (
    <Document
      title={`RUDE ${stu.lastNamePaterno} ${stu.names}`.trim()}
      author="Unidad Educativa"
    >
      <RudePages data={data} />
    </Document>
  );
}

/**
 * Varios formularios RUDE en un solo PDF (exportación masiva desde Población
 * escolar): cada estudiante ocupa sus 3 hojas, una a continuación de otra.
 */
export function RudeBatchPdfTemplate({ items }: { items: EnrollmentDetails[] }) {
  return (
    <Document title={`RUDE - ${items.length} estudiantes`} author="Unidad Educativa">
      {items.map((d) => (
        <RudePages key={d.id} data={d} />
      ))}
    </Document>
  );
}

/** Las 3 hojas del formulario RUDE de un estudiante (anverso, reverso y ayuda). */
function RudePages({ data }: { data: EnrollmentDetails }) {
  const m = buildRudeModel(data);
  const s = m.studentRaw;
  const r = m.rude;
  const stu = m.student;
  const disabilityCols = DISABILITY_TYPES;
  const isTalentType = (t: string) =>
    s.hasExtraordinaryTalent && s.talentType === t;
  const iq = rudeText(s.talentIQ);
  const anyOf = (list: { value: string }[]) =>
    list.some((o) => has(s.talentModality, o.value));
  const months = [
    "ENE",
    "FEB",
    "MAR",
    "ABR",
    "MAY",
    "JUN",
    "JUL",
    "AGO",
    "SEP",
    "OCT",
    "NOV",
    "DIC",
  ];
  const worked = r.didWork === "SI";

  return (
    <>
      {/* ═════════════════════════════ ANVERSO ═════════════════════════════ */}
      <Page size="A4" style={st.page}>
        {/* Las secciones se reparten en la hoja, como en el formulario impreso. */}
        <View style={{ flex: 1, justifyContent: "space-between" }}>
          <View>
            {/* Cabecera */}
            <View style={[st.row, { marginBottom: 3 }]}>
              <View style={{ width: 60 }} />
              <View style={{ flex: 1, alignItems: "center" }}>
                <Text style={{ fontSize: 9 }}>
                  FORMULARIO DE INSCRIPCIÓN/ACTUALIZACIÓN
                </Text>
                <Text style={[st.bold, { fontSize: 10.5 }]}>
                  REGISTRO ÚNICO DE ESTUDIANTES
                </Text>
                <Text style={[st.bold, { fontSize: 5.6 }]}>
                  Resolución Ministerial N° 0684/2025
                </Text>
                <Text
                  style={{ fontSize: 5.4, textAlign: "center", marginTop: 1 }}
                >
                  LA INFORMACION RECABADA POR EL RUDE ES CONSIDERADA COMO UNA
                  DECLARACION JURADA, MISMA QUE SERA UTILIZADA UNICA Y
                </Text>
                <Text style={{ fontSize: 5.4, textAlign: "center" }}>
                  EXCLUSIVAMENTE PARA FINES DE DISEÑO Y EJECUCIÓN DE POLÍTICAS
                  PÚBLICAS EDUCATIVAS Y SOCIALES
                </Text>
              </View>
              <View style={{ width: 60 }} />
            </View>
            <Text style={[st.bold, { fontSize: 7 }]}>
              Importante: El formulario debe ser llenado por el padre, madre o
              tutor(a), considerando lo siguiente:
            </Text>
            <View style={{ marginLeft: 40, marginBottom: 2 }}>
              <Text style={st.bold}>
                (*) Estos campos serán llenados por la Unidad Educativa
              </Text>
              <Text style={st.bold}>
                (**) Estos campos requieren la presentación obligatoria del
                documento al que se hace referencia
              </Text>
              <Text style={st.bold}>
                (•) En el reverso del Formulario se incluyen aclaraciones de
                ayuda para el llenado de estos campos
              </Text>
            </View>
          </View>
          {/* I */}
          <View style={[st.row, { alignItems: "center", marginBottom: 2 }]}>
            <Text style={[st.sectionTitle, { flex: 1 }]}>
              I. DATOS DE LA UNIDAD EDUCATIVA
            </Text>
            <View
              style={[
                st.frame,
                st.row,
                st.center,
                { marginBottom: 0, paddingVertical: 2 },
              ]}
            >
              <Text style={[st.bold, { marginRight: 6 }]}>
                (**) CÓDIGO SIE DE LA UNIDAD EDUCATIVA
              </Text>
              <Cells value={m.sieCode} n={8} />
            </View>
          </View>

          <View>
            {/* II */}
            <Text style={st.sectionTitle}>II. DATOS DE LA O EL ESTUDIANTE</Text>
            <View style={st.frame}>
              <View style={st.row}>
                {/* Columna izquierda */}
                <View style={{ width: 318 }}>
                  <Text style={st.q}>(•) 2.1 APELLIDO(S) Y NOMBRE(S)</Text>
                  <LabeledCells
                    label="Apellido Paterno"
                    labelWidth={58}
                    value={stu.lastNamePaterno}
                    n={28}
                  />
                  <LabeledCells
                    label="Apellido Materno"
                    labelWidth={58}
                    value={stu.lastNameMaterno}
                    n={28}
                  />
                  <LabeledCells
                    label="Nombre(s)"
                    labelWidth={58}
                    value={stu.names}
                    n={28}
                  />

                  <Text style={[st.q, { marginTop: 2 }]}>
                    2.2 LUGAR DE NACIMIENTO
                  </Text>
                  <View style={st.row}>
                    <LabeledCells
                      label="País"
                      labelWidth={30}
                      value={stu.birthCountry}
                      n={13}
                    />
                    <LabeledCells
                      label="Depto."
                      labelWidth={30}
                      value={stu.birthDepartment}
                      n={14}
                    />
                  </View>
                  <View style={st.row}>
                    <LabeledCells
                      label="Provincia"
                      labelWidth={30}
                      value={stu.birthProvince}
                      n={13}
                    />
                    <LabeledCells
                      label="Localidad"
                      labelWidth={30}
                      value={stu.birthLocality}
                      n={14}
                    />
                  </View>

                  <View style={[st.row, { marginTop: 2 }]}>
                    <View style={{ width: 176 }}>
                      <Text style={st.q}>
                        (**) 2.3 CERTIFICADO DE NACIMIENTO
                      </Text>
                      <View style={st.row}>
                        {[
                          ["Oficialía N°", stu.certOficialia],
                          ["Libro N°", stu.certLibro],
                          ["Partida N°", stu.certPartida],
                          ["Folio N°", stu.certFolio],
                        ].map(([label, value]) => (
                          <View
                            key={label}
                            style={{ marginRight: 4, alignItems: "center" }}
                          >
                            <Cells value={value} n={4} />
                            <Text style={st.small}>{label}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                    <View>
                      <Text style={st.q}>2.4 FECHA DE NACIMIENTO</Text>
                      <DateCells date={stu.birthDate} />
                    </View>
                  </View>

                  <Text style={[st.q, { marginTop: 2 }]}>
                    (•) 2.5 DOCUMENTO DE IDENTIFICACIÓN (para nacionales)
                  </Text>
                  <View style={[st.row, { alignItems: "flex-end" }]}>
                    <View>
                      <Text style={st.small}>Nro. Cédula de Identidad</Text>
                      <Cells value={stu.ci} n={12} />
                    </View>
                    <View style={{ width: 6 }} />
                    <View style={{ alignItems: "center" }}>
                      <Text style={st.small}>Complemento</Text>
                      <Cells value={stu.complement} n={2} />
                    </View>
                    <View style={{ width: 4 }} />
                    <View style={{ alignItems: "center" }}>
                      <Text style={st.small}>Expedido</Text>
                      <Cells value={stu.expedition} n={2} />
                    </View>
                  </View>
                </View>

                {/* Columna derecha */}
                <View style={{ flex: 1, paddingLeft: 6 }}>
                  <Text style={st.q}>
                    (•) 2.5.1 SOLO PARA EXTRANJEROS: TIPO DE DOCUMENTO
                    PRESENTADO PARA LA INSCRIPCIÓN
                  </Text>
                  <View style={[st.row, { flexWrap: "wrap" }]}>
                    {FOREIGN_DOCUMENTS.map((d) => (
                      <Opt
                        key={d.value}
                        label={d.label}
                        on={stu.foreignDocType === d.value}
                        style={{
                          width: "50%",
                          justifyContent: "flex-end",
                          marginRight: 0,
                        }}
                      />
                    ))}
                  </View>
                  <Text style={[st.q, { marginTop: 2, marginBottom: 0 }]}>
                    (**) 2.5.2 CÓDIGO DEL DOCUMENTO PRESENTADO
                  </Text>
                  <Text style={[st.small, st.bold, { marginBottom: 1 }]}>
                    (Solo para extranjeros) - Adjunte fotocopia del documento
                  </Text>
                  <Cells value={stu.foreignDocCode} n={20} w={10.5} />

                  <Text style={[st.q, { marginTop: 4 }]}>
                    (*) 2.6 CÓDIGO RUDE (Código automático generado por el
                    Sistema)
                  </Text>
                  <Cells value={stu.rudeCode} n={20} w={10.5} shade />

                  <Text style={[st.q, { marginTop: 4 }]}>2.7 SEXO</Text>
                  <View style={st.row}>
                    <Opt
                      label="Masculino"
                      on={stu.gender === "MASCULINO"}
                      style={{ marginRight: 20 }}
                    />
                    <Opt label="Femenino" on={stu.gender === "FEMENINO"} />
                  </View>
                </View>
              </View>
            </View>
          </View>
          {/* 2.8 */}
          <View style={st.frame}>
            <View style={[st.row, st.center]}>
              <Text style={[st.q, { flex: 1 }]}>
                2.8 ¿EL/LA ESTUDIANTE PRESENTA ALGUNA DISCAPACIDAD?
              </Text>
              <Opt
                label="Sí (Pase a 2.8.1)"
                on={s.hasDisability}
                style={{ marginRight: 16 }}
              />
              <Opt
                label="No (Pase a 2.9)"
                on={!s.hasDisability}
                style={{ marginRight: 60 }}
              />
            </View>
            <View style={[st.row, st.center, { marginBottom: 2 }]}>
              <Text style={[st.q, { marginBottom: 0, width: 150 }]}>
                (•) (**) 2.8.1 CARNET DE DISCAPACIDAD:
              </Text>
              <Opt
                label="CODEPEDIS"
                on={s.hasDisability && s.disabilityRegistry === "CODEPEDIS"}
                style={{ marginRight: 20 }}
              />
              <Opt
                label="IBC"
                on={s.hasDisability && s.disabilityRegistry === "IBC"}
                style={{ marginRight: 20 }}
              />
              <Text style={{ marginRight: 3 }}>N°</Text>
              <Cells
                value={s.hasDisability ? rudeText(s.disabilityCode) : ""}
                n={18}
              />
            </View>
            <Text style={st.q}>(**) 2.8.2 TIPOS Y GRADOS DE DISCAPACIDAD:</Text>
            <Text style={[st.small, { marginBottom: 2 }]}>
              A continuación, identifique el tipo y marque el grado de
              discapacidad indicado en el Carnet de Discapacidad del estudiante.
              Si el estudiante no posee un Carnet de Discapacidad, no marque
              ninguna de las casillas y pase a la pregunta 2.9.
            </Text>
            <View
              style={[
                st.row,
                { border: `0.5pt solid ${INK}`, padding: 2, marginBottom: 2 },
              ]}
            >
              {disabilityCols.map((t) => {
                const isType = s.hasDisability && s.disabilityType === t.value;
                return (
                  <View key={t.value} style={{ flex: 1, paddingHorizontal: 3 }}>
                    <View
                      style={[
                        st.row,
                        st.center,
                        { justifyContent: "space-between", marginBottom: 2 },
                      ]}
                    >
                      <Text style={st.bold}>
                        {rudeText(t.label).replace(/-/g, "-")}
                      </Text>
                      <Box on={isType} />
                    </View>
                    {t.degrees.map((d) => (
                      <Opt
                        key={d.value}
                        label={d.label}
                        on={isType && s.disabilityDegree === d.value}
                        style={{ justifyContent: "flex-end", marginRight: 6 }}
                      />
                    ))}
                  </View>
                );
              })}
            </View>
            <View style={[st.row, st.center]}>
              <Text style={[st.q, { marginBottom: 0, width: 200 }]}>
                2.8.3 LA DISCAPACIDAD DE LA O EL ESTUDIANTE ES:
              </Text>
              <Opt
                label="De nacimiento"
                on={s.hasDisability && s.disabilityOrigin === "DE_NACIMIENTO"}
                style={{ marginRight: 16 }}
              />
              <Opt
                label="Adquirida"
                on={s.hasDisability && s.disabilityOrigin === "ADQUIRIDA"}
              />
            </View>
          </View>

          {/* 2.9 */}
          <View style={st.frame}>
            <View style={[st.row]}>
              <Text style={[st.q, { flex: 1 }]}>
                (**) 2.9 ¿EL/LA ESTUDIANTE TIENE UN DIAGNÓSTICO DE TRASTORNO DEL
                ESPECTRO AUTISTA (TEA) RESPALDADO POR UN INFORME MÉDICO EMITIDO
                POR UN PROFESIONAL DE SALUD AUTORIZADO?
              </Text>
            </View>
            <View style={[st.row, { justifyContent: "center" }]}>
              <Opt
                label="Sí (Pase a 2.9.1)"
                on={s.hasAutism}
                style={{ marginRight: 16 }}
              />
              <Opt label="No (Pase a 2.10)" on={!s.hasAutism} />
            </View>
            <View style={[st.row, st.center]}>
              <Text style={[st.q, { marginBottom: 0, width: 230 }]}>
                2.9.1 MARQUE EL TIPO DE TRASTORNO DEL ESPECTRO AUTISTA:
              </Text>
              {["TIPO_1", "TIPO_2", "TIPO_3"].map((t, i) => (
                <Opt
                  key={t}
                  label={`Tipo ${i + 1}`}
                  on={s.hasAutism && s.autismType === t}
                  style={{ marginRight: 20 }}
                />
              ))}
            </View>
          </View>

          {/* 2.10 */}
          <View style={st.frame}>
            <Text style={st.q}>
              (**) 2.10 ¿EL/LA ESTUDIANTE PRESENTA DIFICULTADES EN EL
              APRENDIZAJE?
            </Text>
            <View style={[st.row, { justifyContent: "center" }]}>
              {[
                ["DIAGNOSTICO", "Sí (Con diagnóstico)"],
                ["INFORME", "Sí (Con informe pedagógico)"],
                ["SIN_DIAGNOSTICO", "Sí (Sin diagnóstico)"],
                ["NO", "No (Pase a 2.11)"],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={(s.learningDisabilityStatus ?? "NO") === v}
                  style={{ marginRight: 22 }}
                />
              ))}
            </View>
            <Text style={st.q}>
              2.10.1 ESPECIFIQUE EL TIPO DE DIFICULTADES EN EL APRENDIZAJE QUE
              TIENE EL/LA ESTUDIANTE (puede marcar más de una opción):
            </Text>
            <View style={[st.row, { justifyContent: "center" }]}>
              {[
                ["LECTURA_ESCRITURA", "Lectura y escritura"],
                ["RAZONAMIENTO", "Razonamiento verbal y lógico"],
                ["CALCULO", "Cálculo matemático"],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={has(s.learningDisabilityTypes, v)}
                  style={{ marginRight: 30 }}
                />
              ))}
            </View>
            <Text style={st.q}>
              2.10.2 ESPECIFIQUE EL LUGAR DONDE EL/LA ESTUDIANTE RECIBE APOYO
              EDUCATIVO (Puede marcar más de una opción):
            </Text>
            <View style={[st.row, st.center]}>
              <Opt
                label="En la Unidad Educativa"
                on={has(s.learningSupportLocation, "UNIDAD_EDUCATIVA")}
              />
              <Opt
                label="Centro de Educación Especial"
                on={has(s.learningSupportLocation, "CENTRO_ESPECIAL")}
              />
              <Opt
                label="Otra institución"
                on={has(s.learningSupportLocation, "OTRA")}
              />
              <Text style={[st.small, { marginRight: 2 }]}>especifique:</Text>
              <Line
                value={
                  has(s.learningSupportLocation, "OTRA")
                    ? s.learningSupportOther
                    : ""
                }
                style={{ flex: 1, marginRight: 6 }}
              />
              <Opt
                label="No recibe apoyo"
                on={has(s.learningSupportLocation, "NINGUNO")}
                style={{ marginRight: 0 }}
              />
            </View>
          </View>

          {/* 2.11 */}
          <View style={st.frame}>
            <Text style={st.q}>
              (**) 2.11 ¿EL/LA ESTUDIANTE CUENTA CON UN INFORME PSICOPEDAGÓGICO
              INTEGRAL QUE ACREDITE TALENTO EXTRAORDINARIO?
            </Text>
            <View style={[st.row, { justifyContent: "center" }]}>
              <Opt
                label="Sí (Pase a 2.11.1)"
                on={s.hasExtraordinaryTalent}
                style={{ marginRight: 16 }}
              />
              <Opt label="No (Pase a III.)" on={!s.hasExtraordinaryTalent} />
            </View>
            <Text style={st.q}>
              2.11.1 ¿QUÉ TIPO DE TALENTO EXTRAORDINARIO PRESENTA EL/LA
              ESTUDIANTE? (Marque el tipo de talento extraordinario y complete
              la información requerida)
            </Text>
            <View style={[st.row, { marginBottom: 2 }]}>
              <View style={{ width: 100, alignItems: "center" }}>
                <Opt
                  label="Talento Extraordinario General"
                  on={isTalentType("GENERAL")}
                />
                <Text style={[st.bold, { marginVertical: 1 }]}>
                  Coeficiente intelectual
                </Text>
                <Cells value={isTalentType("GENERAL") ? iq : ""} n={3} />
              </View>
              <View
                style={{
                  flex: 1,
                  alignItems: "center",
                  borderLeft: `0.5pt solid ${INK}`,
                  borderRight: `0.5pt solid ${INK}`,
                }}
              >
                <Opt
                  label="Talento Extraordinario Específico"
                  on={isTalentType("ESPECIFICO")}
                />
                <View style={[st.row, { marginTop: 1 }]}>
                  {TALENT_SPECIFICS.map((t) => (
                    <View
                      key={t.value}
                      style={{ alignItems: "center", marginHorizontal: 4 }}
                    >
                      <Text style={{ marginBottom: 1 }}>{t.label}</Text>
                      <Box
                        on={
                          isTalentType("ESPECIFICO") &&
                          has(s.talentSpecifics, t.value)
                        }
                      />
                    </View>
                  ))}
                  <View style={{ alignItems: "center", marginHorizontal: 4 }}>
                    <Text style={{ marginBottom: 1 }}>
                      Coeficiente intelectual
                    </Text>
                    <Cells value={isTalentType("ESPECIFICO") ? iq : ""} n={3} />
                  </View>
                </View>
              </View>
              <View style={{ width: 110, alignItems: "center" }}>
                <Opt
                  label="Talento de doble excepcionalidad"
                  on={isTalentType("DOBLE_EXCEPCIONALIDAD")}
                />
                <Text style={[st.bold, { marginVertical: 1 }]}>
                  Coeficiente intelectual
                </Text>
                <Cells
                  value={isTalentType("DOBLE_EXCEPCIONALIDAD") ? iq : ""}
                  n={3}
                />
              </View>
            </View>
            <Text style={st.q}>
              2.11.2 ¿EN QUÉ TIPO DE MODALIDAD EDUCATIVA ES ATENDIDO/A EL/LA
              ESTUDIANTE POR EL CENTRO DE EDUCACIÓN ESPECIAL? (Marque el tipo de
              modalidad y complete la información requerida):
            </Text>
            <View style={st.row}>
              {[
                { title: "Modalidad directa", items: TALENT_MODALITY_DIRECT },
                {
                  title: "Modalidad indirecta",
                  items: TALENT_MODALITY_INDIRECT,
                },
              ].map((group, gi) => (
                <View
                  key={group.title}
                  style={[
                    { flex: 1, border: `0.5pt solid ${INK}`, padding: 2 },
                    gi === 0 ? { marginRight: 8 } : {},
                  ]}
                >
                  <View
                    style={[
                      st.row,
                      { justifyContent: "center", marginBottom: 1 },
                    ]}
                  >
                    <Opt
                      label={group.title}
                      on={s.hasExtraordinaryTalent && anyOf(group.items)}
                    />
                  </View>
                  <View style={[st.row, { justifyContent: "space-around" }]}>
                    {group.items.map((o) => (
                      <View key={o.value} style={{ alignItems: "center" }}>
                        <Text style={{ marginBottom: 1 }}>{o.label}</Text>
                        <Box
                          on={
                            s.hasExtraordinaryTalent &&
                            has(s.talentModality, o.value)
                          }
                        />
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View>
            {/* III */}
            <Text style={st.sectionTitle}>
              III. DIRECCIÓN ACTUAL DE LA O EL ESTUDIANTE (Información para uso
              exclusivo de la Unidad Educativa)
            </Text>
            <View style={st.frame}>
              {[
                ["Departamento", r.department],
                ["Provincia", r.province],
                ["Sección/Municipio", r.municipality],
                ["Localidad/Comunidad", r.locality],
                ["Zona/Villa", r.zone],
                ["Avenida/Calle", r.street],
              ].map(([label, value]) => (
                <LabeledCells
                  key={label}
                  label={label as string}
                  labelWidth={70}
                  value={rudeText(value)}
                  n={52}
                />
              ))}
              <View style={[st.row, st.center]}>
                <LabeledCells
                  label="Nº vivienda"
                  labelWidth={70}
                  value={rudeText(r.houseNumber)}
                  n={8}
                />
                <View style={{ width: 70 }} />
                <LabeledCells
                  label="Teléfono fijo"
                  labelWidth={50}
                  value={rudeText(r.phone)}
                  n={10}
                />
                <View style={{ width: 20 }} />
                <LabeledCells
                  label="Celular de contacto"
                  labelWidth={70}
                  value={rudeText(r.cellphone)}
                  n={10}
                />
              </View>
            </View>
            <Text
              style={[
                st.bold,
                { fontSize: 7.5, textAlign: "right", marginTop: 2 },
              ]}
            >
              CONTINÚA AL REVERSO »
            </Text>
          </View>
        </View>
      </Page>

      {/* ═════════════════════════════ REVERSO ═════════════════════════════ */}
      <Page size="A4" style={[st.page, { paddingVertical: 12 }]}>
        <Text style={st.sectionTitle}>
          IV. ASPECTOS SOCIOECONÓMICOS DE LA O EL ESTUDIANTE
        </Text>
        <View style={st.row}>
          {/* 4.1 */}
          <View style={{ flex: 1, marginRight: 4 }}>
            <Text style={[st.bold, { marginBottom: 1 }]}>
              4.1 IDIOMA Y AUTOIDENTIFICACIÓN CULTURAL DE LA O EL ESTUDIANTE
            </Text>
            <View style={[st.frame, st.row]}>
              <View style={{ width: 70, marginRight: 4 }}>
                <Text style={st.q}>
                  (•) 4.1.1 ¿Cuál es el idioma en el que aprendió a hablar en su
                  niñez?
                </Text>
                <Line
                  value={r.nativeLanguage}
                  style={{
                    border: `0.5pt solid ${INK}`,
                    minHeight: 11,
                    marginBottom: 3,
                  }}
                />
                <Text style={st.q}>
                  (•) 4.1.2 ¿Qué idioma(s) habla frecuentemente?
                </Text>
                {m.languages.map((l, i) => (
                  <View
                    key={i}
                    style={[st.row, st.center, { marginBottom: 2 }]}
                  >
                    <Text style={{ width: 8 }}>{i + 1}º</Text>
                    <Line
                      value={l}
                      style={{ flex: 1, border: `0.5pt solid ${INK}` }}
                    />
                  </View>
                ))}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.q}>
                  (•) 4.1.3 ¿Con cuál de las Naciones y Pueblos Indígena
                  Originario Campesinos o Afroboliviano se autoidentifica?
                  (Marque solo una opción)
                </Text>
                <View style={[st.row, { flexWrap: "wrap" }]}>
                  {NATIONS.map((n) => (
                    <Opt
                      key={n.value}
                      label={n.label}
                      on={
                        rudeText(r.culturalIdentity) === n.value ||
                        (n.value === "NINGUNO" && !r.culturalIdentity)
                      }
                      style={{
                        width: "25%",
                        justifyContent: "flex-end",
                        marginRight: 0,
                        marginBottom: 1,
                      }}
                    />
                  ))}
                </View>
              </View>
            </View>
          </View>
          {/* 4.2 */}
          <View style={{ width: 170 }}>
            <Text style={[st.bold, { marginBottom: 1 }]}>
              4.2 SALUD DE LA O EL ESTUDIANTE
            </Text>
            <View style={st.frame}>
              <View style={st.row}>
                <Text style={[st.q, { flex: 1 }]}>
                  4.2.1 ¿Existe algún Centro de Salud/Posta/Hospital en su
                  comunidad/barrio/zona?
                </Text>
                <View>
                  <Opt
                    label="Sí"
                    on={r.nearestHealthCenter === true}
                    style={{ marginRight: 0 }}
                  />
                  <Opt
                    label="No"
                    on={r.nearestHealthCenter === false}
                    style={{ marginRight: 0 }}
                  />
                </View>
              </View>
              <Text style={st.q}>
                4.2.2 El año pasado, por problemas de salud, ¿acudió o se
                atendió en...(Puede marcar más de una)
              </Text>
              {[
                ["SUS", "1.- Sistema Único de Salud (SUS)"],
                ["OTRA_CAJA", "2.- Otra caja o seguro de salud"],
                ["PUBLICO", "3.- Establecimientos de salud públicos"],
                ["PRIVADO", "4.- Establecimientos de salud privados"],
                ["VIVIENDA", "5.- En su vivienda"],
                ["TRADICIONAL", "6.- Medicina Tradicional"],
                [
                  "FARMACIA",
                  "7.- La farmacia sin receta médica (automedicación)",
                ],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={has(r.healthCareLocations, v)}
                  style={{
                    justifyContent: "space-between",
                    marginRight: 0,
                    marginBottom: 1,
                  }}
                />
              ))}
              <Text style={[st.small, { marginVertical: 1 }]}>
                Si respondió las opciones 1, 2, 3 y/o 4 de la pregunta 4.2.2
              </Text>
              <Text style={st.q}>
                4.2.3 El año pasado, ¿Cuántas veces fue al Centro de Salud?
              </Text>
              <View style={[st.row, { flexWrap: "wrap" }]}>
                {[
                  ["1_A_2", "1 a 2 veces"],
                  ["3_A_5", "3 a 5 veces"],
                  ["6_MAS", "6 o más veces"],
                  ["NINGUNA", "Ninguna"],
                ].map(([v, l]) => (
                  <Opt
                    key={v}
                    label={l}
                    on={r.healthCenterVisits === v}
                    style={{ marginRight: 4 }}
                  />
                ))}
              </View>
              <View style={[st.row, st.center]}>
                <Text style={[st.q, { marginBottom: 0, flex: 1 }]}>
                  4.2.4 ¿Tiene seguro de salud?
                </Text>
                <Opt label="Sí" on={r.healthInsurance === true} />
                <Opt
                  label="No"
                  on={r.healthInsurance === false}
                  style={{ marginRight: 0 }}
                />
              </View>
            </View>
          </View>
        </View>

        {/* 4.3 */}
        <Text style={[st.bold, { marginBottom: 1 }]}>
          4.3 ACCESO DE LA O EL ESTUDIANTE A SERVICIOS BÁSICOS
        </Text>
        <View style={[st.frame, st.row]}>
          {[
            [
              ["4.3.1 ¿Tiene acceso a agua por cañería de red?", r.water],
              ["(•) 4.3.2 ¿Tiene baño en su vivienda?", r.bathroom],
              ["4.3.3 ¿Tiene red de alcantarillado?", r.sewage],
            ],
            [
              [
                "4.3.4 ¿Usa energía eléctrica para alumbrar su vivienda?",
                r.electricity,
              ],
              ["4.3.5 ¿Cuenta con servicio de recojo de basura?", r.garbage],
            ],
          ].map((col, ci) => (
            <View key={ci} style={{ width: 175 }}>
              {col.map(([q, v]) => (
                <View key={q as string} style={{ marginBottom: 2 }}>
                  <Text style={st.q}>{q as string}</Text>
                  <View style={[st.row, { marginLeft: 20 }]}>
                    <Opt
                      label="Sí"
                      on={v === true}
                      style={{ marginRight: 20 }}
                    />
                    <Opt label="No" on={v === false} />
                  </View>
                </View>
              ))}
            </View>
          ))}
          <View style={{ flex: 1 }}>
            <Text style={st.q}>
              4.3.6 La vivienda que ocupa el hogar es: (Marque solo una opción)
            </Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              {[
                ["PROPIA", "Propia"],
                ["CEDIDA", "Cedida por servicios"],
                ["ALQUILADA", "Alquilada"],
                ["PRESTADA", "Prestada por parientes o amigos"],
                ["ANTICRETICO", "Anticrético"],
                ["MIXTO", "Contrato Mixto (alquiler y anticrético)"],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={r.housingType === v}
                  style={{
                    width: "50%",
                    justifyContent: "flex-end",
                    marginRight: 0,
                  }}
                />
              ))}
            </View>
          </View>
        </View>

        {/* 4.4 */}
        <Text style={[st.bold, { marginBottom: 1 }]}>
          4.4 ACCESO A INTERNET DE LA O EL ESTUDIANTE
        </Text>
        <View style={[st.frame, st.row]}>
          <View style={{ flex: 1 }}>
            <Text style={st.q}>
              4.4.1 El estudiante accede a internet en: (Puede marcar más de una
              opción)
            </Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              {[
                ["VIVIENDA", "Su vivienda"],
                ["LUGARES_PUBLICOS", "Lugares Públicos"],
                ["NO_ACCEDE", "No accede a internet (pase a 4.5)"],
                ["UNIDAD_EDUCATIVA", "La Unidad Educativa"],
                ["CELULAR", "Teléfono Celular"],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={has(r.internetAccess, v)}
                  style={{
                    width: "33%",
                    justifyContent: "flex-end",
                    marginRight: 0,
                  }}
                />
              ))}
            </View>
          </View>
          <View style={{ width: 230, marginLeft: 8 }}>
            <Text style={st.q}>
              4.4.2 ¿Con qué frecuencia usa internet? (Marque solo una opción)
            </Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              {[
                ["DIARIAMENTE", "Diariamente"],
                ["MAS_UNA_VEZ_SEMANA", "Más de una vez a la semana"],
                ["UNA_VEZ_SEMANA", "Una vez a la semana"],
                ["UNA_VEZ_MES", "Una vez al mes"],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={r.internetFrequency === v}
                  style={{
                    width: "50%",
                    justifyContent: "flex-end",
                    marginRight: 0,
                  }}
                />
              ))}
            </View>
          </View>
        </View>

        {/* 4.5 */}
        <Text style={[st.bold, { marginBottom: 1 }]}>
          (•) 4.5 ACTIVIDAD LABORAL DE LA O EL ESTUDIANTE
        </Text>
        <View style={[st.frame, st.row]}>
          <View style={{ width: 120 }}>
            <Text style={st.q}>
              4.5.1 En la pasada gestión ¿El estudiante trabajó?
            </Text>
            <View style={[st.row, { marginBottom: 2 }]}>
              <Opt label="No" on={r.didWork === "NO"} />
              <Opt label="Sí" on={worked} />
              <Opt label="Ns/Nr" on={r.didWork === "NS_NR"} />
            </View>
            <Text style={[st.small, { marginBottom: 1 }]}>
              Marque los meses que trabajó:
            </Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              {months.map((mo) => (
                <Opt
                  key={mo}
                  label={mo.charAt(0) + mo.slice(1).toLowerCase()}
                  on={worked && has(r.workedMonths, mo)}
                  style={{ width: "25%", marginRight: 0 }}
                />
              ))}
            </View>
          </View>
          <View style={{ flex: 1, marginHorizontal: 4 }}>
            <Text style={st.q}>
              4.5.2 En la pasada gestión ¿En qué actividad trabajó el
              estudiante?
            </Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              {WORK_TYPES.map((w) => (
                <Opt
                  key={w.value}
                  label={w.value === "OTRO" ? "Otro trabajo" : w.label}
                  on={worked && r.workType === w.value}
                  style={{
                    width: "33.3%",
                    justifyContent: "flex-end",
                    marginRight: 0,
                  }}
                />
              ))}
            </View>
            <View style={[st.row, st.center]}>
              <Text style={[st.small, { marginRight: 2 }]}>(especifique)</Text>
              <Line
                value={worked && r.workType === "OTRO" ? r.workTypeOther : ""}
                style={{ flex: 1 }}
              />
            </View>
          </View>
          <View style={{ width: 120 }}>
            <Text style={st.q}>
              4.5.3 ¿En qué turnos trabajó el estudiante?
            </Text>
            <View style={st.row}>
              {[
                ["MANANA", "Mañana"],
                ["TARDE", "Tarde"],
                ["NOCHE", "Noche"],
              ].map(([v, l]) => (
                <Opt key={v} label={l} on={worked && has(r.workShift, v)} />
              ))}
            </View>
            <Text style={st.q}>4.5.4 ¿Con qué frecuencia trabajó?</Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              {[
                ["TODOS_DIAS", "Todos los días"],
                ["EVENTUAL", "Eventual/esporádico"],
                ["DIAS_HABILES", "Días hábiles"],
                ["DIAS_FESTIVOS", "Días festivos"],
                ["FINES_SEMANA", "Fines de semana"],
                ["VACACIONES", "En Vacaciones"],
              ].map(([v, l]) => (
                <Opt
                  key={v}
                  label={l}
                  on={worked && r.workFrequency === v}
                  style={{ width: "50%", marginRight: 0 }}
                />
              ))}
            </View>
            <Text style={st.q}>(•) 4.5.5 ¿Recibió algún pago?</Text>
            <View style={[st.row, { flexWrap: "wrap" }]}>
              <Opt label="No" on={worked && r.gotPaid === "NO"} />
              <Opt label="Ns/Nr" on={worked && r.gotPaid === "NS_NR"} />
              <Opt
                label="Sí: En especie"
                on={worked && r.gotPaid === "ESPECIE"}
              />
              <Opt label="Dinero" on={worked && r.gotPaid === "DINERO"} />
            </View>
          </View>
        </View>

        {/* 4.6 y 4.7 */}
        <View style={st.row}>
          <View style={{ width: 250, marginRight: 4 }}>
            <Text style={[st.bold, { marginBottom: 1 }]}>
              4.6 MEDIO DE TRANSPORTE PARA LLEGAR A LA UNIDAD EDUCATIVA
            </Text>
            <View style={[st.frame, st.row]}>
              <View style={{ flex: 1, marginRight: 4 }}>
                <Text style={st.q}>
                  4.6.1 Generalmente, ¿Cómo llega el estudiante a la Unidad
                  Educativa? (Marque solo una opción)
                </Text>
                {[
                  ["A_PIE", "A pie"],
                  ["VEHICULO", "En vehículo de transporte terrestre"],
                  ["FLUVIAL", "Fluvial"],
                  ["OTRO", "Otro (especifique)"],
                ].map(([v, l]) => (
                  <Opt
                    key={v}
                    label={l}
                    on={r.transportType === v}
                    style={{ justifyContent: "flex-end", marginRight: 0 }}
                  />
                ))}
                <Line
                  value={r.transportType === "OTRO" ? r.transportOther : ""}
                  style={{ border: `0.5pt solid ${INK}`, minHeight: 14 }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.q}>
                  4.6.2 Según el medio de transporte señalado, ¿Cuál es el
                  tiempo máximo que demora desde su vivienda hasta la Unidad
                  Educativa? (Marque solo una opción)
                </Text>
                {[
                  ["MENOS_MEDIA_HORA", "Menos de media hora"],
                  ["MEDIA_A_UNA_HORA", "Entre media hora y una hora"],
                  ["UNA_A_DOS_HORAS", "Entre una a dos horas"],
                  ["MAS_DOS_HORAS", "Más de dos horas"],
                ].map(([v, l]) => (
                  <Opt
                    key={v}
                    label={l}
                    on={r.transportTime === v}
                    style={{ justifyContent: "flex-end", marginRight: 0 }}
                  />
                ))}
              </View>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[st.bold, { marginBottom: 1 }]}>
              (•) 4.7 ABANDONO ESCOLAR CORRESPONDIENTE A LA GESTIÓN ANTERIOR
            </Text>
            <View style={st.frame}>
              <View style={[st.row, st.center]}>
                <Text style={[st.q, { flex: 1 }]}>
                  4.7.1 ¿El estudiante abandonó la Unidad Educativa el año
                  pasado?
                </Text>
                <Opt label="Sí" on={r.abandonedLastYear === true} />
                <Opt
                  label="No (pase a la Sección V)"
                  on={r.abandonedLastYear !== true}
                  style={{ marginRight: 0 }}
                />
              </View>
              <Text style={st.q}>
                4.7.2 ¿Cuál o cuáles fueron las razones de abandono escolar?
                (Puede marcar más de una opción)
              </Text>
              <View style={[st.row, { flexWrap: "wrap" }]}>
                {ABANDON_REASONS.map((a) => (
                  <Opt
                    key={a.value}
                    label={a.value === "OTRA" ? "Otra (especifique)" : a.label}
                    on={
                      r.abandonedLastYear === true &&
                      has(r.abandonReasons, a.value)
                    }
                    style={{
                      width: "50%",
                      justifyContent: "flex-end",
                      marginRight: 0,
                      marginBottom: 1,
                    }}
                  />
                ))}
              </View>
              <Line
                value={
                  r.abandonedLastYear === true && has(r.abandonReasons, "OTRA")
                    ? r.abandonOther
                    : ""
                }
              />
            </View>
          </View>
        </View>

        {/* V */}
        <Text style={st.sectionTitle}>
          V. DATOS DEL PADRE, MADRE O TUTOR (A) DE LA O EL ESTUDIANTE
        </Text>
        <View style={[st.frame]}>
          <View style={[st.row, st.center]}>
            <Text style={[st.q, { marginBottom: 0, width: 170 }]}>
              (•) 5.1 EL/LA ESTUDIANTE VIVE HABITUALMENTE CON:
            </Text>
            {[
              ["PADRE_Y_MADRE", "1.-Padre y Madre"],
              ["SOLO_PADRE", "2.-Solo Padre"],
              ["SOLO_MADRE", "3.-Solo Madre"],
              ["TUTOR", "4.- Tutor(a)"],
              ["SOLO", "5.- Solo(a)"],
            ].map(([v, l]) => (
              <Opt
                key={v}
                label={l}
                on={r.livesWith === v}
                style={{ marginRight: 14 }}
              />
            ))}
          </View>
          <View style={[st.row, st.center, { marginLeft: 170 }]}>
            <Opt
              label="6.- En tutela extraordinaria"
              on={r.livesWith === "CENTRO_ACOGIDA"}
            />
            <Text style={{ marginRight: 3 }}>
              — Nombre del centro de acogida:
            </Text>
            <Line
              value={r.livesWith === "CENTRO_ACOGIDA" ? r.fosterCenterName : ""}
              style={{ flex: 1 }}
            />
          </View>
        </View>
        <View style={[st.row, { marginBottom: 3 }]}>
          <GuardianBlock
            title="5.2 DATOS DEL PADRE"
            g={m.padre}
            kind="parent"
          />
          <View style={{ width: 4 }} />
          <GuardianBlock
            title="5.3 DATOS DE LA MADRE"
            g={m.madre}
            kind="parent"
          />
        </View>
        <View style={st.row}>
          <GuardianBlock
            title="5.4 DATOS DEL TUTOR(A)"
            g={m.tutor}
            kind="tutor"
          />
          <View style={{ width: 4 }} />
          <View style={{ flex: 1 }}>
            <GuardianBlock
              title="5.5 DATOS DEL TUTOR(A) EXTRAORDINARIO(A)"
              g={m.tutorExtra}
              kind="extra"
            />
          </View>
        </View>

        <View style={[st.row, { marginTop: 14, justifyContent: "flex-end" }]}>
          <View
            style={{
              width: 130,
              borderTop: `0.5pt solid ${INK}`,
              alignItems: "center",
              marginRight: 20,
            }}
          >
            <Text>Firma del padre/madre o tutor</Text>
          </View>
          <View
            style={{
              width: 150,
              borderTop: `0.5pt solid ${INK}`,
              alignItems: "center",
            }}
          >
            <Text>Firma del director de la unidad educativa</Text>
          </View>
        </View>
        <Text
          style={{
            textAlign: "center",
            fontSize: 8,
            letterSpacing: 2,
            marginTop: 4,
          }}
        >
          FÍN DEL FORMULARIO
        </Text>
        <View
          style={{
            borderBottom: `1.5pt solid ${INK}`,
            marginHorizontal: 0,
            marginTop: 2,
          }}
        />
      </Page>

      {/* ═════════════════════════════ AYUDA ═════════════════════════════ */}
      <Page size="A4" style={[st.page, { fontSize: 6.6 }]}>
        <Text style={[st.bold, { fontSize: 9, marginBottom: 2 }]}>
          (•) AYUDA
        </Text>
        <Text
          style={[
            st.bold,
            { fontSize: 9, textAlign: "center", marginBottom: 8 },
          ]}
        >
          LLENADO DEL FORMULARIO DE REGISTRO ÚNICO DE ESTUDIANTES (RUDE)
        </Text>
        {HELP.map(([title, body]) => (
          <View
            key={title}
            style={[st.frame, { padding: 3, marginBottom: 2.5 }]}
          >
            <Text style={[st.bold, { marginBottom: 2 }]}>{title}</Text>
            <Text style={{ lineHeight: 1.25 }}>{body}</Text>
          </View>
        ))}
      </Page>
    </>
  );
}

/** Aclaraciones de la página de ayuda del formulario oficial. */
const HELP: [string, string][] = [
  [
    "2.1",
    'Utilice únicamente letra imprenta, mayúsculas sin tildes, comience desde el primer cuadro, de izquierda a derecha, respetando un cuadro vacío de separación entre palabras. Se debe marcar con una "X", una o varias opciones según el enunciado de cada pregunta.',
  ],
  [
    "2.5 DOCUMENTO DE IDENTIFICACIÓN",
    "Marque solo el Número, Complemento o Expedido. Cédula no duplicada: registre el número y el lugar de expedición. Cédula duplicada: registre además el complemento.",
  ],
  [
    "2.5.1 SOLO PARA EXTRANJEROS: TIPO DE DOCUMENTO",
    "Solo aplica en caso de que el estudiante no cuente con ningún documento de identificación nacional (Declaración jurada).",
  ],
  [
    "2.3; 2.5.2; 2.8.1; 2.8.2; 2.9; 2.10; 2.11",
    "Se debe contar con un documento que acredite lo señalado, mismo que debe ser entregado en copia simple.",
  ],
  [
    "2.8.1 DISCAPACIDAD",
    "Coloque la información del Registro de Discapacidad, otorgado por el Comité Departamental de la Persona con Discapacidad (CODEPEDIS) o por el Instituto Boliviano de la Ceguera (IBC).",
  ],
  [
    "2.9.1 MARQUE EL TIPO DE TRASTORNO DEL ESPECTRO AUTISTA",
    "Se deberá registrar de acuerdo al TIPO o su equivalente (grado, nivel), según informe médico.",
  ],
  [
    "2.10 ¿EL/LA ESTUDIANTE PRESENTA DIFICULTADES EN EL APRENDIZAJE?",
    'Si marca la opción "Sí (sin diagnóstico)", no es necesario presentar ningún documento de respaldo.',
  ],
  [
    "2.11.1 ¿QUÉ TIPO DE TALENTO EXTRAORDINARIO PRESENTA EL/LA ESTUDIANTE?",
    "Se debe marcar la opción de acuerdo al informe psicopedagógico integral.",
  ],
  [
    "4.1.1 IDIOMA EN EL QUE APRENDIÓ A HABLAR LA O EL ESTUDIANTE",
    "Es el idioma en el que aprendió a comunicarse en su hogar.",
  ],
  [
    "4.1.2 IDIOMA DE USO FRECUENTE",
    "Cite en orden de importancia, aquel(los) idioma(s) que son usados más comúnmente para su comunicación (hogar, escuela o comunidad). La Lengua de Señas Boliviana (LSB) es también considerada como idioma oficial del Estado.",
  ],
  [
    "4.1.3 AUTOIDENTIFICACIÓN CULTURAL DE LA O EL ESTUDIANTE",
    "Se refiere a la autoidentificación con una Nación, Pueblo Indígena Originario Campesino o Afroboliviano, que puede resultar del lugar de nacimiento, del idioma utilizado o de las costumbres asumidas.",
  ],
  [
    "4.3.2 BAÑO",
    "Considere los siguientes tipos de baño: Baño/Letrina con descarga de agua; Letrina de pozo ciego con piso; Pozo abierto o pozo ciego sin piso; Baño ecológico, seco o de compostaje.",
  ],
  [
    "4.5 ACTIVIDAD LABORAL DE LA O EL ESTUDIANTE",
    "Cualquier actividad económica que el estudiante realizó el año pasado a cambio de un pago (en efectivo o especie) incluyendo aquellas actividades que ayudan a la obtención de ingresos o a la producción en los hogares, aun cuando no sean directamente remuneradas.",
  ],
  [
    "4.5.5 ¿RECIBIÓ ALGÚN PAGO? — Pago en especie",
    "Se refiere a otra forma de pago, como ser: alimentos, ropa, vivienda, transporte, entre otros.",
  ],
  [
    "4.7 ABANDONO ESCOLAR",
    "La/el estudiante deja de asistir a la Unidad Educativa, y no se inscribe en otra durante la misma gestión.",
  ],
  [
    "5.1 LA O EL ESTUDIANTE VIVE HABITUALMENTE CON: 5.- Solo",
    'Si elige la opción "5.- Solo", NO debe llenar las preguntas 5.2, 5.3, 5.4 y 5.5.',
  ],
];
