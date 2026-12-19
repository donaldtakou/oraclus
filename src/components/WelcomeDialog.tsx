import { useState, useEffect } from 'react';
import { X, ArrowRight, Snowflake } from 'lucide-react';
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import Logo from '@/components/Logo';
import { isChristmasDay } from '@/lib/seasonal';

const TELEGRAM_CHANNEL = 'https://t.me/+pcnv8rUjki82YTJk';

const INFO_CONTENT = [
  "ORACLYS : la technologie devient un actif.",
  "10 équipements technologiques disponibles",
  "⚡ Dépôts & retraits automatiques 24H/24 · 7J/7",
  "Parrainage : 35% · 3% · 2%",
  "Activez un équipement dès 3 500 FCFA",
];

interface WelcomeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const WelcomeDialog = ({ open, onOpenChange }: WelcomeDialogProps) => {
  const [currentInfo, setCurrentInfo] = useState(0);
  const christmasDay = isChristmasDay();

  useEffect(() => {
    if (!open) return;
    const interval = setInterval(() => {
      setCurrentInfo((prev) => (prev + 1) % INFO_CONTENT.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 bg-background border border-border",
            "duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "inset-x-0 bottom-0 top-auto w-full max-h-[85vh]",
            "sm:inset-auto sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%]",
            "sm:max-w-md sm:w-[90vw]",
            "overflow-y-auto rounded-t-md sm:rounded-md"
          )}
        >
          <button
            aria-label="Fermer la fenêtre de bienvenue"
            onClick={() => onOpenChange(false)}
            className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-secondary hover:bg-secondary/70 rounded-sm transition-colors z-10"
          >
            <X className="w-4 h-4 text-foreground" strokeWidth={1.5} />
          </button>

          <div className="p-6 md:p-8 pb-0">
            <Logo size="md" className="text-foreground" />
            
            <div className="mt-6">
              <div className="divider-gold mb-4" />
              <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[hsl(var(--festive-pine))]">
                <Snowflake className="h-3.5 w-3.5" /> {christmasDay ? 'Jour de Noël' : 'Saison des fêtes'}
              </p>
              <h2 className="font-display text-4xl md:text-5xl text-foreground leading-tight">
                {christmasDay ? 'Joyeux Noël avec' : 'Bienvenue sur'}<br />
                <span className="text-primary">ORACLYS</span>
              </h2>
            </div>

            <div className="mt-4 h-12 overflow-hidden">
              <p key={currentInfo} className="text-sm text-muted-foreground animate-fade-in">
                {INFO_CONTENT[currentInfo]}
              </p>
            </div>
          </div>

          <div className="p-6 md:p-8 pt-3">
            <div className="mb-5 rounded-sm border border-[hsl(var(--festive-pine)/0.35)] bg-[hsl(var(--festive-pine)/0.08)] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[hsl(var(--festive-pine))] mb-1">Fêtes de fin d'année</p>
              <p className="text-sm text-foreground font-semibold">
                {christmasDay
                  ? 'Toute l’équipe ORACLYS vous souhaite un Joyeux Noël. Vos plans et vos gains automatiques restent actifs 24 h/24.'
                  : 'En cette période de fin d’année, vos plans et vos gains automatiques restent actifs 24 h/24.'}
              </p>
            </div>

            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-3">
              Rejoignez la communauté
            </p>

            
            <a href={TELEGRAM_CHANNEL} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-between py-4 border-t border-white/10 group">
              <span className="font-display text-lg text-foreground group-hover:text-accent transition-colors">
                Groupe Telegram
              </span>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-accent group-hover:translate-x-1 transition-all" strokeWidth={1.5} />
            </a>

            

          </div>

          <div className="p-6 md:p-8 pt-0 pb-8 safe-area-bottom">
            <button
              onClick={() => onOpenChange(false)}
              className="w-full bg-accent text-accent-foreground font-bold text-base py-4 rounded-sm hover:bg-accent/90 transition-all"
            >
              Accéder à mon espace
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default WelcomeDialog;
