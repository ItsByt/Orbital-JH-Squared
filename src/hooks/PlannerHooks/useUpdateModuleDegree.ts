import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { updatePlannerModuleDegreeDB } from "@/services/plannerDB";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { DegreeAssignment } from "@/types";
import { getErrorMessage } from "@/utils/generalUtils/getErrorMessage";

interface UpdateDegreeVariables {
    moduleCode: string;
    assignment: DegreeAssignment;
}

export function useUpdateModuleDegree() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationKey: ["moduleDegree"],
        mutationFn: ({ moduleCode, assignment }: UpdateDegreeVariables) =>
            updatePlannerModuleDegreeDB(moduleCode, assignment),
        onMutate: async ({ moduleCode, assignment }: UpdateDegreeVariables) => {
            await queryClient.cancelQueries({ queryKey: ["plannerBoard"] });
            const store = usePlannerStore.getState();
            const module = Object.values(store.board)
                .flat()
                .find((mod) => mod.moduleCode === moduleCode);
            const previousAssignment = module?.degreeAssignment ?? "both";
            store.setModuleDegree(moduleCode, assignment);
            return { previousAssignment };
        },
        onError: (error, { moduleCode }, context) => {
            if (context) {
                usePlannerStore.getState().setModuleDegree(moduleCode, context.previousAssignment);
            }
            toast.error("Failed to save degree selection", { description: getErrorMessage(error) });
        },
        onSettled: () => {
            if (queryClient.isMutating({ mutationKey: ["moduleDegree"] }) === 1) {
                return queryClient.invalidateQueries({ queryKey: ["plannerBoard"] });
            }
        },
    });
}
