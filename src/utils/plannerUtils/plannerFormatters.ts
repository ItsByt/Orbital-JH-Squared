import { TOTAL_PLANNER_YEARS } from "@/config/constants";
import type { ModuleDetails, PlannerModule, SavedPlannerRow } from "@/types";
import {
    buildKeyFromDB,
    EXEMPTION_KEY,
    isExemptionKey,
    isExemptionYearSemValue,
    SEMESTER_CODE_MAP,
} from "./semesterKeyUtils";

// Formats NUSMods API information into PlannerModule
export function buildPlannerModule(
    details: ModuleDetails,
    displayOrder: number,
    semesterKey: string
): PlannerModule {
    const availableSemesters = details.semesterData.map((s) => s.semester);

    return {
        moduleCode: details.moduleCode,
        title: details.title,
        moduleCredit: Number(details.moduleCredit) || 0,
        displayOrder: displayOrder,
        availableSemesters: availableSemesters,
        isExemption: isExemptionKey(semesterKey),
        excludeFromTotal: false,
        hidePreReqWarning: false,
        isCustom: false,
        grade: undefined,
        degreeAssignment: "both",
    };
}

// Formats a single row of Supabase information into a PlannerModule
export function formatToPlannerModule(row: SavedPlannerRow): PlannerModule {
    const isExemption = isExemptionYearSemValue(row.year, row.semester);

    return {
        moduleCode: row.module_code,
        title: row.title,
        moduleCredit: row.module_credit,
        displayOrder: row.display_order,
        availableSemesters: row.available_semesters,
        isExemption: isExemption,
        excludeFromTotal: row.exclude_from_total,
        hidePreReqWarning: row.hide_pre_req_warning,
        isCustom: row.is_custom,
        grade: row.grade ?? undefined,
        degreeAssignment: row.degree_assignment ?? "both",
    };
}

// Formats PlannerModule information to be stored in Supabase
export function formatForPlannerDatabase(
    userId: string,
    module: PlannerModule,
    year: number,
    semester: number
) {
    return {
        user_id: userId,
        module_code: module.moduleCode,
        title: module.title,
        module_credit: module.moduleCredit,
        year: year,
        semester: semester,
        display_order: module.displayOrder,
        available_semesters: module.availableSemesters,
        exclude_from_total: module.excludeFromTotal,
        hide_pre_req_warning: module.hidePreReqWarning,
        is_custom: module.isCustom,
        grade: module.grade ?? null,
        degree_assignment: module.degreeAssignment ?? "both",
    };
}

// Building a Custom Planner Module
export function buildCustomPlannerModule(
    moduleCode: string,
    title: string,
    credits: number,
    displayOrder: number,
    semesterKey: string
): PlannerModule {
    return {
        moduleCode: moduleCode.toUpperCase().trim(),
        title: title.trim(),
        moduleCredit: credits,
        displayOrder: displayOrder,
        availableSemesters: [], // Custom modules don't have official semester constraints
        isExemption: isExemptionKey(semesterKey),
        excludeFromTotal: false,
        hidePreReqWarning: true, // Hide warnings for custom modules
        isCustom: true,
        grade: undefined,
        degreeAssignment: "both",
    };
}

// Formats an Empty Planner Data Board
export function generateEmptyBoard(): Record<string, PlannerModule[]> {
    const board: Record<string, PlannerModule[]> = {};
    const suffixes = Object.keys(SEMESTER_CODE_MAP).filter((key) => key !== "EXEMPTIONS");

    for (let year = 1; year <= TOTAL_PLANNER_YEARS; year++) {
        suffixes.forEach((suffix) => {
            board[`Y${year}${suffix}`] = [];
        });
    }

    board[EXEMPTION_KEY] = [];
    return board;
}

// Formats rows of Supabase data into the Data Board for the planner to use directly
export function formatPlannerBoard(savedRows: SavedPlannerRow[]): Record<string, PlannerModule[]> {
    const board = generateEmptyBoard();

    savedRows.forEach((row) => {
        const key = buildKeyFromDB(row.year, row.semester);

        if (board[key]) {
            board[key].push(formatToPlannerModule(row));
        }
    });

    // Sort every column by display order
    Object.keys(board).forEach((key) => {
        board[key].sort((a, b) => a.displayOrder - b.displayOrder);
    });

    return board;
}

// Get the next Display Order for showing on Planner
export function getNextDisplayOrder(currentModules: PlannerModule[]): number {
    if (currentModules.length === 0) return 0;

    // Find the highest displayOrder currently in the list, then add 1
    const maxOrder = Math.max(...currentModules.map((m) => m.displayOrder ?? 0));
    return maxOrder + 1;
}
