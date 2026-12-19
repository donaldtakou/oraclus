import { useCallback, useEffect, useState } from 'react';
import { Workspace } from '@/components/app/Workspace';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import BottomNavigation from '@/components/BottomNavigation';

type Question = { id: string; question: string; options: string[]; order_index: number };

const Quiz = () => {
  const { user, refreshProfile } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [done, setDone] = useState<{ correct: number; total: number; reward: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('get_quiz_questions');
    setQuestions(
      ((data as { id: string; question: string; options: unknown; order_index: number }[]) || []).map((q) => ({
        id: q.id,
        question: q.question,
        options: (q.options as string[]) || [],
        order_index: q.order_index,
      })),
    );

    if (user) {
      const today = new Date().toISOString().split('T')[0];
      const { data: attempt } = await supabase
        .from('quiz_attempts')
        .select('correct_count, total_count, reward')
        .eq('user_id', user.id)
        .eq('attempt_date', today)
        .maybeSingle();
      if (attempt) {
        setDone({ correct: attempt.correct_count, total: attempt.total_count, reward: Number(attempt.reward) });
      }
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async () => {
    if (submitting) return;
    if (Object.keys(answers).length < questions.length) {
      toast.error('Répondez à toutes les questions');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc('submit_quiz', { p_answers: answers });
      if (error) throw error;
      const res = data as { success: boolean; correct?: number; total?: number; amount?: number; message?: string };
      if (res?.success) {
        setDone({ correct: res.correct ?? 0, total: res.total ?? 0, reward: res.amount ?? 0 });
        toast.success(res.amount ? `Quiz terminé : +${res.amount} FCFA` : 'Quiz terminé');
        await refreshProfile();
      } else {
        toast.error(res?.message || 'Quiz indisponible');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setSubmitting(false);
    }
  };

  const answered = Object.keys(answers).length;

  return (
    <>
      <Workspace kicker="Tâches du jour" title="Quiz récompensé" intro="+20 FCFA par bonne réponse · un quiz par jour · règlement de la plateforme">
        {loading && <p className="py-10 text-center text-sm text-muted-foreground">Chargement…</p>}
        {done ? (
          <div className="max-w-xl border-y border-border py-10">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Quiz du jour terminé</p>
            <p className="num mt-2 font-display text-5xl font-bold">{done.correct}<span className="text-2xl text-muted-foreground">/{done.total}</span></p>
            <p className="num mt-2 text-lg font-semibold text-success">+{done.reward} FCFA</p>
            <p className="mt-4 text-sm text-muted-foreground">Revenez demain pour un nouveau quiz.</p>
          </div>
        ) : (
          <div className="max-w-3xl pb-24">
            <ol className="divide-y divide-border">
              {questions.map((q, qi) => (
                <li key={q.id} className="grid grid-cols-[32px_1fr] gap-x-4 py-6 first:pt-0">
                  <span className="num pt-0.5 text-sm font-semibold text-muted-foreground">{String(qi + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="font-medium leading-snug">{q.question}</p>
                    <div role="radiogroup" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oi) => {
                        const selected = answers[q.id] === oi;
                        return (
                          <button key={oi} role="radio" aria-checked={selected} onClick={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                            className={cn('flex items-center gap-3 rounded-sm border px-3.5 py-3 text-left text-sm transition-colors', selected ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-border hover:border-foreground/50')}>
                            <span className="num w-4 text-xs font-semibold text-muted-foreground">{String.fromCharCode(65 + oi)}</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background">
              <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 lg:px-8">
                <span className="num text-sm text-muted-foreground">{answered}/{questions.length} réponses</span>
                <button onClick={handleSubmit} disabled={submitting || questions.length === 0}
                  className="ml-auto h-11 rounded-sm bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {submitting ? 'Envoi…' : 'Valider mes réponses'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Workspace>
      {done && <BottomNavigation />}
    </>
  );
};

export default Quiz;
