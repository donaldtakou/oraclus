import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface DeleteUserDialogProps {
  userId: string | null;
  userName: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function DeleteUserDialog({ userId, userName, open, onOpenChange, onSuccess }: DeleteUserDialogProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!userId) return;

    setLoading(true);
    try {
      // Delete related data first
      await Promise.all([
        supabase.from('investments').delete().eq('user_id', userId),
        supabase.from('deposits').delete().eq('user_id', userId),
        supabase.from('withdrawals').delete().eq('user_id', userId),
        supabase.from('commissions').delete().eq('referrer_id', userId),
        supabase.from('commissions').delete().eq('referred_id', userId),
      ]);

      // Delete the profile
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;

      toast.success(`Utilisateur "${userName}" supprimé avec succès`);
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error('Error deleting user:', error);
      toast.error("Erreur lors de la suppression: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer l'utilisateur ?</AlertDialogTitle>
          <AlertDialogDescription>
            Cette action est irréversible. Toutes les données de <strong>{userName}</strong> seront supprimées définitivement (investissements, dépôts, retraits, commissions).
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col sm:flex-row gap-2">
          <AlertDialogCancel disabled={loading} className="w-full sm:w-auto">Annuler</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={loading}
            className="w-full sm:w-auto bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Supprimer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
