import { useEffect, useState } from 'react';
import { Copy, Check, Share2, Users } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { formatCurrency } from '@/lib/plans';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const COMMISSION_LEVELS = [
  { level: 1 as const, rate: 35, label: 'Filleuls directs' },
  { level: 2 as const, rate: 3, label: 'Filleuls de vos filleuls' },
  { level: 3 as const, rate: 2, label: 'Troisième génération' },
];

interface TeamMember { id: string; full_name: string | null; phone_number: string; total_invested: number; status: 'active' | 'inactive' }

const Team = () => {
  const { user, profile } = useAuth();
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [members, setMembers] = useState<Record<number, TeamMember[]>>({ 1: [], 2: [], 3: [] });
  const [rechargeTotal, setRechargeTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listOpen, setListOpen] = useState(false);

  const referralLink = profile?.referral_code ? `${/lovable\.(app|dev)$|localhost/.test(window.location.hostname) ? 'https://www.oraclys.site' : window.location.origin}/auth?ref=${encodeURIComponent(profile.referral_code)}` : '';

  useEffect(() => {
    if (profile) fetchTeamData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const fetchTeamData = async () => {
    if (!profile || !user) return;
    try {
      const { data: teamRows } = await supabase.rpc('get_referral_team', { p_viewer_user_id: user.id });
      const rows = (teamRows || []) as Array<{ level: number; id: string; full_name: string | null; phone_masked: string; total_invested: number; status: string }>;
      const toMember = (m: typeof rows[number]): TeamMember => ({
        id: m.id, full_name: m.full_name, phone_number: m.phone_masked || '****',
        total_invested: Number(m.total_invested), status: Number(m.total_invested) > 0 ? 'active' : 'inactive',
      });
      setMembers({
        1: rows.filter(r => r.level === 1).map(toMember),
        2: rows.filter(r => r.level === 2).map(toMember),
        3: rows.filter(r => r.level === 3).map(toMember),
      });
      setRechargeTotal(rows.reduce((s, r) => s + Number(r.total_invested || 0), 0));
    } catch (error) {
      console.error('Error fetching team data:', error);
    } finally {
      setLoading(false);
    }
  };

  const maskName = (name: string | null) => {
    if (!name) return '****';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return parts.length ? parts.map(p => (p[0] || '').toUpperCase() + '****').join(' ') : '****';
  };

  const copy = (what: 'code' | 'link') => {
    const v = what === 'code' ? profile?.referral_code : referralLink;
    if (!v) return;
    navigator.clipboard.writeText(v);
    setCopied(what);
    toast.success(what === 'code' ? 'Code copié !' : 'Lien copié !');
    setTimeout(() => setCopied(null), 2000);
  };

  const shareLink = () => {
    if (navigator.share && referralLink) {
      navigator.share({ title: 'ORACLYS', text: `Rejoins ORACLYS avec mon code ${profile?.referral_code} !`, url: referralLink });
    } else copy('link');
  };

  const all = [...members[1], ...members[2], ...members[3]];
  const rechargedMembers = all.filter(m => m.status === 'active').length;
  const currentMembers = members[selectedLevel] || [];
  const levelRevenue = COMMISSION_LEVELS.map(l => (members[l.level] || []).reduce((s, m) => s + m.total_invested, 0) * (l.rate / 100));
  const totalCommission = levelRevenue.reduce((a, b) => a + b, 0);

  const showList = listOpen; const setShowList = setListOpen;

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="mx-auto max-w-3xl space-y-3 px-4 pt-4">
        {/* Team summary */}
        <section className="rounded-xl bg-foreground p-5 text-background">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-background/60">Équipe</p>
              <p className="num mt-1 font-display text-4xl font-bold">{loading ? '…' : all.length}</p>
              <p className="text-xs text-background/60">{rechargedMembers} membre(s) actif(s)</p>
            </div>
            <button onClick={() => setShowList(!showList)} className="rounded-full bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-background/90">
              {showList ? 'Masquer' : 'Mon équipe'}
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-background/15 pt-3 text-sm">
            <span className="text-background/70">Bonus d'équipe</span>
            <span className="num font-display text-lg font-bold">{formatCurrency(totalCommission)}</span>
          </div>
        </section>

        {/* Invitation code */}
        <section className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Code d'invitation</p>
            <p className="num truncate font-display text-2xl font-bold tracking-[0.15em]">{profile?.referral_code || '———'}</p>
          </div>
          <button onClick={() => copy('code')} aria-label="Copier le code" className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copier
          </button>
          <button onClick={shareLink} aria-label="Partager le lien" className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border hover:border-foreground/50"><Share2 className="h-4 w-4" /></button>
        </section>

        {/* Commission table */}
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="grid grid-cols-[1fr_auto_auto] gap-4 bg-foreground px-4 py-2.5 text-xs font-semibold text-background">
            <span>Commission</span><span className="w-20 text-center">Investisseurs</span><span className="w-20 text-right">Revenu</span>
          </div>
          {COMMISSION_LEVELS.map((l, i) => {
            const valid = (members[l.level] || []).filter(m => m.status === 'active').length;
            return (
              <button key={l.level} onClick={() => { setSelectedLevel(l.level); setShowList(true); }}
                className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-4 border-t border-border px-4 py-3 text-left text-sm hover:bg-secondary/60">
                <span className="flex items-center gap-2"><span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold">N{l.level}</span><span className="num font-display text-lg font-bold">{l.rate}%</span></span>
                <span className="num w-20 text-center font-medium">{valid}</span>
                <span className="num w-20 text-right font-semibold text-primary">{formatCurrency(levelRevenue[i])}</span>
              </button>
            );
          })}
        </section>

        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          Quand vos invités investissent, vous recevez 35 % (niveau 1), 3 % (niveau 2) et 2 % (niveau 3), crédités immédiatement et retirables.
        </p>

        {/* Members (on demand) */}
        {showList && (
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div role="tablist" className="flex border-b border-border">
              {[1, 2, 3].map(lvl => (
                <button key={lvl} role="tab" aria-selected={selectedLevel === lvl} onClick={() => setSelectedLevel(lvl)}
                  className={cn('flex-1 py-2.5 text-xs font-semibold', selectedLevel === lvl ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground')}>
                  Niveau {lvl} · {members[lvl].length}
                </button>
              ))}
            </div>
            {currentMembers.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <Users className="h-7 w-7 text-muted-foreground/50" strokeWidth={1.5} />
                <p className="mt-2 text-sm text-muted-foreground">Aucun membre à ce niveau.</p>
              </div>
            ) : currentMembers.map(m => (
              <div key={m.id} className="flex items-center gap-3 border-b border-border px-4 py-3 text-sm last:border-b-0">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{maskName(m.full_name)}</p><p className="num text-xs text-muted-foreground">{m.phone_number} · {m.status === 'active' ? 'Actif' : 'Inactif'}</p></div>
                <span className="num font-semibold">{formatCurrency(m.total_invested)}</span>
              </div>
            ))}
          </section>
        )}
      </div>
      <BottomNavigation />
    </div>
  );
};

export default Team;
