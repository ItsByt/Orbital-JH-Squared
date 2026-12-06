import { beforeEach, describe, expect, it } from "vitest";
import { usePlannerStore } from "../usePlannerStore";
import {
    buildCustomPlannerModule,
    formatForPlannerDatabase,
} from "@/utils/plannerUtils/plannerFormatters";
import { DEFAULT_PLANNER_SETTINGS } from "@/config/planner";

beforeEach(() => usePlannerStore.getState().resetStore());

describe("Planner degree state", () => {
    it("preserves degree choices and names when switching modes and moving modules", () => {
        const store = usePlannerStore.getState();
        store.addModule("Y1S1", buildCustomPlannerModule("CUSTOM", "Custom", 4, 0, "Y1S1"));
        store.setModuleDegree("CUSTOM", "degree2");
        store.setSettings({ gpaTrackingMode: "double", degree1Name: "CS", degree2Name: "Math" });
        store.setSettings({ ...usePlannerStore.getState().settings, gpaTrackingMode: "single" });
        store.moveModule("Y1S1", "Y2S1", 0, 0);
        const moved = usePlannerStore.getState().board.Y2S1[0];
        expect(moved.degreeAssignment).toBe("degree2");
        expect(formatForPlannerDatabase("user-1", moved, 2, 1).degree_assignment).toBe("degree2");
        store.setSettings({ ...usePlannerStore.getState().settings, gpaTrackingMode: "double" });
        expect(usePlannerStore.getState().settings.degree2Name).toBe("Math");
        expect(usePlannerStore.getState().board.Y2S1[0].degreeAssignment).toBe("degree2");
    });

    it("rolls back a degree choice after moving a module without reverting its grade", () => {
        const store = usePlannerStore.getState();
        store.addModule("Y1S1", buildCustomPlannerModule("CUSTOM", "Custom", 4, 0, "Y1S1"));
        store.setModuleDegree("CUSTOM", "degree1");
        store.moveModule("Y1S1", "Y2S1", 0, 0);
        store.setModuleGrade("Y2S1", "CUSTOM", "A");
        store.setModuleDegree("CUSTOM", "both");
        expect(usePlannerStore.getState().board.Y2S1[0]).toMatchObject({
            grade: "A",
            degreeAssignment: "both",
        });
    });

    it("clears names, mode and assignments on logout so another user starts cleanly", () => {
        const store = usePlannerStore.getState();
        store.addModule("Y1S1", buildCustomPlannerModule("CUSTOM", "Custom", 4, 0, "Y1S1"));
        store.setSettings({ gpaTrackingMode: "double", degree1Name: "CS", degree2Name: "Math" });
        store.resetStore();
        expect(usePlannerStore.getState().settings).toEqual(DEFAULT_PLANNER_SETTINGS);
        expect(Object.values(usePlannerStore.getState().board).flat()).toEqual([]);
    });
});
