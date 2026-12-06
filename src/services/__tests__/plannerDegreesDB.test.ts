import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPlannerSettings, savePlannerSettings, updatePlannerModuleDegreeDB } from "../plannerDB";
import { DEFAULT_PLANNER_SETTINGS } from "@/config/planner";

const { query, from, requireAuth } = vi.hoisted(() => {
    const query = {
        select: vi.fn(),
        eq: vi.fn(),
        upsert: vi.fn(),
        update: vi.fn(),
        maybeSingle: vi.fn(),
        single: vi.fn(),
    };
    return { query, from: vi.fn(), requireAuth: vi.fn() };
});
vi.mock("@/services/supabase", () => ({ supabase: { from } }));
vi.mock("@/services/auth", () => ({ requireAuth, getUserId: vi.fn() }));

beforeEach(() => {
    vi.resetAllMocks();
    requireAuth.mockResolvedValue("signed-in-user");
    from.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.upsert.mockReturnValue(query);
    query.update.mockReturnValue(query);
    query.single.mockResolvedValue({ data: { user_id: "signed-in-user" }, error: null });
});

describe("Planner degree persistence", () => {
    it("loads saved mode and labels for the authenticated user", async () => {
        query.maybeSingle.mockResolvedValue({
            data: { gpa_tracking_mode: "double", degree_1_name: "CS", degree_2_name: "Math" },
            error: null,
        });
        expect(await getPlannerSettings()).toEqual({
            gpaTrackingMode: "double",
            degree1Name: "CS",
            degree2Name: "Math",
        });
        expect(from).toHaveBeenCalledWith("planner_settings");
        expect(query.eq).toHaveBeenCalledWith("user_id", "signed-in-user");
    });

    it("uses defaults only when the user has no settings row", async () => {
        query.maybeSingle.mockResolvedValue({ data: null, error: null });
        expect(await getPlannerSettings()).toEqual(DEFAULT_PLANNER_SETTINGS);
        query.maybeSingle.mockResolvedValue({
            data: null,
            error: new Error("Database unavailable"),
        });
        await expect(getPlannerSettings()).rejects.toThrow("Database unavailable");
    });

    it("upserts the mode and both names together without updating module assignments", async () => {
        await savePlannerSettings({
            gpaTrackingMode: "single",
            degree1Name: "CS",
            degree2Name: "Math",
        });
        expect(from).toHaveBeenCalledExactlyOnceWith("planner_settings");
        expect(query.upsert).toHaveBeenCalledWith({
            user_id: "signed-in-user",
            gpa_tracking_mode: "single",
            degree_1_name: "CS",
            degree_2_name: "Math",
        });
    });

    it("updates only the selected module for the authenticated user", async () => {
        await updatePlannerModuleDegreeDB("CS1101S", "degree1");
        expect(from).toHaveBeenCalledWith("planner_modules");
        expect(query.update).toHaveBeenCalledWith({ degree_assignment: "degree1" });
        expect(query.eq).toHaveBeenCalledWith("user_id", "signed-in-user");
        expect(query.eq).toHaveBeenCalledWith("module_code", "CS1101S");
    });

    it("propagates write errors so the UI can roll back", async () => {
        query.single.mockResolvedValue({ data: null, error: new Error("Write failed") });
        await expect(savePlannerSettings(DEFAULT_PLANNER_SETTINGS)).rejects.toThrow("Write failed");
        await expect(updatePlannerModuleDegreeDB("CS1101S", "degree2")).rejects.toThrow(
            "Write failed"
        );
    });

    it("does not read or write without authentication", async () => {
        requireAuth.mockRejectedValue(new Error("Authentication required"));
        await expect(getPlannerSettings()).rejects.toThrow("Authentication required");
        await expect(savePlannerSettings(DEFAULT_PLANNER_SETTINGS)).rejects.toThrow(
            "Authentication required"
        );
        await expect(updatePlannerModuleDegreeDB("CS1101S", "both")).rejects.toThrow(
            "Authentication required"
        );
        expect(from).not.toHaveBeenCalled();
    });
});
