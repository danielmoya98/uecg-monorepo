import { FileText, Plus } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useHotkey } from "@/shared/hooks/use-hotkey";
import { PageHeader } from "@/shared/ui/page-header";
import { SwissKbd } from "@/shared/ui/swiss-kbd";
import { Spinner } from '@/shared/ui'

interface EnrollmentsHeaderProps {
    canManageEnrollments: boolean;
    isFetching?: boolean;
    isPending?: boolean;
}

export const EnrollmentsHeader = ({
    canManageEnrollments,
    isFetching = false,
    isPending = false,
}: EnrollmentsHeaderProps) => {
    const navigate = useNavigate();
    // N = Inscripción manual (la tecla que muestra el botón).
    useHotkey("n", () => void navigate({ to: "/enrollments/new" }), { enabled: canManageEnrollments });
    return (
    <div className="relative w-full">
        {isFetching && !isPending && (
            <div className="absolute top-0 right-0 flex items-center gap-2 text-uecg-blue text-micro font-bold uppercase tracking-widest bg-blue-50 px-3 py-1.5 animate-pulse rounded-sm z-20 border border-blue-100 shadow-sm">
                <Spinner size="sm" label="" /> Actualizando...
            </div>
        )}
        <PageHeader
            breadcrumbs={[
                { label: 'SECRETARÍA' },
                { label: 'MATRÍCULA ESCOLAR', href: '/enrollments' },
                { label: canManageEnrollments ? 'BANDEJA DE INSCRIPCIONES' : 'MI POBLACIÓN', icon: FileText },
            ]}
            title={canManageEnrollments ? "Bandeja de Inscripciones" : "Mi Población Estudiantil"}
            description="Revisión y validación de postulaciones y solicitudes de matrícula escolar."
        >
            {canManageEnrollments && (
                <Link
                    to="/enrollments/new"
                    id="btn-new-enrollment"
                    data-tour="btn-new-enrollment"
                    className="px-6 py-4 font-black uppercase tracking-widest text-caption flex items-center gap-3 shadow-sm transition-all cursor-pointer outline-none bg-uecg-dark text-white hover:bg-uecg-blue border-none select-none"
                >
                    <Plus className="w-4 h-4" />
                    <span>Inscripción Manual</span>
                    <SwissKbd tone="inverse" className="ml-1 opacity-80">N</SwissKbd>
                </Link>
            )}
        </PageHeader>
    </div>
    );
};
