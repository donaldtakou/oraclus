import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCreditScore } from '@/hooks/useCreditScore';

const ScoreDialog = ({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) => {
  const { score, status } = useCreditScore();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-md">
        <DialogHeader>
          <DialogTitle className="text-[17px]">Score d'évaluation</DialogTitle>
        </DialogHeader>

        <div className="rounded-sm border border-border bg-card p-5 text-center">
          <p className="text-muted-foreground text-xs uppercase tracking-wider">Votre score</p>
          <p className="num font-display text-primary text-[38px] font-bold leading-none mt-1">{score ?? '—'}</p>
          <p className="text-muted-foreground text-[13px] mt-1">
            {status === 'suspended'
              ? 'Tâches et retraits suspendus'
              : status === 'limited'
                ? 'Retraits limités à 1 par jour'
                : 'Compte en règle'}
          </p>
        </div>

        <ul className="space-y-2 text-[13.5px] text-foreground/75">
          <li>• Chaque agent démarre avec <strong>100 points</strong>.</li>
          <li>• <strong>+1 point</strong> par filleul inscrit dans votre équipe.</li>
          <li>• En dessous de <strong>40 points</strong> : retraits limités à 1 par jour.</li>
          <li>• En dessous de <strong>20 points</strong> : tâches et retraits suspendus.</li>
        </ul>

        <p className="text-[12px] text-foreground/45">
          Invitez de nouveaux membres pour augmenter votre score d'évaluation.
        </p>
      </DialogContent>
    </Dialog>
  );
};

export default ScoreDialog;
