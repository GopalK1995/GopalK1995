"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { THEME_COOKIE, isTheme, themeSwitchEnabled } from "./theme";

export type SetThemeResult = { ok: boolean; reason?: "invalid" | "unavailable" };

/** Writes the gcrm_theme cookie. Refused while the switch is off. Storing it on the profile is a later step (needs a column, so a migration). No UI calls this yet. */
export async function setTheme(theme: string): Promise<SetThemeResult> {
  if (!isTheme(theme)) return { ok: false, reason: "invalid" };
  if (!themeSwitchEnabled()) return { ok: false, reason: "unavailable" };
  (await cookies()).set(THEME_COOKIE, theme, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  return { ok: true };
}
