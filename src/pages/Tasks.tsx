import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

const nf = new Intl.NumberFormat('fr-FR');

const Tasks = () => {
  const { user } = useAuth();
  const [quiz, setQuiz] = useState<{ correct: number; total: number; reward: number } | null>(null);
  const [news, setNews] = useState({ total: 0, read: 0, pendingReward: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
    const today = new Date().toISOString().split('T')[0];
    const [{ data: attempt }, { data: articles }, { data: reads }] = await Promise.all([
      supabase.from('quiz_attempts').select('correct_count, total_count, reward').eq('user_id', user.id).eq('attempt_date', today).maybeSingle(),
      supabase.from('news_articles').select('id, reward').eq('is_active', true),
      supabase.from('news_reads').select('article_id').eq('user_id', user.id),
    ]);
    setQuiz(attempt ? { correct: attempt.correct_count, total: attempt.total_count, reward: Number(attempt.reward) } : null);
    const readIds = new Set((reads || []).map(r => r.article_id));
    const list = (articles || []) as { id: string; reward: number }[];
    setNews({ total: list.length, read: list.filter(a => readIds.has(a.id)).length, pendingReward: list.filter(a => !readIds.has(a.id)).reduce((s, a) => s + Number(a.reward || 0), 0) });
    } catch (e) {
      console.error('Tasks load error:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const tasks = [
    { n: '01', to: '/quiz', title: 'Quiz récompensé', desc: 'Répondez aux questions du jour sur le règlement de la plateforme.', reward: '+20 FCFA par bonne réponse',
      done: !!quiz, status: quiz ? `Terminé · ${quiz.correct}/${quiz.total} · +${nf.format(quiz.reward)} FCFA` : 'À faire aujourd\'hui' },
    { n: '02', to: '/news', title: "Lecture des actualités", desc: "Lisez les articles de l'entreprise jusqu'au bout pour débloquer la récompense.", reward: news.pendingReward ? `+${nf.format(news.pendingReward)} FCFA disponibles` : 'Récompense par article',
      done: news.total > 0 && news.read === news.total, status: news.total ? `${news.read}/${news.total} articles lus` : 'Aucun article publié' },
  ];
  const completed = tasks.filter(t => t.done).length;

  return (
    <>
      <Workspace kicker="Récompenses" title="Tâches du jour" intro="Des actions courtes, renouvelées chaque jour, pour compléter vos revenus.">
        <div className="mb-8 flex items-center gap-4">
          <p className="num font-display text-3xl font-bold">{loading ? '…' : completed}<span className="text-lg text-muted-foreground">/{tasks.length}</span></p>
          <div className="flex-1">
            <p className="text-sm font-medium">tâches terminées aujourd'hui</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-sm bg-secondary"><div className="h-full bg-primary transition-all" style={{ width: `${(completed / tasks.length) * 100}%` }} /></div>
          </div>
        </div>
        <ol className="divide-y divide-border border-y border-border">
          {tasks.map(t => (
            <li key={t.n}>
              <Link to={t.to} className="group grid grid-cols-[40px_1fr_auto] items-start gap-4 py-6 sm:grid-cols-[56px_1fr_220px_24px] sm:items-center">
                <span className="num font-display text-2xl font-bold text-muted-foreground">{t.n}</span>
                <div>
                  <h2 className="font-display text-lg font-semibold group-hover:text-primary">{t.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{t.desc}</p>
                  <p className="mt-2 text-xs font-semibold text-primary">{t.reward}</p>
                </div>
                <p className={cn('flex items-center gap-1.5 text-sm max-sm:col-start-2 max-sm:row-start-2', t.done ? 'text-success' : 'text-muted-foreground')}>
                  {t.done && <CheckCircle2 className="h-4 w-4" />}{loading ? '…' : t.status}
                </p>
                <ArrowRight className="hidden h-5 w-5 text-muted-foreground group-hover:text-foreground sm:block" />
              </Link>
            </li>
          ))}
        </ol>
        <Link to="/earnings" className="mt-6 inline-block text-sm font-semibold text-primary hover:underline">Voir le détail de mes revenus →</Link>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default Tasks;
