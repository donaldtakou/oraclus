import { useEffect, useState } from 'react';
import { Copy, Gift } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

type Info = { available: boolean; code?: string; used?: number; max_uses?: number; total_given?: number };

export const GiftCodeCard = () => {
  const [info, setInfo] = useState<Info | null>(null);

  const load = async () => {
    const { data, error } = await supabase.rpc('admin_today_gift_code' as never);
    if (!error) setInfo(data as unknown as Info);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="rounded-sm border border-border bg-card p-4 mb-4 flex items-center gap-3">
      <Gift className="w-8 h-8 text-primary flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-foreground">Code cadeau du soir</p>
        {info?.available ? (
          <p className="text-xs text-muted-foreground">
            {info.used}/{info.max_uses} utilisés · {Number(info.total_given || 0).toLocaleString('fr-FR')} FCFA donnés · expire à minuit
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">Disponible à partir de 21 h (heure du Cameroun)</p>
        )}
      </div>
      {info?.available && info.code && (
        <button
          onClick={() => { navigator.clipboard.writeText(info.code!); toast.success('Code copié'); }}
          className="flex items-center gap-2 rounded-sm bg-primary text-primary-foreground px-4 py-2 font-mono font-bold tracking-widest"
        >
          {info.code} <Copy className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
