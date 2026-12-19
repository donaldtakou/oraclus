import { accountPhone } from '@/lib/admin-payments';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Phone, Calendar, Users, Wallet, TrendingUp, Layers } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface UserProfile {
  id: string;
  user_id: string;
  full_name: string | null;
  phone_number: string;
  country_code: string | null;
  referral_code: string | null;
  balance: number;
  total_invested: number;
  total_earned: number;
  created_at: string;
  referrals_count?: number;
  investments_count?: number;
}

interface UserDetailsDialogProps {
  user: UserProfile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UserDetailsDialog({ user, open, onOpenChange }: UserDetailsDialogProps) {
  if (!user) return null;

  const formatDate = (date: string) => {
    return format(new Date(date), 'dd MMMM yyyy à HH:mm', { locale: fr });
  };

  const infoItems = [
    { icon: User, label: 'Nom complet', value: user.full_name || 'Non renseigné' },
    { icon: Phone, label: 'Téléphone', value: accountPhone(user.country_code, user.phone_number) },
    { icon: Calendar, label: 'Date d\'inscription', value: formatDate(user.created_at) },
    { icon: Users, label: 'Personnes parrainées', value: user.referrals_count || 0 },
    { icon: Layers, label: 'Plans actifs', value: user.investments_count || 0 },
  ];

  const financialItems = [
    { label: 'Solde disponible', value: `${Number(user.balance).toLocaleString('fr-FR')} FCFA`, highlight: true },
    { label: 'Total investi', value: `${Number(user.total_invested).toLocaleString('fr-FR')} FCFA` },
    { label: 'Total gagné', value: `${Number(user.total_earned).toLocaleString('fr-FR')} FCFA` },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Détails de l'utilisateur
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* User Info */}
          <div className="space-y-3">
            {infoItems.map((item, index) => {
              const Icon = item.icon;
              return (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Icon className="h-4 w-4" />
                    <span className="text-sm">{item.label}</span>
                  </div>
                  <span className="font-medium">{item.value}</span>
                </div>
              );
            })}
          </div>

          <Separator />

          {/* Code de parrainage */}
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Code de parrainage</span>
            <Badge variant="outline" className="font-mono">
              {user.referral_code || 'N/A'}
            </Badge>
          </div>

          <Separator />

          {/* Financial Info */}
          <div className="space-y-3">
            <h4 className="font-semibold flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              Informations financières
            </h4>
            {financialItems.map((item, index) => (
              <div key={index} className="flex items-center justify-between">
                <span className="text-muted-foreground text-sm">{item.label}</span>
                <span className={item.highlight ? "font-bold text-primary" : "font-medium"}>
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
