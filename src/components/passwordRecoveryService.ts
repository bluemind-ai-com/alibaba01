export type RecoveryAction = "send" | "verify" | "save" | "resend";
export type RecoveryResult = "success" | "invalid_code" | "unavailable";

// The development adapter is deliberately removed from production builds.
export async function recoverPassword(action: RecoveryAction, code: string): Promise<RecoveryResult> {
  await new Promise(resolve => window.setTimeout(resolve, 320));
  if (!import.meta.env.DEV) return "unavailable";
  if (action === "verify" && code !== "123456") return "invalid_code";
  return "success";
}
