import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Read-only admin-role check. Privileges are never granted by a sign-in flow. */
export const claimAdminAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    if (!userId) return { isAdmin: false };

    const db = context.supabase;

    const { data: mine, error: mineError } = await db
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();

    if (mineError) {
      console.error("[admin-access] role check error:", mineError.message);
      throw new Error("Unable to verify access. Please try again.");
    }

    return { isAdmin: Boolean(mine) };
  });
