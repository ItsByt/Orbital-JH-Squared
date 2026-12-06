import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { savePlannerSettings } from "@/services/plannerDB";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { PlannerSettings } from "@/types";
import { getErrorMessage } from "@/utils/generalUtils/getErrorMessage";

export function useUpdatePlannerSettings() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: savePlannerSettings,
        onMutate: async (settings: PlannerSettings) => {
            await queryClient.cancelQueries({ queryKey: ["plannerSettings"] });
            const previousSettings = usePlannerStore.getState().settings;
            usePlannerStore.getState().setSettings(settings);
            return { previousSettings };
        },
        onError: (error, _settings, context) => {
            if (context) usePlannerStore.getState().setSettings(context.previousSettings);
            toast.error("Failed to save GPA settings", { description: getErrorMessage(error) });
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: ["plannerSettings"] }),
    });
}
