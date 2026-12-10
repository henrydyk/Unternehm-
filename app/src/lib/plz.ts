/**
 * Einzugsgebiet: Liste aus PLZ oder PLZ-Anfängen ("80", "813", "85521").
 * Leere Liste = kein Einschränkung.
 */
export function imEinzugsgebiet(plz: string, gebiet: string[] | null | undefined): boolean {
  if (!gebiet || gebiet.length === 0) return true;
  const p = plz.trim();
  return gebiet.some((g) => g.trim() !== "" && p.startsWith(g.trim()));
}
