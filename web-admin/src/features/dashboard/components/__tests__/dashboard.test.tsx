import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import RootMetricsWidget from "../root-metrics-widget";
import GlobalMetricsWidget from "../global-metrics-widget";
import DirectorMetricsWidget from "../director-metrics-widget";
import AdministrativeMetricsWidget from "../administrative-metrics-widget";
import TeacherMetricsWidget from "../teacher-metrics-widget";
import type { RootStats, GlobalStats, TeacherStats } from "../../types/dashboard.types";

// Mock de @tanstack/react-router
// Permisos del usuario simulado: por defecto todos; cada prueba puede acotarlos.
let allowed: (action: string, subject: string) => boolean = () => true
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to} data-testid="mock-link">{children}</a>
  ),
  useRouteContext: () => ({ can: (a: string, s: string) => allowed(a, s) }),
}))

const mockRootStats: RootStats = {
  accounts: 42,
  roles: 5,
  dbSize: "128 MB",
  status: "ONLINE",
  latency: "15ms",
};

const mockGlobalStats: GlobalStats = {
  students: 1200,
  teachers: 60,
  classrooms: 32,
  lastSync: "17/06/2026 09:30",
};

const mockTeacherStats: TeacherStats = {
  nextClassTime: "09:00",
  nextSubject: "Química",
  nextGroup: "5to A",
  studentsCount: 38,
  attendanceStatus: "Al día",
  currentTrimester: "2do Trimestre",
};

describe("Dashboard Module - Presentational Widgets Tests", () => {
  describe("RootMetricsWidget", () => {
    it("debe renderizar el estado de carga (loader) correctamente", () => {
      render(<RootMetricsWidget stats={undefined} isLoading={true} />);
      const loaders = screen.getAllByRole("region");
      expect(loaders.length).toBeGreaterThanOrEqual(4);
      expect(screen.getByText("Centro de Mando Root")).toBeInTheDocument();
    });

    it("debe renderizar las métricas root con datos simulados", () => {
      render(<RootMetricsWidget stats={mockRootStats} isLoading={false} />);
      expect(screen.getByText("Centro de Mando Root")).toBeInTheDocument();
      expect(screen.getByText("42")).toBeInTheDocument();
      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText("128 MB")).toBeInTheDocument();
      expect(screen.getAllByText(/ONLINE/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Latencia DB: 15ms/i)).toBeInTheDocument();
    });
  });

  describe("GlobalMetricsWidget", () => {
    it("debe renderizar el estado de carga (loader) correctamente", () => {
      render(<GlobalMetricsWidget stats={undefined} isLoading={true} />);
      const loaders = screen.getAllByRole("region");
      expect(loaders).toHaveLength(5);
    });

    it("debe renderizar las métricas globales con datos simulados", () => {
      render(<GlobalMetricsWidget stats={mockGlobalStats} isLoading={false} />);
      expect(screen.getByText("Estado del Colegio")).toBeInTheDocument();
      expect(screen.getByText("1.200")).toBeInTheDocument();
      expect(screen.getByText("60")).toBeInTheDocument();
      expect(screen.getByText("32")).toBeInTheDocument();
      expect(screen.getByText("Última Act.: 17/06/2026 09:30")).toBeInTheDocument();
    });
  });

  describe("DirectorMetricsWidget", () => {
    it("debe renderizar métricas globales y secciones directivas", () => {
      render(<DirectorMetricsWidget stats={mockGlobalStats} isLoading={false} />);
      expect(screen.getByText("Estado del Colegio")).toBeInTheDocument();
      expect(screen.getByText("Despacho Directivo: Notas y Plazos")).toBeInTheDocument();
      expect(screen.getByText("Supervisión del Plantel y Aulas")).toBeInTheDocument();
      expect(screen.getByText("Supervisión de Calificaciones")).toBeInTheDocument();
      expect(screen.getByText("Gestión y Periodos")).toBeInTheDocument();
    });
  });

  describe("AdministrativeMetricsWidget", () => {
    it("debe renderizar métricas operativas de secretaría y accesos a RUDE / carnets", () => {
      render(<AdministrativeMetricsWidget stats={mockGlobalStats} isLoading={false} />);
      expect(screen.getByText("Estado del Colegio")).toBeInTheDocument();
      expect(screen.getByText("Ventanilla de Matrícula y Admisiones")).toBeInTheDocument();
      expect(screen.getByText("Padrón de Infraestructura y Cursos")).toBeInTheDocument();
      expect(screen.getByText("Estudiantes / RUDE")).toBeInTheDocument();
      expect(screen.getByText("Aulas y Cupos")).toBeInTheDocument();
    });

    it("a regencia solo le ofrece accesos que puede abrir", () => {
      const regente = new Set(["read:all:Student", "read:all:Attendance", "read:all:Discipline"]);
      allowed = (a, s) => regente.has(`${a}:${s}`);
      try {
        render(<AdministrativeMetricsWidget stats={mockGlobalStats} isLoading={false} />);
        const links = screen.getAllByTestId("mock-link").map((l) => l.getAttribute("href"));
        expect(links).toEqual(["/students", "/attendance", "/discipline"]);
        expect(screen.queryByText("Ventanilla de Matrícula y Admisiones")).not.toBeInTheDocument();
      } finally {
        allowed = () => true;
      }
    });
  });

  describe("TeacherMetricsWidget", () => {
    it("debe renderizar las métricas de profesor con datos simulados", () => {
      render(<TeacherMetricsWidget stats={mockTeacherStats} isLoading={false} />);
      expect(screen.getByText("Panel Docente")).toBeInTheDocument();
      expect(screen.getByText("09:00")).toBeInTheDocument();
      expect(screen.getByText(/Química/i)).toBeInTheDocument();
      expect(screen.getByText("38")).toBeInTheDocument();
      expect(screen.getByText("Al día")).toBeInTheDocument();
      expect(screen.getByText("2do Trimestre")).toBeInTheDocument();
      expect(screen.getByText("Tomar Asistencia")).toBeInTheDocument();
      expect(screen.getByText("Libreta Escolar")).toBeInTheDocument();
    });
  });
});
