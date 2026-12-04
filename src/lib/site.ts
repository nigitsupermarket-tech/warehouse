// Branding (name, logo, favicon, colour) comes from the same public /settings the supermarket uses,
// so changing it once in the store admin changes it here too. Kept in localStorage so it paints instantly.
export interface Site { name: string; logo: string | null; favicon: string | null; primary: string | null }
export const DEFAULT_SITE: Site = { name: "NigitTriple", logo: null, favicon: null, primary: null };

const url = (v: unknown) => (typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? v.trim() : null);
const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim() : null);

export function siteFrom(res: any): Site {
  const s = res?.data?.settings;
  if (!s || typeof s !== "object") return { ...DEFAULT_SITE };
  const name = typeof s.siteName === "string" && s.siteName.trim() ? s.siteName.trim() : DEFAULT_SITE.name;
  return { name, logo: url(s.logo), favicon: url(s.favicon), primary: hex(s.primaryColor) };
}
