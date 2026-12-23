import { ZodError } from "zod";

export const errorHandler = (err: any, _req: any, res: any, _next: any) => {
  if (err instanceof ZodError) {
    return res
      .status(400)
      .json({ success: false, message: err.issues[0].message });
  }
  if (err.code === 11000) {
    return res
      .status(409)
      .json({ success: false, message: "Already exists (duplicate value)" });
  }
  res
    .status(err.status || 500)
    .json({ success: false, message: err.message || "Server error" });
};