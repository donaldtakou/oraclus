import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, CheckCircle2 } from 'lucide-react';
import { Workspace } from '@/components/app/Workspace';
import { useNavigate } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';

type Article = {
  id: string;
  title: string;
  excerpt: string | null;
  category: string;
  reward: number;
  read_seconds: number;
};

const News = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('news_articles')
      .select('id, title, excerpt, category, reward, read_seconds')
      .eq('is_active', true)
      .order('order_index');
    setArticles((data as Article[]) || []);

    if (user) {
      const { data: reads } = await supabase.from('news_reads').select('article_id').eq('user_id', user.id);
      setReadIds((reads || []).map((r) => r.article_id));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const pending = articles.filter((a) => !readIds.includes(a.id)).length;

  return (
    <>
      <Workspace kicker="Tâches du jour" title="Actualités de l'entreprise"
        intro={pending > 0 ? `${pending} article(s) à lire pour gagner une récompense.` : 'Toutes les récompenses ont été réclamées.'}>
        {loading && <p className="py-8 text-center text-sm text-muted-foreground">Chargement…</p>}
        {!loading && articles.length === 0 && <p className="border-y border-border py-12 text-center text-sm text-muted-foreground">Aucun article publié pour le moment.</p>}
        <ul className="divide-y divide-border border-y border-border empty:border-0">
          {articles.map((a) => {
            const done = readIds.includes(a.id);
            return (
              <li key={a.id}>
                <button onClick={() => navigate(`/news/${a.id}`)} className="group grid w-full grid-cols-[1fr_auto] items-center gap-4 py-5 text-left">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{a.category}</p>
                    <p className="mt-1 font-display text-base font-semibold group-hover:text-primary">{a.title}</p>
                    {a.excerpt && <p className="mt-1 text-sm text-muted-foreground">{a.excerpt}</p>}
                    <p className={`mt-2 flex items-center gap-1 text-xs font-semibold ${done ? 'text-success' : 'text-primary'}`}>
                      {done ? <><CheckCircle2 className="h-3.5 w-3.5" /> Récompense reçue</> : <>+{a.reward} FCFA · {a.read_seconds}s de lecture</>}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default News;
