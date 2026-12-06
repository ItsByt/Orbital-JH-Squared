import { create } from "zustand";
import type { DegreeAssignment, PlannerModule, PlannerSettings } from "@/types";
import { DEFAULT_PLANNER_SETTINGS } from "@/config/planner";
import { generateEmptyBoard } from "@/utils/plannerUtils/plannerFormatters";
import { isExemptionKey, isCustomSemesterKey } from "@/utils/plannerUtils/semesterKeyUtils";

const initialState = {
    board: generateEmptyBoard(),
    dragState: { draggingModuleCode: null as string | null, isOverInvalidSem: false },
    visibleCustomColumns: [] as string[],
    settings: { ...DEFAULT_PLANNER_SETTINGS },
};

interface PlannerState {
    settings: PlannerSettings;
    setSettings: (settings: PlannerSettings) => void;
    setModuleDegree: (moduleCode: string, assignment: DegreeAssignment) => void;
    // board key format: "Y1S1"
    board: Record<string, PlannerModule[]>;
    dragState: { draggingModuleCode: string | null; isOverInvalidSem: boolean };

    setBoard: (board: Record<string, PlannerModule[]>) => void;
    setDragState: (state: { draggingModuleCode: string | null; isOverInvalidSem: boolean }) => void;
    setSemesterData: (semesterKey: string, modules: PlannerModule[]) => void;

    addModule: (semesterKey: string, module: PlannerModule) => void;
    removeModule: (semesterKey: string, moduleId: string) => void;
    moveModule: (fromSem: string, toSem: string, fromIndex: number, toIndex: number) => void;

    toggleExcludeFromTotal: (semesterKey: string, moduleCode: string) => void;

    visibleCustomColumns: string[];
    showCustomColumn: (semesterKey: string) => void;
    clearColumn: (semesterKey: string) => void;
    clearAndHideColumn: (semesterKey: string) => void;

    togglePrereqWarning: (semesterKey: string, moduleCode: string) => void;

    resetStore: () => void;

    setModuleGrade: (semesterKey: string, moduleCode: string, grade: string | undefined) => void;
}

export const usePlannerStore = create<PlannerState>((set) => ({
    ...initialState,

    setSettings: (settings) => set({ settings }),

    // Locate by code so an in-flight save/rollback also works after a module is moved.
    setModuleDegree: (moduleCode, degreeAssignment) =>
        set((state) => ({
            board: Object.fromEntries(
                Object.entries(state.board).map(([key, modules]) => [
                    key,
                    modules.map((mod) =>
                        mod.moduleCode === moduleCode ? { ...mod, degreeAssignment } : mod
                    ),
                ])
            ),
        })),

    setBoard: (board) =>
        set((state) => {
            const loadedCustomCols = Object.keys(board).filter(
                (key) => isCustomSemesterKey(key) && board[key].length > 0
            );

            const mergedColumns = Array.from(
                new Set([...state.visibleCustomColumns, ...loadedCustomCols])
            );

            return { board, visibleCustomColumns: mergedColumns };
        }),

    setDragState: (dragState) => set({ dragState }),

    setSemesterData: (semesterKey, modules) =>
        set((state) => ({
            board: { ...state.board, [semesterKey]: modules },
        })),

    addModule: (semesterKey, module) =>
        set((state) => {
            const isDuplicate = Object.values(state.board).some((sem) =>
                sem.some((m) => m.moduleCode === module.moduleCode)
            );

            if (isDuplicate) return state;

            return {
                board: {
                    ...state.board,
                    [semesterKey]: [...(state.board[semesterKey] || []), module],
                },
            };
        }),

    removeModule: (semesterKey, moduleCode) =>
        set((state) => ({
            board: {
                ...state.board,
                [semesterKey]: state.board[semesterKey].filter(
                    (mod) => mod.moduleCode !== moduleCode
                ),
            },
        })),

    // moveModule completely reassigns the arrays for the semesters involved
    moveModule: (fromSem, toSem, fromIndex, toIndex) =>
        set((state) => {
            const newBoard = { ...state.board };
            const sourceColumn = [...newBoard[fromSem]];
            const destColumn = fromSem === toSem ? sourceColumn : [...newBoard[toSem]];

            // Extract and move the module to the right position within destColumn
            const [movedModule] = sourceColumn.splice(fromIndex, 1);
            destColumn.splice(toIndex, 0, movedModule);

            // Update if the moved module is now an exemption
            movedModule.isExemption = isExemptionKey(toSem);
            if (!isExemptionKey(toSem)) movedModule.excludeFromTotal = false;

            // Update the displayOrder for every module in these columns
            sourceColumn.forEach((mod, index) => (mod.displayOrder = index));
            destColumn.forEach((mod, index) => (mod.displayOrder = index));

            // Update the board with the updated columns
            newBoard[fromSem] = sourceColumn;
            newBoard[toSem] = destColumn;
            return { board: newBoard };
        }),

    toggleExcludeFromTotal: (semesterKey: string, moduleCode: string) =>
        set((state) => ({
            board: {
                ...state.board,
                [semesterKey]: state.board[semesterKey].map((mod) =>
                    mod.moduleCode === moduleCode
                        ? { ...mod, excludeFromTotal: !mod.excludeFromTotal }
                        : mod
                ),
            },
        })),

    showCustomColumn: (semesterKey) =>
        set((state) => ({
            visibleCustomColumns: [...new Set([...state.visibleCustomColumns, semesterKey])],
        })),

    clearColumn: (semesterKey) =>
        set((state) => ({
            board: { ...state.board, [semesterKey]: [] },
        })),

    clearAndHideColumn: (semesterKey) =>
        set((state) => ({
            board: { ...state.board, [semesterKey]: [] },
            visibleCustomColumns: state.visibleCustomColumns.filter((k) => k !== semesterKey),
        })),

    togglePrereqWarning: (semesterKey, moduleCode) =>
        set((state) => ({
            board: {
                ...state.board,
                [semesterKey]: state.board[semesterKey].map((mod) =>
                    mod.moduleCode === moduleCode
                        ? { ...mod, hidePreReqWarning: !mod.hidePreReqWarning }
                        : mod
                ),
            },
        })),

    resetStore: () =>
        set({
            board: generateEmptyBoard(),
            dragState: { draggingModuleCode: null, isOverInvalidSem: false },
            visibleCustomColumns: [],
            settings: { ...DEFAULT_PLANNER_SETTINGS },
        }),

    setModuleGrade: (semesterKey, moduleCode, grade) =>
        set((state) => ({
            board: {
                ...state.board,
                [semesterKey]: state.board[semesterKey].map((mod) =>
                    mod.moduleCode === moduleCode ? { ...mod, grade } : mod
                ),
            },
        })),
}));
