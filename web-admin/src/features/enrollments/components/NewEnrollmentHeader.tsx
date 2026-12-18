import { ArrowLeft } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/shared/ui/page-header";

export const NewEnrollmentHeader = () => (
    <PageHeader
        trail={[{ label: 'Nueva inscripción' }]}
        title="Nueva Inscripción Manual"
        description="Transcripción directa de fólders físicos entregados por los padres de familia."
    >
        <Link
            to="/enrollments"
            className="px-6 py-4 font-black uppercase tracking-widest text-caption flex items-center gap-3 shadow-sm transition-all cursor-pointer outline-none bg-white border border-uecg-line text-uecg-dark hover:bg-gray-50 select-none"
        >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a Bandeja</span>
        </Link>
    </PageHeader>
);
export default NewEnrollmentHeader;
