import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Newspaper } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import RobotTasks from '@/components/robots/RobotTasks';

const Tasks = () => {
  const { user } = useAuth();
  const [news, setNews] = useState<{ total: number; read: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [articles, reads] = await Promise.all([
        supabase.from('news_articles').select('id').eq('is_active', true),
        supabase.from('news_reads').select('article_id').eq('user_id', user.id),
      ]);
      if (articles.error || reads.error) return;
      const readIds = new Set(reads.data.map(r => r.article_id));
      setNews({ total: articles.data.length, read: articles.data.filter(a => readIds.has(a.id)).length });
    } catch (e) {
      console.error('Tasks load error:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <Workspace kicker="Activités" title="Tâches du jour" intro="Lancez les robots actifs en une fois. Les activités complémentaires sont facultatives.">
        <RobotTasks />
        <Link to="/news" className="group mt-6 flex items-center gap-4 border-y border-border py-5">
          <Newspaper className="shrink-0" size={22} />
          <div className="flex-1">
            <h2 className="text-lg group-hover:text-primary">Actualités</h2>
            <p className="mt-1 text-sm text-muted-foreground">{loading ? 'Chargement…' : !news ? 'Suivi de lecture indisponible' :
              news.total ? `${news.read}/${news.total} articles lus` : 'Aucun article publié'}</p>
          </div>
          <ArrowRight size={18} />
        </Link>
        <Link to="/earnings" className="mt-6 inline-block text-sm font-semibold text-primary hover:underline">Historique des revenus en FCFA →</Link>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default Tasks;
