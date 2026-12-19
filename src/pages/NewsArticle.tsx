import { useCallback, useEffect, useState } from 'react';
import { Workspace } from '@/components/app/Workspace';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

type Article = {
  id: string;
  title: string;
  body: string;
  category: string;
  reward: number;
  read_seconds: number;
};

const NewsArticle = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [article, setArticle] = useState<Article | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [claimed, setClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase
      .from('news_articles')
      .select('id, title, body, category, reward, read_seconds')
      .eq('id', id)
      .maybeSingle();
    if (!data) return;
    setArticle(data as Article);
    setRemaining((data as Article).read_seconds);

    if (user) {
      const { data: read } = await supabase
        .from('news_reads')
        .select('id')
        .eq('user_id', user.id)
        .eq('article_id', id)
        .maybeSingle();
      if (read) {
        setClaimed(true);
        setRemaining(0);
      }
    }
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (remaining === null || remaining <= 0 || claimed) return;
    const t = setTimeout(() => setRemaining((r) => (r ?? 1) - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, claimed]);

  const handleClaim = async () => {
    if (!id || claiming) return;
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc('claim_news_reward', { p_article_id: id });
      if (error) throw error;
      const res = data as { success: boolean; amount?: number; message?: string };
      if (res?.success) {
        toast.success(`Récompense reçue : +${res.amount} FCFA`);
        setClaimed(true);
        await refreshProfile();
      } else {
        toast.error(res?.message || 'Récompense indisponible');
        setClaimed(true);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setClaiming(false);
    }
  };

  if (!article) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-9 h-9 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const ready = (remaining ?? 0) <= 0;

  return (
    <>
      <Workspace kicker={article.category} title={article.title}>
        <div className="grid grid-cols-1 gap-10 pb-24 lg:grid-cols-[1fr_280px]">
          <article className="max-w-2xl">
            {article.body.split('\n\n').map((p, i) => (
              <p key={i} className="mb-4 whitespace-pre-line leading-relaxed text-muted-foreground">{p}</p>
            ))}
          </article>
          <aside className="h-fit rounded-sm border border-border bg-card p-5 lg:sticky lg:top-20">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Récompense de lecture</p>
            <p className="num mt-2 font-display text-2xl font-bold">+{article.reward} FCFA</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {claimed ? 'Récompense déjà réclamée' : ready ? 'Lecture terminée, réclamez votre récompense' : `Restez sur la page ${remaining}s`}
            </p>
          </aside>
        </div>
      </Workspace>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 lg:px-8">
          <button onClick={() => navigate('/news')} className="text-sm text-muted-foreground hover:text-foreground">← Actualités</button>
          <button onClick={handleClaim} disabled={!ready || claimed || claiming}
            className="ml-auto h-11 rounded-sm bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            {claimed ? 'Récompense réclamée' : ready ? `Réclamer +${article.reward} FCFA` : `Lecture en cours… ${remaining}s`}
          </button>
        </div>
      </div>
    </>
  );
};

export default NewsArticle;
