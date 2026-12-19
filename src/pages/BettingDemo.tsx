import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, RotateCcw, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  DEMO_MATCHES, START_POINTS, MIN_STAKE, Outcome, Selection, Ticket,
  combinedOdds, potentialWin, validateTicket, settleTicket,
} from "@/lib/betting-demo";

const KEY = "betting-demo-v1";
const fmt = (n: number) => n.toLocaleString("fr-FR");

export default function BettingDemo() {
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } }, []);
  const [points, setPoints] = useState<number>(saved?.points ?? START_POINTS);
  const [tickets, setTickets] = useState<Ticket[]>(saved?.tickets ?? []);
  const [slip, setSlip] = useState<Selection[]>([]);
  const [stake, setStake] = useState("500");

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify({ points, tickets })); }, [points, tickets]);

  const toggle = (matchId: string, pick: Outcome, odds: number) =>
    setSlip((s) => {
      const same = s.find((x) => x.matchId === matchId && x.pick === pick);
      const rest = s.filter((x) => x.matchId !== matchId);
      return same ? rest : [...rest, { matchId, pick, odds }];
    });

  const stakeN = Number(stake);
  const place = () => {
    const err = validateTicket(stakeN, slip, points);
    if (err) return toast.error(err);
    const t: Ticket = {
      id: crypto.randomUUID(), stake: stakeN, selections: slip, totalOdds: combinedOdds(slip),
      potentialWin: potentialWin(stakeN, slip), status: "en_cours", createdAt: new Date().toISOString(),
    };
    setPoints((p) => p - stakeN); setTickets((ts) => [t, ...ts]); setSlip([]);
    toast.success("Ticket enregistré");
  };

  const simulate = () => {
    const results: Record<string, Outcome> = {};
    DEMO_MATCHES.forEach((m) => {
      const inv = (["1", "X", "2"] as Outcome[]).map((o) => 1 / m.odds[o]);
      const sum = inv.reduce((a, b) => a + b, 0); let r = Math.random() * sum;
      results[m.id] = (["1", "X", "2"] as Outcome[]).find((_, i) => (r -= inv[i]) <= 0) ?? "X";
    });
    let gain = 0;
    setTickets((ts) => ts.map((t) => {
      if (t.status !== "en_cours") return t;
      const s = settleTicket(t, results); if (s.status === "gagne") gain += s.potentialWin; return s;
    }));
    setTimeout(() => { setPoints((p) => p + gain); toast.info(gain ? `Gagné : ${fmt(gain)} points` : "Résultats publiés"); });
  };

  const reset = () => { setPoints(START_POINTS); setTickets([]); setSlip([]); };
  const name = (id: string) => { const m = DEMO_MATCHES.find((x) => x.id === id); return m ? `${m.home} – ${m.away}` : id; };

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="bg-amber-100 text-amber-900 text-center text-xs font-semibold py-2 px-3">
        DÉMONSTRATION — points fictifs uniquement, aucun argent réel, aucun dépôt ni retrait.
      </div>
      <header className="max-w-5xl mx-auto px-4 pt-5 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="w-4 h-4" />Accueil</Link>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-primary/10 text-primary px-4 py-1.5 text-sm font-bold">{fmt(points)} pts</span>
          <Button size="sm" variant="ghost" onClick={reset} aria-label="Réinitialiser"><RotateCcw className="w-4 h-4" /></Button>
        </div>
      </header>
      <h1 className="max-w-5xl mx-auto px-4 mt-4 text-2xl font-extrabold">Paris sportifs — démo</h1>

      <main className="max-w-5xl mx-auto px-4 mt-4 grid grid-cols-1 md:grid-cols-[1fr_320px] gap-5">
        <section className="space-y-3">
          {DEMO_MATCHES.map((m) => (
            <div key={m.id} className="rounded-2xl border bg-card p-4">
              <div className="flex justify-between text-xs text-muted-foreground"><span>{m.league}</span><span>{m.kickoff}</span></div>
              <p className="font-semibold mt-1">{m.home} <span className="text-muted-foreground">vs</span> {m.away}</p>
              <div className="grid grid-cols-3 gap-2 mt-3">
                {(["1", "X", "2"] as Outcome[]).map((o) => {
                  const on = slip.some((s) => s.matchId === m.id && s.pick === o);
                  return (
                    <button key={o} onClick={() => toggle(m.id, o, m.odds[o])}
                      className={`rounded-xl border py-2 text-sm transition ${on ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 hover:bg-muted"}`}>
                      <span className="block text-xs opacity-70">{o === "1" ? "Domicile" : o === "X" ? "Nul" : "Extérieur"}</span>
                      <span className="font-bold">{m.odds[o].toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        <aside className="space-y-4 md:sticky md:top-4 self-start">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="font-bold mb-2">Ticket ({slip.length})</h2>
            {!slip.length && <p className="text-sm text-muted-foreground">Touchez une cote pour l'ajouter.</p>}
            {slip.map((s) => (
              <div key={s.matchId} className="flex items-center justify-between text-sm py-1.5 border-b last:border-0">
                <span className="truncate pr-2">{name(s.matchId)} · <b>{s.pick}</b></span>
                <span className="flex items-center gap-2"><b>{s.odds.toFixed(2)}</b>
                  <button onClick={() => setSlip((x) => x.filter((y) => y.matchId !== s.matchId))} aria-label="Retirer"><X className="w-4 h-4" /></button></span>
              </div>
            ))}
            {!!slip.length && (
              <div className="mt-3 space-y-2">
                <div className="flex justify-between text-sm"><span>Cote totale</span><b>{combinedOdds(slip).toFixed(2)}</b></div>
                <Input type="number" min={MIN_STAKE} step={100} value={stake} onChange={(e) => setStake(e.target.value)} aria-label="Mise" />
                <div className="flex justify-between text-sm"><span>Gain potentiel</span><b>{fmt(potentialWin(stakeN || 0, slip))} pts</b></div>
                <Button className="w-full rounded-full" onClick={place}>Valider le ticket</Button>
              </div>
            )}
          </div>

          <div className="rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold">Mes tickets</h2>
              <Button size="sm" variant="outline" disabled={!tickets.some((t) => t.status === "en_cours")} onClick={simulate}>
                <Trophy className="w-4 h-4 mr-1" />Simuler les résultats
              </Button>
            </div>
            {!tickets.length && <p className="text-sm text-muted-foreground">Aucun ticket pour l'instant.</p>}
            {tickets.map((t) => (
              <div key={t.id} className="text-sm py-2 border-b last:border-0">
                <div className="flex justify-between"><span>{t.selections.length} match(s) · cote {t.totalOdds.toFixed(2)}</span>
                  <span className={t.status === "gagne" ? "text-green-600 font-bold" : t.status === "perdu" ? "text-red-600 font-bold" : "text-muted-foreground"}>
                    {t.status === "gagne" ? "Gagné" : t.status === "perdu" ? "Perdu" : "En cours"}</span></div>
                <div className="text-muted-foreground">Mise {fmt(t.stake)} → {fmt(t.potentialWin)} pts</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Matchs et cotes d'exemple. Les vrais matchs pourront être branchés avec une clé de données football.</p>
        </aside>
      </main>
    </div>
  );
}
