import { Lock } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
interface Position {
  level: number;
  salary: number;
  requiredLevel: string;
  subordinates: string;
  subordinatesCount: string;
  p1: string;
  p2: string;
  crown: string;
}

const POSITIONS: Position[] = [
  { level: 1, salary: 42000, requiredLevel: 'P2', subordinates: 'Total des subordonnés (niveau A)', subordinatesCount: '10 personnes', p1: 'P1+: 5 personnes', p2: 'P2+: 5 personnes', crown: '👑' },
  { level: 2, salary: 98000, requiredLevel: 'P2', subordinates: 'Total des subordonnés (niveau A)', subordinatesCount: '20 personnes', p1: 'P1+: 10 personnes', p2: 'P2+: 10 personnes', crown: '👑' },
  { level: 3, salary: 254000, requiredLevel: 'P2', subordinates: 'Total des subordonnés (niveaux A B C)', subordinatesCount: '100 personnes', p1: 'P1+: 50 personnes', p2: 'P2+: 50 personnes', crown: '👑' },
  { level: 4, salary: 536000, requiredLevel: 'P2', subordinates: 'Total des subordonnés (niveaux A B C)', subordinatesCount: '300 personnes', p1: 'P1+: 150 personnes', p2: 'P2+: 150 personnes', crown: '👑' },
  { level: 5, salary: 979000, requiredLevel: 'P2', subordinates: 'Total des subordonnés (niveaux A B C)', subordinatesCount: '1,000 personnes', p1: 'P1+: 500 personnes', p2: 'P2+: 500 personnes', crown: '👑' },
  { level: 6, salary: 2467000, requiredLevel: 'P2', subordinates: 'Total des subordonnés (niveaux A B C)', subordinatesCount: '3,000 personnes', p1: 'P1+: 1,500 personnes', p2: 'P2+: 1,500 personnes', crown: '👑' },
];

const fmt = (n: number) => n.toLocaleString('fr-FR');

const Positions = () => (
  <>
    <Workspace kicker="Équipe" title="Postes de direction" intro="Les postes d'agent récompensent le développement d'une équipe. Les candidatures ne sont pas encore ouvertes.">
      <div className="mb-6 flex items-center gap-2 rounded-sm border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <Lock className="h-4 w-4" /> Aucun poste n'est actuellement ouvert à la candidature.
      </div>
      <div className="overflow-x-auto rounded-sm border border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr><th className="px-4 py-2.5 font-medium">Poste</th><th className="px-4 py-2.5 font-medium">Niveau requis</th><th className="px-4 py-2.5 font-medium">Équipe requise</th><th className="px-4 py-2.5 font-medium">Répartition</th><th className="px-4 py-2.5 text-right font-medium">Salaire mensuel</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {POSITIONS.map(p => (
              <tr key={p.level}>
                <td className="px-4 py-3 font-semibold">Agent niveau {p.level}</td>
                <td className="px-4 py-3">{p.requiredLevel}</td>
                <td className="px-4 py-3"><span className="num">{p.subordinatesCount}</span><p className="text-xs text-muted-foreground">{p.subordinates.replace('Total des subordonnés ', '')}</p></td>
                <td className="px-4 py-3 text-muted-foreground">{p.p1} · {p.p2}</td>
                <td className="num px-4 py-3 text-right font-semibold">{fmt(p.salary)} FCFA</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Workspace>
    <BottomNavigation />
  </>
);

export default Positions;
