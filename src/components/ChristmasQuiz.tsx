import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Gift } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { christmasQuestions, finishQuiz, readQuiz, type QuizResult } from '@/lib/christmas-quiz';
import { utcDay } from '@/lib/robot-simulator';

export default function ChristmasQuiz({ day }: { day: number }) {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const storageKey = 'oraclys.christmas.v1.' + (user?.id ?? 'guest') + '.' + day;
  const questions = christmasQuestions(day);
  if (!questions.length) return params.has('quiz') ?
    <p className="mt-5 text-sm text-muted-foreground">Le quiz de Noël est ouvert du 1er au 25 décembre inclus (UTC).</p> : null;

  return <DailyQuiz key={storageKey} {...{ day, storageKey, questions }} initialOpen={params.has('quiz')} />;
}

function DailyQuiz({ day, storageKey, questions, initialOpen }: {
  day: number;
  storageKey: string;
  questions: ReturnType<typeof christmasQuestions>;
  initialOpen: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [answers, setAnswers] = useState<number[]>([]);
  const [done, setDone] = useState<QuizResult | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const count = questions.length;

  useEffect(() => {
    const refresh = () => {
      try {
        setDone(readQuiz(localStorage.getItem(storageKey), count));
      } catch {
        setError('Le résultat du jour est inaccessible sur ce navigateur.');
      }
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [storageKey, count]);

  const choose = async (choice: number) => {
    if (done || saving || day !== utcDay()) return;
    const values = [...answers, choice];
    if (values.length < count) {
      setAnswers(values);
      return;
    }
    setSaving(true);
    const save = () => day === utcDay() ? finishQuiz(storageKey, day, values) : null;
    try {
      setDone(navigator.locks ? await navigator.locks.request(storageKey, save) : save());
      setError('');
    } catch {
      setError('Impossible d’enregistrer le résultat. Vérifiez le stockage du navigateur.');
    } finally {
      setSaving(false);
    }
  };
  const question = questions[answers.length];
  const score = done?.answers.filter((choice, i) => questions[i].answer === choice).length;

  return (
    <section className="surface mt-5 p-4 sm:p-6" aria-labelledby="quiz-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow inline-flex items-center gap-2 text-accent"><Gift size={16} />Bonus facultatif · 1–25 décembre UTC</p>
          <h2 id="quiz-title" className="mt-1 text-xl">Quiz de Noël</h2>
        </div>
        <button type="button" aria-expanded={open} className="btn-ghost" onClick={() => setOpen(!open)}>
          {open ? 'Réduire' : done ? 'Revoir les réponses' : answers.length ? 'Continuer' : 'Commencer le quiz'}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {count} questions aujourd’hui. Terminez le quiz pour obtenir entre 100 et 300 points tirés au sort, une fois par jour.
        Ces points restent sur ce navigateur. Ils ne sont pas retirables et ne comptent pas dans la progression des robots.
      </p>
      {error && <p className="mt-3 text-sm text-accent" role="alert">{error}</p>}
      {done && <p role="status" className="mt-4 flex items-center gap-2 font-semibold text-success">
        <Check size={18} />{score}/{count} correctes · +{done.points} points de Noël
      </p>}
      {open && (done ? (
        <ol className="mt-4 divide-y divide-border border-t border-border">
          {questions.map((q, i) => <li key={q.prompt} className="py-3 text-sm">
            <p className="font-medium">{i + 1}. {q.prompt}</p>
            {done.answers[i] !== q.answer && <p className="mt-1 text-muted-foreground line-through">{q.options[done.answers[i]]}</p>}
            <p className="mt-1 text-success">{q.options[q.answer]}</p>
          </li>)}
        </ol>
      ) : (
        <fieldset disabled={saving} className="mt-5 w-full min-w-0" aria-live="polite">
          <legend className="w-full border-t border-border pt-4 font-medium">
            <span className="num mb-2 block text-xs font-semibold text-muted-foreground">Question {answers.length + 1} / {count}</span>
            {question.prompt}
          </legend>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {question.options.map((option, i) => (
              <button type="button" key={option} onClick={() => void choose(i)}
                className="min-h-12 rounded-sm border border-border px-3 py-2 text-left text-sm hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </section>
  );
}
