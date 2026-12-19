import { useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RefreshCw, Search, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";

import { paymentLabel } from '@/lib/admin-payments';
import { paymentErrorMessage } from '@/lib/payment-error';

interface Deposit {
  payment_provider: string;
  method: string | null;
  id: string;
  user_id: string;
  amount: number;
  phone_number: string;
  operator_code: string | null;
  country_code: string | null;
  reference: string | null;
  status: string;
  created_at: string;
  profile?: {
    full_name: string | null;
    country_code: string | null;
  };
}

export function DepositsTable({ onChange }: { onChange: () => void }) {
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchDeposits();
  }, []);

  const fetchDeposits = async () => {
    setLoading(true);
    try {
      const { data: depositsData, error } = await supabase
        .from('deposits')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const depositsWithProfiles = await Promise.all(
        (depositsData || []).map(async (deposit) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, country_code')
            .eq('user_id', deposit.user_id)
            .single();
          return { ...deposit, profile: profile || undefined };
        })
      );

      setDeposits(depositsWithProfiles);
    } catch (error) {
      console.error('Error fetching deposits:', error);
    } finally {
      setLoading(false);
    }
  };

  const verify = async (deposit: Deposit) => {
    setProcessingId(deposit.id);
    try {
      const { data, error } = await supabase.functions.invoke('pawapay-status', { body: { depositId: deposit.id } });
      if (error || data?.error) {
        toast.error(data?.error || await paymentErrorMessage(error, 'Vérification du dépôt indisponible.'));
        return;
      }
      if (data?.status === 'completed') toast.success('Dépôt confirmé et crédité.');
      else if (data?.status === 'failed') toast.error('Dépôt refusé par le prestataire.');
      else toast.info('Confirmation du prestataire en attente.');
      await fetchDeposits();
      onChange();
    } finally {
      setProcessingId(null);
    }
  };

  const verificationButton = (deposit: Deposit) =>
    deposit.method !== 'manual' && ['pending', 'processing'].includes(deposit.status) && (
      <Button size="sm" variant="outline" onClick={() => verify(deposit)} disabled={processingId === deposit.id}>
        {processingId === deposit.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        Vérifier
      </Button>
    );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-success/20 text-success border-success/30 text-[10px] sm:text-xs">Validé</Badge>;
      case 'processing':
      case 'pending':
        return <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px] sm:text-xs">Attente</Badge>;
      case 'failed':
        return <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-[10px] sm:text-xs">Échoué</Badge>;
      default:
        return <Badge variant="secondary" className="text-[10px] sm:text-xs">{status}</Badge>;
    }
  };

  const filteredDeposits = deposits.filter(deposit => {
    const matchesSearch = 
      (deposit.profile?.full_name?.toLowerCase().includes(searchTerm.toLowerCase())) ||
      paymentLabel(deposit).toLowerCase().includes(searchTerm.toLowerCase()) ||
      deposit.phone_number.includes(searchTerm) ||
      (deposit.reference?.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesStatus = statusFilter === 'all' || deposit.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const formatDate = (date: string) => format(new Date(date), 'dd/MM/yy HH:mm', { locale: fr });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-stretch gap-2 rounded-sm border border-border bg-card p-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Nom, pays, réseau ou référence" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[140px]">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous</SelectItem>
            <SelectItem value="processing">En cours</SelectItem>
            <SelectItem value="pending">Attente</SelectItem>
            <SelectItem value="completed">Validés</SelectItem>
            <SelectItem value="failed">Échoués</SelectItem>
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="self-start sm:self-auto whitespace-nowrap">{filteredDeposits.length} dépôts</Badge>
      </div>

      {/* Mobile Cards */}
      <div className="block lg:hidden space-y-2">
        {filteredDeposits.length === 0 ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Aucun dépôt</CardContent></Card>
        ) : (
          filteredDeposits.map((deposit) => (
            <Card key={deposit.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{deposit.profile?.full_name || 'N/A'}</p>
                    <p className="text-sm text-muted-foreground">{deposit.phone_number}</p>
                  </div>
                  {getStatusBadge(deposit.status)}
                </div>
                
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <div className="bg-muted/50 rounded-sm p-2">
                    <p className="text-xs text-muted-foreground">Montant</p>
                    <p className="num text-sm font-semibold">{deposit.amount.toLocaleString('fr-FR')} F</p>
                  </div>
                  <div className="bg-muted/50 rounded-sm p-2">
                    <p className="text-xs text-muted-foreground">Paiement</p>
                    <p className="num text-sm font-semibold">{paymentLabel(deposit)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">{formatDate(deposit.created_at)}</span>
                  {verificationButton(deposit)}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden lg:block rounded-sm border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Utilisateur</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead>Paiement</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDeposits.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Aucun dépôt</TableCell></TableRow>
            ) : (
              filteredDeposits.map((deposit) => (
                <TableRow key={deposit.id}>
                  <TableCell className="font-medium">{deposit.profile?.full_name || 'N/A'}</TableCell>
                  <TableCell>{deposit.phone_number}</TableCell>
                  <TableCell><Badge variant="outline">{paymentLabel(deposit)}</Badge></TableCell>
                  <TableCell className="num text-right font-semibold">{deposit.amount.toLocaleString('fr-FR')} F</TableCell>
                  <TableCell>{getStatusBadge(deposit.status)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(deposit.created_at)}</TableCell>
                  <TableCell className="text-right">
                    {verificationButton(deposit)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
