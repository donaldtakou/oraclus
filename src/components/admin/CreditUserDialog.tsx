import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { grantAdminCredit } from "@/lib/admin-credit";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface CreditUserDialogProps {
  userId: string | null;
  userName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreditUserDialog({ userId, userName, open, onOpenChange, onSuccess }: CreditUserDialogProps) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [withdrawable, setWithdrawable] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAmount("");
    setReason("");
    setWithdrawable(false);
  }, [open, userId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!userId || !amount) {
      toast.error("Veuillez remplir tous les champs");
      return;
    }

    const numericAmount = parseFloat(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 100000000) {
      toast.error("Montant invalide");
      return;
    }

    setLoading(true);
    try {
      await grantAdminCredit({
        p_user_id: userId,
        p_amount: numericAmount,
        p_reason: reason || 'Crédit administrateur',
        p_withdrawable: withdrawable,
      });
      toast.success(`Crédit ${withdrawable ? 'retirable' : 'non retirable'} de ${numericAmount.toLocaleString('fr-FR')} FCFA accordé à ${userName}`);
      setAmount("");
      setReason("");
      setWithdrawable(false);
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error('Error crediting user:', error);
      toast.error("Erreur lors du crédit: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Créditer l'utilisateur</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Utilisateur</Label>
            <Input value={userName || ''} disabled className="bg-muted" />
          </div>

          <div>
            <Label htmlFor="amount">Montant (FCFA)</Label>
            <Input
              id="amount"
              type="number"
              placeholder="Ex: 5000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min="1"
              max="100000000"
              required
            />
          </div>

          <div>
            <Label htmlFor="reason">Raison (optionnel)</Label>
            <Textarea
              id="reason"
              placeholder="Ex: Bonus de bienvenue, correction..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
            />
          </div>

          <div className="flex items-center gap-3">
            <Checkbox id="withdrawable-credit" checked={withdrawable} onCheckedChange={(value) => setWithdrawable(value === true)} />
            <Label htmlFor="withdrawable-credit">Autoriser le retrait de ce crédit</Label>
          </div>
          <p className="text-sm text-muted-foreground">Crédit sans commission de parrainage. Le bénéficiaire devient promoteur ; ce montant reste non retirable sauf autorisation ci-dessus.</p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Créditer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
