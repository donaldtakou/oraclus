// Démo de paris sportifs avec points fictifs : aucun argent réel.
export type Outcome = "1" | "X" | "2";
export interface DemoMatch {
  id: string; league: string; home: string; away: string; kickoff: string;
  odds: Record<Outcome, number>;
}
export interface Selection { matchId: string; pick: Outcome; odds: number; }
export interface Ticket {
  id: string; stake: number; selections: Selection[]; totalOdds: number;
  potentialWin: number; status: "en_cours" | "gagne" | "perdu"; createdAt: string;
}

export const START_POINTS = 10000;
export const MIN_STAKE = 100;
export const MAX_SELECTIONS = 10;

export function combinedOdds(selections: Selection[]): number {
  if (!selections.length) return 0;
  return Math.round(selections.reduce((p, s) => p * s.odds, 1) * 100) / 100;
}

export function potentialWin(stake: number, selections: Selection[]): number {
  return Math.floor(stake * combinedOdds(selections));
}

export function validateTicket(stake: number, selections: Selection[], balance: number): string | null {
  if (!selections.length) return "Choisissez au moins un match.";
  if (selections.length > MAX_SELECTIONS) return `Maximum ${MAX_SELECTIONS} matchs par ticket.`;
  if (new Set(selections.map((s) => s.matchId)).size !== selections.length) return "Un seul choix par match.";
  if (!Number.isInteger(stake) || stake < MIN_STAKE) return `Mise minimum : ${MIN_STAKE} points.`;
  if (stake > balance) return "Points insuffisants.";
  return null;
}

/** Un ticket est gagné seulement si tous ses choix sont justes. */
export function settleTicket(t: Ticket, results: Record<string, Outcome>): Ticket {
  const won = t.selections.every((s) => results[s.matchId] === s.pick);
  return { ...t, status: won ? "gagne" : "perdu" };
}

export const DEMO_MATCHES: DemoMatch[] = [
  { id: "m1", league: "Ligue des Champions", home: "Real Madrid", away: "Manchester City", kickoff: "Mar. 20:00", odds: { "1": 2.45, X: 3.6, "2": 2.7 } },
  { id: "m2", league: "Premier League", home: "Arsenal", away: "Liverpool", kickoff: "Sam. 17:30", odds: { "1": 2.2, X: 3.4, "2": 3.1 } },
  { id: "m3", league: "Ligue 1", home: "PSG", away: "Olympique de Marseille", kickoff: "Dim. 20:45", odds: { "1": 1.55, X: 4.2, "2": 5.5 } },
  { id: "m4", league: "LaLiga", home: "FC Barcelone", away: "Atlético Madrid", kickoff: "Sam. 21:00", odds: { "1": 1.9, X: 3.5, "2": 4.0 } },
  { id: "m5", league: "Serie A", home: "Inter Milan", away: "Juventus", kickoff: "Dim. 20:45", odds: { "1": 2.05, X: 3.2, "2": 3.8 } },
  { id: "m6", league: "Elite One (Cameroun)", home: "Coton Sport", away: "Canon Yaoundé", kickoff: "Dim. 15:30", odds: { "1": 1.85, X: 3.1, "2": 4.3 } },
  { id: "m7", league: "Ligue 1 (Côte d'Ivoire)", home: "ASEC Mimosas", away: "Africa Sports", kickoff: "Sam. 16:00", odds: { "1": 1.7, X: 3.3, "2": 4.8 } },
  { id: "m8", league: "Bundesliga", home: "Bayern Munich", away: "Borussia Dortmund", kickoff: "Sam. 18:30", odds: { "1": 1.65, X: 4.0, "2": 4.6 } },
];
