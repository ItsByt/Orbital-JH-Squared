import { describe, it, expect } from "vitest";
import { calculateGpaSummaries, calculateStatistics } from "../gpaCalculator";
import { DEFAULT_PLANNER_SETTINGS } from "@/config/planner";
import type { PlannerModule } from "@/types";

// Factory function to create mock modules easily.
const createMockModule = (overrides: Partial<PlannerModule>): PlannerModule => ({
    moduleCode: "MOCK1000",
    title: "Mock Module",
    moduleCredit: 4,
    displayOrder: 0,
    availableSemesters: [1, 2],
    isExemption: false,
    excludeFromTotal: false,
    hidePreReqWarning: false,
    isCustom: false,
    grade: undefined,
    ...overrides,
});

describe("GPA Calculator (calculateStatistics)", () => {
    describe("Degree assignments", () => {
        const modules = [
            createMockModule({ moduleCredit: 4, grade: "A", degreeAssignment: "degree1" }),
            createMockModule({ moduleCredit: 8, grade: "B", degreeAssignment: "degree2" }),
            createMockModule({ moduleCredit: 2, grade: "A-", degreeAssignment: "both" }),
        ];

        it("weights shared modules in full in each degree and counts them once overall", () => {
            expect(calculateStatistics(modules, "degree1")).toMatchObject({
                gpa: 4.83,
                gpaAttemptedUnits: 6,
                totalCompletedUnits: 6,
            });
            expect(calculateStatistics(modules, "degree2")).toMatchObject({
                gpa: 3.7,
                gpaAttemptedUnits: 10,
                totalCompletedUnits: 10,
            });
            expect(calculateStatistics(modules)).toMatchObject({
                gpa: 4.07,
                gpaAttemptedUnits: 14,
                totalCompletedUnits: 14,
            });
        });

        it("defaults legacy modules to both degrees", () => {
            const legacy = [createMockModule({ grade: "A" })];
            expect(calculateStatistics(legacy, "degree1").gpa).toBe(5);
            expect(calculateStatistics(legacy, "degree2").gpa).toBe(5);
        });

        it("preserves grade, S/U, exemption, and exclusion rules within each degree", () => {
            const mixed = [
                createMockModule({ grade: "A", degreeAssignment: "degree1" }),
                createMockModule({ grade: "F", degreeAssignment: "degree1" }),
                createMockModule({ grade: "S", degreeAssignment: "both" }),
                createMockModule({ grade: "U", degreeAssignment: "degree2" }),
                createMockModule({ grade: "CS", isExemption: true, degreeAssignment: "degree2" }),
                createMockModule({ grade: "A", excludeFromTotal: true }),
                createMockModule({ grade: undefined }),
                createMockModule({ grade: "INVALID" }),
            ];
            expect(calculateStatistics(mixed, "degree1")).toEqual({
                gpa: 2.5,
                gpaAttemptedUnits: 8,
                totalCompletedUnits: 8,
                suUsedCount: 1,
            });
            expect(calculateStatistics(mixed, "degree2")).toEqual({
                gpa: null,
                gpaAttemptedUnits: 0,
                totalCompletedUnits: 8,
                suUsedCount: 2,
            });
        });

        it("returns no GPA for a degree with no assigned graded credits", () => {
            expect(calculateStatistics([modules[0]], "degree2").gpa).toBeNull();
            expect(
                calculateStatistics([createMockModule({ grade: "A", moduleCredit: 0 })], "degree1")
                    .gpa
            ).toBeNull();
        });

        it("switches summaries without mutating assignments and uses custom degree names", () => {
            const snapshot = structuredClone(modules);
            expect(calculateGpaSummaries(modules, DEFAULT_PLANNER_SETTINGS)).toEqual([
                { id: "overall", name: null, gpa: 4.07 },
            ]);
            expect(
                calculateGpaSummaries(modules, {
                    gpaTrackingMode: "double",
                    degree1Name: "CS",
                    degree2Name: "Math",
                })
            ).toEqual([
                { id: "degree1", name: "CS", gpa: 4.83 },
                { id: "degree2", name: "Math", gpa: 3.7 },
            ]);
            expect(modules).toEqual(snapshot);
        });
    });

    describe("Standard GPA & Unit Calculation", () => {
        it("should return null GPA and 0 units for an empty planner", () => {
            const stats = calculateStatistics([]);
            expect(stats.gpa).toBeNull();
            expect(stats.totalCompletedUnits).toBe(0);
            expect(stats.suUsedCount).toBe(0);
        });

        it("should correctly calculate GPA for standard graded modules", () => {
            const modules = [
                createMockModule({ moduleCredit: 4, grade: "A+" }), // QualityPoints = 5.0 * 4 = 20
                createMockModule({ moduleCredit: 4, grade: "B" }), // QualityPoints = 3.5 * 4 = 14
            ];

            const stats = calculateStatistics(modules);

            // Total QualityPoints = 34. Attempted Units = 8. GPA = 34 / 8 = 4.25
            expect(stats.gpa).toBeCloseTo(4.25);
            expect(stats.totalCompletedUnits).toBe(8);
        });

        it("should factor 'F' grades into GPA but NOT grant earned units", () => {
            const modules = [
                createMockModule({ moduleCredit: 4, grade: "A" }), // QualityPoints = 5.0 * 4 = 20
                createMockModule({ moduleCredit: 4, grade: "F" }), // QualityPoints = 0.0 * 4 = 0
            ];

            const stats = calculateStatistics(modules);

            // QualityPoints = 20. Attempted = 8. GPA = 2.5. Earned Units = 4 (Only the 'A')
            expect(stats.gpa).toBeCloseTo(2.5);
            expect(stats.totalCompletedUnits).toBe(4);
        });
    });

    describe("Pass/Fail, S/U, and Exemption Edge Cases", () => {
        it("should grant units but not affect GPA for 'CS' grades", () => {
            const modules = [
                createMockModule({ moduleCredit: 4, grade: "A" }),
                createMockModule({ moduleCredit: 4, grade: "CS" }),
            ];

            const stats = calculateStatistics(modules);

            expect(stats.gpa).toBeCloseTo(5.0);
            expect(stats.totalCompletedUnits).toBe(8);
        });

        it("should track S/U usage correctly", () => {
            const modules = [
                createMockModule({ moduleCredit: 4, grade: "S" }),
                createMockModule({ moduleCredit: 4, grade: "U" }),
                createMockModule({ moduleCredit: 4, grade: "CS" }), // Not an SU
            ];

            const stats = calculateStatistics(modules);

            expect(stats.suUsedCount).toBe(2);
            expect(stats.totalCompletedUnits).toBe(8);
            expect(stats.gpa).toBeNull();
        });

        it("should NOT grant units for ungraded exemptions (e.g., MA1301 prerequisite fulfillment)", () => {
            const modules = [
                createMockModule({
                    moduleCode: "MA1301",
                    moduleCredit: 4,
                    isExemption: true,
                    grade: undefined,
                }),
            ];

            const stats = calculateStatistics(modules);

            expect(stats.totalCompletedUnits).toBe(0);
            expect(stats.gpa).toBeNull();
        });

        it("should grant units for exemptions graded (e.g., Poly APCs / CS1010X)", () => {
            const modules = [
                createMockModule({
                    moduleCode: "APC",
                    moduleCredit: 20,
                    isExemption: true,
                    grade: "CS",
                }),
                createMockModule({
                    moduleCode: "CS1010X",
                    moduleCredit: 4,
                    isExemption: true,
                    grade: "D+",
                }),
            ];

            const stats = calculateStatistics(modules);

            expect(stats.totalCompletedUnits).toBe(24);
            expect(stats.gpa).toBe(1.5);
        });
    });

    describe("Exclusions", () => {
        it("should completely ignore modules where excludeFromTotal is true", () => {
            const modules = [
                createMockModule({ moduleCredit: 2, grade: "A-" }),
                createMockModule({ moduleCredit: 4, grade: "A+", excludeFromTotal: true }),
            ];

            const stats = calculateStatistics(modules);

            expect(stats.gpa).toBeCloseTo(4.5);
            expect(stats.totalCompletedUnits).toBe(2);
        });
    });
});
