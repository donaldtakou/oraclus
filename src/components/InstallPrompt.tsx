import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = 'oraclys_install_dismissed';

/** Bandeau mobile invitant à installer l'application (manifest seul, pas de service worker). */
export default function InstallPrompt() {
  const { pathname } = useLocation();
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const inFrame = window.self !== window.top;
    if (standalone || inFrame || localStorage.getItem(KEY)) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); setShow(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    let t: number | undefined;
    if (isIos) { setIos(true); t = window.setTimeout(() => setShow(true), 4000); }
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); if (t) clearTimeout(t); };
  }, []);

  if (!show || !['/', '/dashboard', '/profile'].includes(pathname)) return null;
  const close = () => { localStorage.setItem(KEY, '1'); setShow(false); };
  const install = async () => {
    if (evt) { await evt.prompt(); await evt.userChoice; close(); }
    else window.location.href = '/install';
  };

  return (
    <div className="fixed inset-x-3 z-[60] flex items-center gap-3 rounded-md border border-border bg-card p-3 shadow-lg"
      style={{ bottom: 'calc(76px + env(safe-area-inset-bottom))' }}>
      <img src="/icon-192.png" alt="" className="h-10 w-10 rounded-md" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Installer ORACLYS</p>
        <p className="text-xs text-muted-foreground">{ios ? 'Ajoutez l\u2019application à votre écran d\u2019accueil.' : 'Accès rapide depuis votre écran d\u2019accueil.'}</p>
      </div>
      <button onClick={install} className="inline-flex h-9 items-center gap-1 rounded-sm bg-primary px-3 text-xs font-semibold text-primary-foreground">
        <Download className="h-4 w-4" /> {ios ? 'Voir' : 'Installer'}
      </button>
      <button onClick={close} aria-label="Fermer" className="p-1 text-muted-foreground"><X className="h-4 w-4" /></button>
    </div>
  );
}
