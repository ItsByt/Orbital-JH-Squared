import { usePlannerStore } from "@/store/usePlannerStore";
import { useUpdateModuleDegree } from "@/hooks/PlannerHooks/useUpdateModuleDegree";
import type { DegreeAssignment } from "@/types";

interface DegreeSelectorProps {
    moduleCode: string;
    currentAssignment?: DegreeAssignment;
}

export default function DegreeSelector({
    moduleCode,
    currentAssignment = "both",
}: DegreeSelectorProps) {
    const settings = usePlannerStore((state) => state.settings);
    const { mutate, isPending } = useUpdateModuleDegree();

    if (settings.gpaTrackingMode !== "double") return null;

    return (
        <div className="mt-2 flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
            <label htmlFor={`degree-${moduleCode}`} className="text-[10px] text-white/80 shrink-0">
                Counts toward
            </label>
            <select
                id={`degree-${moduleCode}`}
                aria-label={`Degree assignment for ${moduleCode}`}
                data-testid={`degree-selector-${moduleCode}`}
                value={currentAssignment}
                disabled={isPending}
                onChange={(event) =>
                    mutate({ moduleCode, assignment: event.target.value as DegreeAssignment })
                }
                className="min-w-0 w-full rounded-md border border-white/20 bg-black/20 px-1.5 py-1 text-[10px] font-semibold text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 disabled:opacity-50 cursor-pointer"
            >
                <option className="bg-background text-foreground" value="both">
                    Both degrees
                </option>
                <option className="bg-background text-foreground" value="degree1">
                    {settings.degree1Name} only
                </option>
                <option className="bg-background text-foreground" value="degree2">
                    {settings.degree2Name} only
                </option>
            </select>
        </div>
    );
}
