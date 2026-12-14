/** Site looks. "cvai" is the original paper look; "pixelbytes" matches pixelbytes.net (dark). */
export const SKINS = ["cvai", "pixelbytes"] as const;
export type Skin = (typeof SKINS)[number];

/** Browser storage key for a visitor's own choice; absent means "use the site default". */
export const SKIN_STORAGE_KEY = "cvai-skin";

export function isSkin(value: unknown): value is Skin {
  return typeof value === "string" && (SKINS as readonly string[]).includes(value);
}

/** The operator's default for everyone, from CVAI_SKIN (unset or unknown = "cvai"). */
export function defaultSkin(env: Record<string, string | undefined> = process.env): Skin {
  const value = env.CVAI_SKIN?.trim();
  return isSkin(value) ? value : "cvai";
}

/**
 * Runs in <head> before first paint so a visitor's saved look never flashes the default.
 * Plain, dependency-free and guarded: storage can be blocked (private modes) and must not break the page.
 */
export const SKIN_BOOT_SCRIPT = `try{var s=localStorage.getItem(${JSON.stringify(SKIN_STORAGE_KEY)});if(${JSON.stringify(SKINS)}.indexOf(s)>-1)document.documentElement.dataset.skin=s}catch(e){}`;
