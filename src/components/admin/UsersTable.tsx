import { accountPhone } from '@/lib/admin-payments';
import { useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Bot, Eye, CreditCard, Search, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { UserDetailsDialog } from "./UserDetailsDialog";
import { CreditUserDialog } from "./CreditUserDialog";
import { RobotTestCreditDialog } from "./RobotTestCreditDialog";
import { DeleteUserDialog } from "./DeleteUserDialog";
import { Card, CardContent } from "@/components/ui/card";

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

export function UsersTable() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);
  const [robotTestCreditOpen, setRobotTestCreditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [creditUserId, setCreditUserId] = useState<string | null>(null);
  const [creditUserName, setCreditUserName] = useState<string | null>(null);
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [deleteUserName, setDeleteUserName] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const usersWithCounts = await Promise.all(
        (profiles || []).map(async (profile) => {
          const [referralsResult, investmentsResult] = await Promise.all([
            supabase.from('profiles').select('id', { count: 'exact' }).eq('referred_by', profile.id),
            supabase.from('investments').select('id', { count: 'exact' }).eq('user_id', profile.user_id).eq('status', 'active'),
          ]);

          return {
            ...profile,
            referrals_count: referralsResult.count || 0,
            investments_count: investmentsResult.count || 0,
          };
        })
      );

      setUsers(usersWithCounts);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(user => {
    const search = searchTerm.toLowerCase();
    return (
      (user.full_name?.toLowerCase().includes(search)) ||
      user.phone_number.includes(search) ||
      (user.referral_code?.toLowerCase().includes(search))
    );
  });

  const formatDate = (date: string) => {
    return format(new Date(date), 'dd/MM/yy', { locale: fr });
  };

  const handleViewDetails = (user: UserProfile) => {
    setSelectedUser(user);
    setDetailsOpen(true);
  };

  const handleCreditUser = (user: UserProfile) => {
    setCreditUserId(user.user_id);
    setCreditUserName(user.full_name || user.phone_number);
    setCreditOpen(true);
  };

  const handleRobotTestCredit = (user: UserProfile) => {
    setCreditUserId(user.user_id);
    setCreditUserName(user.full_name || user.phone_number);
    setRobotTestCreditOpen(true);
  };

  const handleDeleteUser = (user: UserProfile) => {
    setDeleteUserId(user.user_id);
    setDeleteUserName(user.full_name || user.phone_number);
    setDeleteOpen(true);
  };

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
          <Input
            placeholder="Rechercher..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Badge variant="secondary" className="self-start sm:self-auto">{filteredUsers.length} utilisateurs</Badge>
      </div>

      {/* Mobile Cards View */}
      <div className="block lg:hidden space-y-2">
        {filteredUsers.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Aucun utilisateur trouvé
            </CardContent>
          </Card>
        ) : (
          filteredUsers.map((user) => (
            <Card key={user.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{user.full_name || 'Non renseigné'}</p>
                    <p className="text-sm text-muted-foreground">{accountPhone(user.country_code, user.phone_number)}</p>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px] flex-shrink-0">
                    {user.referral_code}
                  </Badge>
                </div>
                
                <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                  <div className="bg-muted/50 rounded-sm p-2">
                    <p className="text-xs text-muted-foreground">Solde</p>
                    <p className="num text-sm font-semibold">{(Number(user.balance) / 1000).toFixed(1)}k</p>
                  </div>
                  <div className="bg-muted/50 rounded-sm p-2">
                    <p className="text-xs text-muted-foreground">Parrainés</p>
                    <p className="num text-sm font-semibold">{user.referrals_count}</p>
                  </div>
                  <div className="bg-muted/50 rounded-sm p-2">
                    <p className="text-xs text-muted-foreground">Plans</p>
                    <p className="num text-sm font-semibold">{user.investments_count}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <span className="text-xs text-muted-foreground">{formatDate(user.created_at)}</span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleViewDetails(user)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleCreditUser(user)}>
                      <CreditCard className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleRobotTestCredit(user)} title="Créditer le portefeuille de test" aria-label="Créditer le portefeuille de test">
                      <Bot className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteUser(user)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden lg:block rounded-sm border border-border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead>Code</TableHead>
              <TableHead className="text-right">Solde</TableHead>
              <TableHead className="text-center">Parrainés</TableHead>
              <TableHead className="text-center">Plans</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  Aucun utilisateur trouvé
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.full_name || 'Non renseigné'}</TableCell>
                  <TableCell>{accountPhone(user.country_code, user.phone_number)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">{user.referral_code}</Badge>
                  </TableCell>
                  <TableCell className="num text-right font-semibold">
                    {Number(user.balance).toLocaleString('fr-FR')} F
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">{user.referrals_count}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">{user.investments_count}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(user.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleViewDetails(user)} title="Voir">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleCreditUser(user)} title="Créditer le solde réel">
                        <CreditCard className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleRobotTestCredit(user)} title="Créditer le solde fictif de test" aria-label="Créditer le solde fictif de test">
                        <Bot className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDeleteUser(user)} title="Supprimer">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <UserDetailsDialog user={selectedUser} open={detailsOpen} onOpenChange={setDetailsOpen} />
      <CreditUserDialog userId={creditUserId} userName={creditUserName} open={creditOpen} onOpenChange={setCreditOpen} onSuccess={fetchUsers} />
      <RobotTestCreditDialog userId={creditUserId} userName={creditUserName} open={robotTestCreditOpen} onOpenChange={setRobotTestCreditOpen} onSuccess={fetchUsers} />
      <DeleteUserDialog userId={deleteUserId} userName={deleteUserName} open={deleteOpen} onOpenChange={setDeleteOpen} onSuccess={fetchUsers} />
    </div>
  );
}
