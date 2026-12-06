import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { DEFAULT_PLANNER_SETTINGS, MAX_DEGREE_NAME_LENGTH } from "@/config/planner";
import { useUpdatePlannerSettings } from "@/hooks/PlannerHooks/useUpdatePlannerSettings";
import { usePlannerStore } from "@/store/usePlannerStore";
import type { GpaTrackingMode } from "@/types";

export default function DegreeSettings() {
    const settings = usePlannerStore((state) => state.settings);
    const { mutate, isPending } = useUpdatePlannerSettings();
    const [isOpen, setIsOpen] = useState(false);
    const [degree1Name, setDegree1Name] = useState(settings.degree1Name);
    const [degree2Name, setDegree2Name] = useState(settings.degree2Name);

    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0">
            <div className="flex items-center gap-2">
                <Label htmlFor="gpa-tracking-mode">GPA tracking</Label>
                <select
                    id="gpa-tracking-mode"
                    data-testid="gpa-tracking-mode"
                    value={settings.gpaTrackingMode}
                    disabled={isPending}
                    onChange={(event) =>
                        mutate({
                            ...settings,
                            gpaTrackingMode: event.target.value as GpaTrackingMode,
                        })
                    }
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                    <option value="single">Single degree</option>
                    <option value="double">Double degree</option>
                </select>
            </div>
            {settings.gpaTrackingMode === "double" && (
                <>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                            setDegree1Name(settings.degree1Name);
                            setDegree2Name(settings.degree2Name);
                            setIsOpen(true);
                        }}
                    >
                        Name degrees
                    </Button>
                    <p className="text-xs text-muted-foreground">
                        Choose a degree on each module. Selections are kept when switching modes.
                    </p>
                </>
            )}
            <span className="text-xs text-muted-foreground" role="status">
                {isPending ? "Saving…" : ""}
            </span>

            <Dialog open={isOpen} onOpenChange={(open) => !isPending && setIsOpen(open)}>
                <DialogContent>
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            mutate(
                                {
                                    ...settings,
                                    degree1Name:
                                        degree1Name.trim() || DEFAULT_PLANNER_SETTINGS.degree1Name,
                                    degree2Name:
                                        degree2Name.trim() || DEFAULT_PLANNER_SETTINGS.degree2Name,
                                },
                                { onSuccess: () => setIsOpen(false) }
                            );
                        }}
                    >
                        <DialogHeader>
                            <DialogTitle>Name your degrees</DialogTitle>
                            <DialogDescription>
                                These names appear in GPA summaries and module selections. Renaming
                                a degree keeps its assigned modules.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-5">
                            <div className="grid gap-2">
                                <Label htmlFor="degree-1-name">Degree 1 name</Label>
                                <Input
                                    id="degree-1-name"
                                    value={degree1Name}
                                    placeholder="e.g. CS"
                                    maxLength={MAX_DEGREE_NAME_LENGTH}
                                    disabled={isPending}
                                    onChange={(event) => setDegree1Name(event.target.value)}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="degree-2-name">Degree 2 name</Label>
                                <Input
                                    id="degree-2-name"
                                    value={degree2Name}
                                    placeholder="e.g. Math"
                                    maxLength={MAX_DEGREE_NAME_LENGTH}
                                    disabled={isPending}
                                    onChange={(event) => setDegree2Name(event.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => setIsOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isPending}>
                                {isPending ? "Saving…" : "Save names"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
