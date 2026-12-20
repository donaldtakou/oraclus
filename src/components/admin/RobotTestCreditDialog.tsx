import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { creditRobotTestBalance } from '@/lib/robot-test-account';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface RobotTestCreditDialogProps {
  userId: string | null;
  userName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function RobotTestCreditDialog({ userId, userName, open, onOpenChange, onSuccess }: RobotTestCreditDialogProps) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAmount('');
    setReason('');
  }, [open, userId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!userId || !Number.isFinite(value) || value <= 0 || value > 100_000_000) {
      toast.error('Montant de test invalide');
      return;
    }
    setLoading(true);
    try {
      await creditRobotTestBalance({ userId, amount: value, reason: reason || 'Crédit de test administrateur' });
      toast.success(`${value.toLocaleString('fr-FR')} FCFA fictifs crédités à ${userName}`);
      onOpenChange(false);
      onSuccess();
    } catch (error) {
      toast.error('Crédit de test refusé : ' + (error instanceof Error ? error.message : 'erreur inconnue'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Créditer le portefeuille de test</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div><Label>Utilisateur</Label><Input value={userName || ''} disabled /></div>
          <div>
            <Label htmlFor="robot-test-credit-amount">Montant fictif (FCFA)</Label>
            <Input id="robot-test-credit-amount" type="number" min="1" max="100000000" step="1" value={amount} onChange={event => setAmount(event.target.value)} required />
          </div>
          <div>
            <Label htmlFor="robot-test-credit-reason">Motif d’audit</Label>
            <Textarea id="robot-test-credit-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={500} rows={2} />
          </div>
          <p className="text-sm text-muted-foreground">Ce crédit sert uniquement aux essais des robots. Il ne modifie pas le solde réel et n’est jamais retirable.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button type="submit" disabled={loading}>{loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Créditer le test</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
