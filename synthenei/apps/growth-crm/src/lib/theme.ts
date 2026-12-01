// Per-user theme preference (AUD-182 groundwork). Mirrors src/i18n/config.ts: cookie first, then the profile value, then the default.
// No switcher UI exists yet and the switch is OFF (themeSwitchEnabled), so every visitor gets the light default until the owner turns it on.
// The theme is applied as <html data-theme="name"> (nothing for light, the default); the token sets live in src/styles/tokens.css.
export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "light";
export const THEME_COOKIE = "gcrm_theme";
/** The value of <meta name="theme-color"> per theme (the browser chrome colour); light matches --navy-900's role at the top of the app. */
export const THEME_COLOR: Record<Theme, string> = { light: "#0e2236", dark: "#0a121c" };

export const isTheme = (v: unknown): v is Theme => typeof v === "string" && (THEMES as readonly string[]).includes(v);

/** Themes are ignored (always light) until NEXT_PUBLIC_THEME_SWITCH=1, so a stray cookie cannot flip the product before dark is reviewed. */
export const themeSwitchEnabled = () => process.env.NEXT_PUBLIC_THEME_SWITCH === "1";

/** cookie (explicit choice on this device), then the profile value (follows the user across devices; the column is a later migration), then light. */
export function resolveTheme(cookieValue?: string | null, profileTheme?: string | null, enabled = themeSwitchEnabled()): Theme {
  if (!enabled) return DEFAULT_THEME;
  return isTheme(cookieValue) ? cookieValue : isTheme(profileTheme) ? profileTheme : DEFAULT_THEME;
}

/** The html attribute for a theme: undefined for the default so the plain :root tokens apply and no attribute is rendered. */
export const themeAttr = (t: Theme): Theme | undefined => (t === DEFAULT_THEME ? undefined : t);
