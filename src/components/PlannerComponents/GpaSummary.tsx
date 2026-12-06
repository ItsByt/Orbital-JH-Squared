import { useMemo } from "react";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { PlannerModule } from "@/types";
import { calculateGpaSummaries } from "@/utils/plannerUtils/gpaCalculator";

interface GpaSummaryProps {
    modules: PlannerModule[];
    label?: string;
    testId?: string;
}

export default function GpaSummary({ modules, label = "GPA", testId }: GpaSummaryProps) {
    const settings = usePlannerStore((state) => state.settings);
    const summaries = useMemo(() => calculateGpaSummaries(modules, settings), [modules, settings]);

    return (
        <div data-testid={testId} className="text-[#56A58B] font-bold break-words">
            {summaries.map(({ id, name, gpa }) => {
                if (id === "overall" && gpa === null) return null;
                return (
                    <div key={id} data-testid={testId ? `${testId}-${id}` : undefined}>
                        {name ? `${name} ${label}` : label}: {gpa === null ? "—" : gpa.toFixed(2)}
                    </div>
                );
            })}
        </div>
    );
}
