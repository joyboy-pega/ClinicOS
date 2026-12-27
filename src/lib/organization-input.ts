import { z } from "zod";

export const organizationInput = z.object({
  name: z.string().trim().min(2).max(120),
  branchName: z.string().trim().min(2).max(120),
});
