import { useEffect, useState } from 'react';
import { CheckCircle2, Download, MoreVertical, Share, SquarePlus, Smartphone } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import mark from '@/assets/oraclys-logo.png';

type Platform = 'ios' | 'android';
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const detect = (): Platform => (/iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios' : 'android');
const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

const steps: Record<Platform, { icon: typeof Share; title: string; text: string }[]> = {
  ios: [
    { icon: Smartphone, title: 'Ouvrez Safari', text: 'Le site doit être ouvert dans Safari (pas dans WhatsApp ni Chrome).' },
    { icon: Share, title: 'Touchez « Partager »', text: "L'icône carrée avec une flèche vers le haut, en bas de l'écran." },
    { icon: SquarePlus, title: '« Sur l\u2019écran d\u2019accueil »', text: 'Faites défiler le menu puis touchez cette option.' },
    { icon: CheckCircle2, title: 'Touchez « Ajouter »', text: "L'icône ORACLYS apparaît sur votre écran d'accueil." },
  ],
  android: [
    { icon: Smartphone, title: 'Ouvrez Chrome', text: 'Le site doit être ouvert dans Google Chrome.' },
    { icon: MoreVertical, title: 'Touchez le menu ⋮', text: "Les trois points en haut à droite de l'écran." },
    { icon: Download, title: '« Installer l\u2019application »', text: "Ou « Ajouter à l'écran d'accueil » selon votre téléphone." },
    { icon: CheckCircle2, title: 'Confirmez « Installer »', text: "L'icône ORACLYS apparaît avec vos autres applications." },
  ],
};

const Install = () => {
  const [platform, setPlatform] = useState<Platform>(detect);
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalled);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setPrompt(null);
  };

  return (
    <div className="min-h-screen pb-16">
      <PageHeader title="Installer l'application" />
      <main className="mx-auto max-w-md px-4 space-y-5">
        <section className="rounded-sm bg-card border border-border px-5 py-6 text-center">
          <img src={mark} alt="ORACLYS" className="w-20 h-20 mx-auto rounded-sm object-cover" />
          <h2 className="mt-4 font-display text-xl font-extrabold text-foreground">ORACLYS sur votre téléphone</h2>
          <p className="mt-1.5 text-[14px] text-muted-foreground">
            Accès en un geste depuis votre écran d'accueil, en plein écran, sans passer par le navigateur.
          </p>

          {installed ? (
            <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-[14px] font-semibold text-primary">
              <CheckCircle2 className="w-4 h-4" /> Application déjà installée
            </p>
          ) : prompt ? (
            <button onClick={install} className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground py-3.5 font-bold active:scale-[0.98] transition-transform">
              <Download className="w-5 h-5" /> Installer maintenant
            </button>
          ) : null}
        </section>

        {!installed && (
          <section className="rounded-sm bg-card border border-border px-5 py-5">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-secondary p-1 mb-5" role="tablist">
              {(['android', 'ios'] as Platform[]).map((p) => (
                <button
                  key={p}
                  role="tab"
                  aria-selected={platform === p}
                  onClick={() => setPlatform(p)}
                  className={`rounded-full py-2 text-[14px] font-semibold transition-colors ${platform === p ? 'bg-primary text-primary-foreground shadow-soft' : 'text-muted-foreground'}`}
                >
                  {p === 'ios' ? 'iPhone' : 'Android'}
                </button>
              ))}
            </div>

            <ol className="space-y-4">
              {steps[platform].map((s, i) => (
                <li key={s.title} className="flex gap-3.5">
                  <span className="relative flex-shrink-0 w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <s.icon className="w-5 h-5 text-primary" />
                    <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold flex items-center justify-center">{i + 1}</span>
                  </span>
                  <div className="pt-0.5">
                    <p className="text-[15px] font-bold text-foreground">{s.title}</p>
                    <p className="text-[13px] text-muted-foreground leading-snug">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        <p className="text-center text-[12px] text-muted-foreground px-4">
          Aucun téléchargement depuis un store n'est nécessaire. L'application se met à jour automatiquement.
        </p>
      </main>
    </div>
  );
};

export default Install;
