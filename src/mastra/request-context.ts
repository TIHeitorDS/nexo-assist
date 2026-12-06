import { z } from "zod";

export const authenticatedEmployeeContextSchema = z.object({
  employeeId: z.string().min(1),
  employeeName: z.string().min(1).optional(),
  employeeEmail: z.string().min(1).optional(),
  employeeDepartment: z.string().min(1).optional(),
  employeeOs: z.enum(["Windows 11", "Windows 10", "macOS"]).optional(),
});

export type NexoAssistRequestContext = z.infer<
  typeof authenticatedEmployeeContextSchema
>;
