// Normalise to digits-only international format (Evolution expects e.g. 919876543210).
export function normalizePhone(raw: string, defaultCountry = process.env.DEFAULT_COUNTRY_CODE || ''): string | null {
  let d = String(raw ?? '').replace(/[^\d+]/g, '');
  const hasPlus = d.startsWith('+');
  d = d.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (!hasPlus && defaultCountry && d.length <= 10) d = defaultCountry.replace(/\D/g, '') + d.replace(/^0+/, '');
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export function render(tpl: string, vars: Record<string, string | undefined>): string {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? '');
}
