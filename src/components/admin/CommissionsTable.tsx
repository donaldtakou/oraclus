import { useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Card, CardContent } from "@/components/ui/card";

interface Commission {
  id: string;
  referrer_id: string;
  referred_id: string;
  deposit_id: string | null;
  amount: number;
  level: number;
  rate: number;
  status: string;
  created_at: string;
  referrer?: {
    full_name: string | null;
    phone_number: string;
  };
  referred?: {
    full_name: string | null;
    phone_number: string;
  };
}

export function CommissionsTable() {
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchCommissions();
  }, []);

  const fetchCommissions = async () => {
    setLoading(true);
    try {
      const { data: commissionsData, error } = await supabase
        .from('commissions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const commissionsWithProfiles = await Promise.all(
        (commissionsData || []).map(async (commission) => {
          const [referrerResult, referredResult] = await Promise.all([
            supabase.from('profiles').select('full_name, phone_number').eq('user_id', commission.referrer_id).single(),
            supabase.from('profiles').select('full_name, phone_number').eq('user_id', commission.referred_id).single(),
          ]);

          return {
            ...commission,
            referrer: referrerResult.data,
            referred: referredResult.data,
          };
        })
      );

      setCommissions(commissionsWithProfiles);
    } catch (error) {
      console.error('Error fetching commissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLevelBadge = (level: number) => {
    const colors: Record<number, string> = {
      1: 'bg-success/20 text-success border-success/30',
      2: 'bg-info/20 text-info border-info/30',
      3: 'bg-info/20 text-info border-info/30',
    };
    return <Badge className={`${colors[level] || 'bg-muted text-muted-foreground'} text-[10px] sm:text-xs`}>Niv.{level}</Badge>;
  };

  const filteredCommissions = commissions.filter(commission => {
    const search = searchTerm.toLowerCase();
    return (
      (commission.referrer?.full_name?.toLowerCase().includes(search)) ||
      (commission.referrer?.phone_number?.includes(search)) ||
      (commission.referred?.full_name?.toLowerCase().includes(search)) ||
      (commission.referred?.phone_number?.includes(search))
    );
  });

  const formatDate = (date: string) => format(new Date(date), 'dd/MM/yy HH:mm', { locale: fr });
  const totalCommissions = filteredCommissions.reduce((sum, c) => sum + Number(c.amount), 0);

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
          <Input placeholder="Rechercher..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
        </div>
        <div className="flex gap-2">
          <Badge variant="secondary" className="whitespace-nowrap">{filteredCommissions.length}</Badge>
          <Badge variant="outline" className="bg-primary/10 whitespace-nowrap">Total: {totalCommissions.toLocaleString('fr-FR')} F</Badge>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="block lg:hidden space-y-2">
        {filteredCommissions.length === 0 ? (
          <Card><CardContent className="py-8 text-center text-muted-foreground">Aucune commission</CardContent></Card>
        ) : (
          filteredCommissions.map((commission) => (
            <Card key={commission.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground">Parrain</p>
                    <p className="font-medium truncate">{commission.referrer?.full_name || 'N/A'}</p>
                  </div>
                  {getLevelBadge(commission.level)}
                </div>

                <div className="mt-2">
                  <p className="text-xs text-muted-foreground">Filleul</p>
                  <p className="text-sm truncate">{commission.referred?.full_name || 'N/A'}</p>
                </div>
                
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{formatDate(commission.created_at)}</span>
                    <span className="text-xs font-mono">({(commission.rate * 100).toFixed(0)}%)</span>
                  </div>
                  <span className="font-semibold text-success">+{Number(commission.amount).toLocaleString('fr-FR')} F</span>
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
              <TableHead>Parrain</TableHead>
              <TableHead>Filleul</TableHead>
              <TableHead>Niveau</TableHead>
              <TableHead>Taux</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredCommissions.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Aucune commission</TableCell></TableRow>
            ) : (
              filteredCommissions.map((commission) => (
                <TableRow key={commission.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{commission.referrer?.full_name || 'N/A'}</p>
                      <p className="text-xs text-muted-foreground">{commission.referrer?.phone_number}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{commission.referred?.full_name || 'N/A'}</p>
                      <p className="text-xs text-muted-foreground">{commission.referred?.phone_number}</p>
                    </div>
                  </TableCell>
                  <TableCell>{getLevelBadge(commission.level)}</TableCell>
                  <TableCell><span className="font-mono">{(commission.rate * 100).toFixed(0)}%</span></TableCell>
                  <TableCell className="text-right font-semibold text-success">+{Number(commission.amount).toLocaleString('fr-FR')} F</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(commission.created_at)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
