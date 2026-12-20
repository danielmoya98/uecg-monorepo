import type { AuditLog } from "../types/audit.types";

const escapeCell = (value: unknown) => {
  let text = String(value ?? "");
  // Evita inyección de fórmulas al abrir el CSV en Excel/Sheets
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const exportAuditCsv = (logs: AuditLog[]) => {
  const header = ["Fecha", "Actor", "Rol", "Categoría", "Acción", "Método", "Ruta", "Estado", "IP", "Registros cambiados"];
  const rows = logs.map((l) => [
    new Date(l.createdAt).toLocaleString("es-BO"),
    l.user?.fullName || l.actorLabel || "Sin sesión",
    (l.user?.role?.name || l.actorRole || "").replace(/_/g, " "),
    l.category || "",
    l.description || "",
    l.method,
    l.route,
    l.statusCode,
    l.ipAddress || "",
    l.changeCount ?? 0,
  ]);

  const csv = [header, ...rows].map((r) => r.map(escapeCell).join(",")).join("\r\n");
  // BOM para que Excel respete los acentos
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
