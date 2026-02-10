import { tool } from "ai";
import { z } from "zod";
import { spawnSync } from "node:child_process";

export const analyzeTool = tool({
  description:
    "Execute Python code for data analysis, calculations, or processing. The LLM writes Python code, and this tool runs it and returns the output.",
  parameters: z.object({
    code: z.string().min(1).describe("Python code to execute"),
    timeoutMs: z
      .number()
      .int()
      .min(1000)
      .max(30000)
      .optional()
      .default(10000)
      .describe("Execution timeout in milliseconds (default 10000)"),
  }),
  execute: async ({ code, timeoutMs }) => {
    // Run with -c to keep it simple. Use spawnSync to avoid shell escaping issues.
    try {
      const result = spawnSync("python3", ["-c", code], {
        timeout: timeoutMs ?? 10000,
        encoding: "utf-8",
        maxBuffer: 10 * 1024 * 1024, // 10MB
      });

      const stdout = result.stdout ?? "";
      const stderr = result.stderr ?? "";

      // Timeout case: node sets an error + signal
      if (result.error) {
        const msg = result.error.message || String(result.error);

        // Common errors: ENOENT (python not found), ETIMEDOUT
        return {
          stdout,
          stderr: stderr || msg,
          exitCode: result.status ?? 1,
          error: msg,
        };
      }

      return {
        stdout,
        stderr,
        exitCode: result.status ?? 0,
      };
    } catch (err: any) {
      return {
        stdout: "",
        stderr: err?.message ?? String(err),
        exitCode: 1,
        error: err?.message ?? String(err),
      };
    }
  },
});
