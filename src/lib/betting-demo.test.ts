import { describe, it, expect } from "vitest";
import { combinedOdds, potentialWin, validateTicket, settleTicket, Ticket } from "./betting-demo";

const sels = [{ matchId: "a", pick: "1" as const, odds: 2 }, { matchId: "b", pick: "X" as const, odds: 1.5 }];

describe("démo paris", () => {
  it("multiplie les cotes d'un combiné", () => expect(combinedOdds(sels)).toBe(3));
  it("gain potentiel = mise × cote totale", () => expect(potentialWin(1000, sels)).toBe(3000));
  it("refuse une mise au-dessus du solde", () => expect(validateTicket(5000, sels, 1000)).toBe("Points insuffisants."));
  it("refuse une mise sous le minimum", () => expect(validateTicket(50, sels, 1000)).not.toBeNull());
  it("accepte un ticket valide", () => expect(validateTicket(500, sels, 1000)).toBeNull());
  it("perd si un seul choix est faux", () => {
    const t: Ticket = { id: "t", stake: 100, selections: sels, totalOdds: 3, potentialWin: 300, status: "en_cours", createdAt: "" };
    expect(settleTicket(t, { a: "1", b: "2" }).status).toBe("perdu");
    expect(settleTicket(t, { a: "1", b: "X" }).status).toBe("gagne");
  });
});
