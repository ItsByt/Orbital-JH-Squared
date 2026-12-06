import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import Planner from "@/pages/webpages/Planner";
import { usePlannerStore } from "@/store/usePlannerStore";
import { DEFAULT_PLANNER_SETTINGS } from "@/config/planner";
import type { PlannerSettings, SavedPlannerRow } from "@/types";
import * as db from "@/services/plannerDB";

vi.mock("@/services/plannerDB", () => ({
    getPlannerModules: vi.fn(),
    getPlannerSettings: vi.fn(),
    savePlannerSettings: vi.fn(),
    updatePlannerModuleDegreeDB: vi.fn(),
    updatePlannerModuleGradeDB: vi.fn(),
    addToPlannerModuleDB: vi.fn(),
    removeFromPlannerModuleDB: vi.fn(),
    setExcludeInPlannerModuleDB: vi.fn(),
    setPrereqWarningInPlannerModuleDB: vi.fn(),
    massUpdatePlannerModuleDB: vi.fn(),
    clearPlannerColumnDBBySemesterKey: vi.fn(),
}));
vi.mock("@/services/nusmods", () => ({
    getModule: vi.fn().mockResolvedValue(null),
    getModuleList: vi.fn().mockResolvedValue([]),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

let savedSettings: PlannerSettings;
let savedRows: SavedPlannerRow[];
let client: QueryClient;

function row(moduleCode: string, grade: string, year = 1): SavedPlannerRow {
    return {
        id: moduleCode,
        user_id: "user-1",
        created_at: "2026-12-06",
        year,
        semester: 1,
        module_code: moduleCode,
        title: `${moduleCode} course`,
        module_credit: 4,
        display_order: 0,
        available_semesters: [1, 2],
        exclude_from_total: false,
        hide_pre_req_warning: false,
        is_custom: false,
        grade,
        // Deliberately omit degree_assignment to cover existing users' modules.
    };
}

async function openPlanner() {
    client = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const view = render(
        <QueryClientProvider client={client}>
            <Planner />
        </QueryClientProvider>
    );
    await screen.findByLabelText("GPA tracking");
    return view;
}

async function setMode(user: ReturnType<typeof userEvent.setup>, mode: "single" | "double") {
    const select = screen.getByLabelText("GPA tracking");
    await waitFor(() => expect(select).toBeEnabled());
    await user.selectOptions(select, mode);
    await waitFor(() => expect(select).toBeEnabled());
    expect(savedSettings.gpaTrackingMode).toBe(mode);
}

beforeEach(() => {
    vi.clearAllMocks();
    usePlannerStore.getState().resetStore();
    savedSettings = { ...DEFAULT_PLANNER_SETTINGS };
    savedRows = [row("CS1101S", "A"), row("MA1521", "B"), row("GEA1000", "A-", 2)];
    vi.mocked(db.getPlannerModules).mockImplementation(async () => structuredClone(savedRows));
    vi.mocked(db.getPlannerSettings).mockImplementation(async () => ({ ...savedSettings }));
    vi.mocked(db.savePlannerSettings).mockImplementation(async (settings) => {
        savedSettings = { ...settings };
    });
    vi.mocked(db.updatePlannerModuleDegreeDB).mockImplementation(async (code, assignment) => {
        savedRows = savedRows.map((module) =>
            module.module_code === code ? { ...module, degree_assignment: assignment } : module
        );
    });
});

afterEach(() => {
    cleanup();
    client?.clear();
    usePlannerStore.getState().resetStore();
});

describe("Planner degree tracking", () => {
    it("calculates all GPA displays and remembers assignments and names across toggles and reloads", async () => {
        const user = userEvent.setup();
        const view = await openPlanner();
        expect(screen.getByTestId("global-gpa")).toHaveTextContent("4.33");
        expect(screen.queryByLabelText("Degree assignment for CS1101S")).not.toBeInTheDocument();

        await setMode(user, "double");
        expect(screen.getByLabelText("Degree assignment for CS1101S")).toHaveValue("both");
        expect(screen.getByTestId("global-gpa-degree1")).toHaveTextContent("4.33");
        expect(screen.getByTestId("global-gpa-degree2")).toHaveTextContent("4.33");

        await user.click(screen.getByRole("button", { name: "Name degrees" }));
        await user.clear(screen.getByLabelText("Degree 1 name"));
        await user.type(screen.getByLabelText("Degree 1 name"), " CS ");
        await user.clear(screen.getByLabelText("Degree 2 name"));
        await user.type(screen.getByLabelText("Degree 2 name"), "Math");
        await user.click(screen.getByRole("button", { name: "Save names" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(savedSettings).toMatchObject({ degree1Name: "CS", degree2Name: "Math" });

        await user.selectOptions(screen.getByLabelText("Degree assignment for CS1101S"), "degree1");
        await waitFor(() =>
            expect(screen.getByLabelText("Degree assignment for CS1101S")).toBeEnabled()
        );
        await user.selectOptions(screen.getByLabelText("Degree assignment for MA1521"), "degree2");
        await waitFor(() =>
            expect(screen.getByLabelText("Degree assignment for MA1521")).toBeEnabled()
        );

        expect(screen.getByTestId("global-gpa-degree1")).toHaveTextContent("4.75");
        expect(screen.getByTestId("global-gpa-degree2")).toHaveTextContent("4.00");
        expect(screen.getByTestId("year-gpa-1")).toHaveTextContent("CS Cumulative GPA: 5.00");
        expect(screen.getByTestId("year-gpa-1")).toHaveTextContent("Math Cumulative GPA: 3.50");
        expect(screen.getByTestId("year-gpa-2")).toHaveTextContent("CS Cumulative GPA: 4.75");
        expect(screen.getByTestId("semester-gpa-Y1S1")).toHaveTextContent("Math GPA: 3.50");
        expect(screen.getByTestId("global-units")).toHaveTextContent(/12\s*\/\s*12/);

        await setMode(user, "single");
        expect(screen.getByTestId("global-gpa")).toHaveTextContent("4.33");
        expect(screen.getByTestId("year-gpa-1")).toHaveTextContent("Cumulative GPA: 4.25");
        expect(screen.queryByLabelText("Degree assignment for CS1101S")).not.toBeInTheDocument();
        expect(savedRows[0].degree_assignment).toBe("degree1");

        // A new store and query client emulate a fresh sign-in/page reload in single mode.
        view.unmount();
        client.clear();
        act(() => usePlannerStore.getState().resetStore());
        await openPlanner();
        expect(screen.getByLabelText("GPA tracking")).toHaveValue("single");
        await setMode(user, "double");
        expect(screen.getByLabelText("Degree assignment for CS1101S")).toHaveValue("degree1");
        expect(screen.getByLabelText("Degree assignment for MA1521")).toHaveValue("degree2");
        expect(
            within(screen.getByLabelText("Degree assignment for MA1521")).getByRole("option", {
                name: "Math only",
            })
        ).toBeInTheDocument();
        expect(screen.getByTestId("global-gpa-degree1")).toHaveTextContent("4.75");

        await user.selectOptions(screen.getByLabelText("Degree assignment for CS1101S"), "both");
        await waitFor(() =>
            expect(screen.getByLabelText("Degree assignment for CS1101S")).toBeEnabled()
        );
        expect(screen.getByTestId("global-gpa-degree2")).toHaveTextContent("4.33");
    });

    it("rolls back failed mode and module saves and shows an error", async () => {
        const user = userEvent.setup();
        await openPlanner();
        vi.mocked(db.savePlannerSettings).mockRejectedValueOnce(new Error("Offline"));
        await user.selectOptions(screen.getByLabelText("GPA tracking"), "double");
        await waitFor(() => expect(screen.getByLabelText("GPA tracking")).toHaveValue("single"));
        expect(toast.error).toHaveBeenCalledWith("Failed to save GPA settings", expect.anything());

        await setMode(user, "double");
        vi.mocked(db.updatePlannerModuleDegreeDB).mockRejectedValueOnce(new Error("Offline"));
        await user.selectOptions(screen.getByLabelText("Degree assignment for CS1101S"), "degree1");
        await waitFor(() =>
            expect(screen.getByLabelText("Degree assignment for CS1101S")).toHaveValue("both")
        );
        expect(toast.error).toHaveBeenCalledWith(
            "Failed to save degree selection",
            expect.anything()
        );
        expect(savedRows[0].degree_assignment).toBeUndefined();
    });

    it("keeps assignments when renaming degrees and restores defaults for blank names", async () => {
        savedSettings.gpaTrackingMode = "double";
        savedRows[0].degree_assignment = "degree1";
        const user = userEvent.setup();
        await openPlanner();
        await user.click(screen.getByRole("button", { name: "Name degrees" }));
        await user.clear(screen.getByLabelText("Degree 1 name"));
        await user.type(screen.getByLabelText("Degree 1 name"), "Computer Science");
        await user.clear(screen.getByLabelText("Degree 2 name"));
        await user.type(screen.getByLabelText("Degree 2 name"), "   ");
        await user.click(screen.getByRole("button", { name: "Save names" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(savedSettings.degree1Name).toBe("Computer Science");
        expect(savedSettings.degree2Name).toBe("Degree 2");
        expect(savedRows[0].degree_assignment).toBe("degree1");
    });

    it("keeps the name dialog open on a failed save and allows retry", async () => {
        savedSettings.gpaTrackingMode = "double";
        const user = userEvent.setup();
        await openPlanner();
        await user.click(screen.getByRole("button", { name: "Name degrees" }));
        await user.clear(screen.getByLabelText("Degree 1 name"));
        await user.type(screen.getByLabelText("Degree 1 name"), "CS");
        vi.mocked(db.savePlannerSettings).mockRejectedValueOnce(new Error("Offline"));
        await user.click(screen.getByRole("button", { name: "Save names" }));
        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Save names" })).toBeEnabled()
        );
        expect(screen.getByLabelText("Degree 1 name")).toHaveValue("CS");
        expect(savedSettings.degree1Name).toBe("Degree 1");
        await user.click(screen.getByRole("button", { name: "Save names" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(savedSettings.degree1Name).toBe("CS");
    });

    it("loads assignments for custom modules and exemptions, and shows no GPA for an empty degree", async () => {
        savedSettings.gpaTrackingMode = "double";
        savedRows = [
            { ...row("CUSTOM1", "A"), is_custom: true, degree_assignment: "degree1" },
            { ...row("APC", "CS", 0), semester: 0, degree_assignment: "degree1" },
        ];
        await openPlanner();
        expect(screen.getByLabelText("Degree assignment for CUSTOM1")).toHaveValue("degree1");
        expect(screen.getByLabelText("Degree assignment for APC")).toHaveValue("degree1");
        expect(screen.getByTestId("global-gpa-degree1")).toHaveTextContent("5.00");
        expect(screen.getByTestId("global-gpa-degree2")).toHaveTextContent("—");
        expect(screen.getByTestId("exemption-gpa")).toHaveTextContent("Degree 2 GPA: —");
    });

    it("shows a retryable load error instead of silently overwriting saved settings", async () => {
        vi.mocked(db.getPlannerSettings).mockRejectedValueOnce(new Error("Unavailable"));
        client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(
            <QueryClientProvider client={client}>
                <Planner />
            </QueryClientProvider>
        );
        await screen.findByRole("alert");
        expect(screen.queryByLabelText("GPA tracking")).not.toBeInTheDocument();
        await userEvent.setup().click(screen.getByRole("button", { name: "Retry" }));
        await screen.findByLabelText("GPA tracking");
    });
});
