import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";

// Cámara simulada: guarda el callback de lectura para "leer" carnets a mano.
let onDecode: ((text: string) => void) | undefined;
vi.mock("../../lib/load-qr-scanner", () => ({
  loadHtml5Qrcode: async () =>
    class {
      isScanning = false;
      async start(_cam: unknown, _cfg: unknown, ok: (t: string) => void) {
        onDecode = ok;
        this.isScanning = true;
      }
      async stop() {
        this.isScanning = false;
      }
    },
}));

const scanQR = vi.fn();
/** Rechazo de la API: fuera de vi.fn para que el espía no deje una promesa rechazada suelta. */
let apiRejection: unknown = null;
vi.mock("../../api/attendance.service", () => ({
  AttendanceService: {
    scanQR: async (p: unknown) => {
      if (apiRejection) {
        scanQR(p);
        throw apiRejection;
      }
      return scanQR(p);
    },
  },
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  }),
}));

import { QRScanner } from "../qr-scanner";

const read = async (token: string) => {
  await act(async () => {
    onDecode?.(token);
  });
};

const mount = async () => {
  render(
    <QRScanner
      classPeriodIds={["p1"]}
      classroomId="c1"
      teacherAssignmentId="ta1"
    />,
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Iniciar Escáner/i }));
  });
};

const ok = (data: Record<string, unknown>) => ({
  success: true,
  message: data.message,
  data,
});

describe("Escáner QR de clase", () => {
  beforeEach(() => {
    scanQR.mockReset();
    apiRejection = null;
  });

  it("envía curso y materia del bloque para que el servidor valide la clase", async () => {
    scanQR.mockResolvedValue(
      ok({ studentName: "Lucía Quispe", status: "PRESENT" }),
    );
    await mount();
    await read("t1");
    expect(scanQR).toHaveBeenCalledWith({
      qrToken: "t1",
      classPeriodIds: ["p1"],
      classroomId: "c1",
      teacherAssignmentId: "ta1",
    });
    expect(screen.getByText("PRESENTE")).toBeInTheDocument();
  });

  it("una llegada que cuenta como falta se muestra como FALTA (no como licencia)", async () => {
    scanQR.mockResolvedValue(
      ok({
        studentName: "Lucía Quispe",
        status: "ABSENT",
        message: "Llegó 25 min tarde: pasa la tolerancia y cuenta como falta.",
      }),
    );
    await mount();
    await read("t2");
    expect(screen.getByText("FALTA")).toBeInTheDocument();
    expect(screen.queryByText("LICENCIA")).toBeNull();
    expect(screen.getByText(/cuenta como falta/)).toBeInTheDocument();
  });

  it("doble marcado: avisa que ya estaba registrado y con qué estado", async () => {
    scanQR.mockResolvedValue(
      ok({
        studentName: "Lucía Quispe",
        status: "LATE",
        alreadyRegistered: true,
        message:
          "Lucía Quispe ya tiene registro en esta clase: atraso a las 08:07.",
      }),
    );
    await mount();
    await read("t3");
    expect(screen.getByText("YA REGISTRADO · ATRASO")).toBeInTheDocument();
    expect(screen.getByText(/a las 08:07/)).toBeInTheDocument();
  });

  it("carnet de otro curso: aviso propio con el nombre del estudiante", async () => {
    apiRejection = {
      response: {
        status: 409,
        data: {
          success: false,
          error: {
            code: "STUDENT_NOT_IN_CLASS",
            message:
              'Pedro Mamani no pertenece a esta clase: es de QUINTO "B" PRIMARIA. No se registró su asistencia.',
            details: { studentName: "Pedro Mamani" },
          },
        },
      },
    };
    await mount();
    await read("t4");
    expect(screen.getByText("No es de esta clase")).toBeInTheDocument();
    expect(screen.getByText("Pedro Mamani")).toBeInTheDocument();
    expect(screen.getByText("OTRO CURSO")).toBeInTheDocument();
  });

  it("fuera del horario del campanario: lectura rechazada con el motivo", async () => {
    apiRejection = {
      response: {
        status: 400,
        data: {
          success: false,
          error: {
            code: "SCAN_CLASS_ENDED",
            message:
              "Lenguaje terminó a las 08:40: ya no se registra asistencia por QR.",
          },
        },
      },
    };
    await mount();
    await read("t5");
    expect(screen.getByText("Lectura rechazada")).toBeInTheDocument();
    expect(screen.getByText(/terminó a las 08:40/)).toBeInTheDocument();
  });
});
