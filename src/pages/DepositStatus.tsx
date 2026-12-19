import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle, XCircle, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/plans';
import { requiresPaymentPreAuthorisation } from '../../supabase/functions/_shared/payment-rules';

type Status = 'pending' | 'completed' | 'failed' | 'timeout';

const TOTAL_SECONDS = 300; // 5 minutes

const DepositStatus = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const id = params.get('id');
  if (!user || !id) return <Navigate to="/deposit" replace />;
  return <DepositReceipt key={user.id + '/' + id} depositId={id} userId={user.id} hasProvider={!!params.get('provider')} />;
};

function DepositReceipt({ depositId, userId, hasProvider }: { depositId: string; userId: string; hasProvider: boolean }) {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [amount, setAmount] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<'completed' | 'failed' | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [failure, setFailure] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const [operatorCode, setOperatorCode] = useState('');
  const requiresPreAuth = requiresPaymentPreAuthorisation(operatorCode);
  const status: Status = outcome ?? (secondsLeft > 0 ? 'pending' : 'timeout');
  const statusMessage = outcome === 'completed' ? 'Dépôt confirmé' :
    outcome === 'failed' ? failure || 'Le dépôt a échoué.' :
    unavailable ? 'Suivi indisponible. Vérifiez le relevé avant toute nouvelle demande.' :
    status === 'timeout' ? 'Confirmation toujours en cours. Le suivi continue automatiquement.' :
    'En attente de confirmation…';

  // Calculate progress for the circle (0 to 1)
  const progress = secondsLeft / TOTAL_SECONDS;
  
  // Circle dimensions
  const size = 220;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  // Format time display
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeDisplay = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  // Never show an amount or operator supplied by a return link as a verified receipt.
  useEffect(() => {
    let stopped = false;
    let timer: number;
    const read = async (poll: boolean) => {
      try {
        // Check existing payments even when new dispatch is paused.
        const response = poll ? await supabase.functions.invoke('pawapay-status', { body: { depositId } }).catch(() => null) : null;
        if (stopped) return;
        const { data: row, error } = await supabase.from('deposits')
          .select('amount, status, failure_reason, operator_code')
          .eq('id', depositId).eq('user_id', userId).single();
        if (stopped) return;
        const value = Number(row?.amount);
        if (error || !row || !Number.isFinite(value) || value <= 0) {
          setUnavailable(true);
        } else {
          setUnavailable(false);
          setAmount(value);
          setOperatorCode(row.operator_code ?? '');
          if (row.status === 'completed' || row.status === 'failed') {
            setFailure(row.failure_reason || '');
            setOutcome(row.status);
            return;
          }
          const result = response?.data;
          if (!hasProvider && row.status === 'pending' && result?.source === 'saspay' && typeof result.checkoutUrl === 'string') {
            const checkout = new URL(result.checkoutUrl);
            if (checkout.protocol === 'https:' && (checkout.hostname === 'saspay.me' || checkout.hostname.endsWith('.saspay.me'))) {
              window.location.assign(checkout.href);
              return;
            }
          }
        }
      } catch {
        if (!stopped) setUnavailable(true);
      }
      if (!stopped) timer = window.setTimeout(() => void read(true), 10_000);
    };
    void read(false);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [depositId, userId, hasProvider]);

  useEffect(() => {
    if (status !== 'pending') return;
    const timer = window.setInterval(() => setSecondsLeft(s => Math.max(s - 1, 0)), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status !== 'completed') return;
    const timer = window.setTimeout(() => {
      void refreshProfile();
      toast.success('Dépôt confirmé sur votre relevé.');
      navigate('/dashboard', { replace: true });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [status, refreshProfile, navigate]);

  // Get colors based on status
  const getColors = () => {
    switch (status) {
      case 'completed':
        return {
          stroke: 'hsl(var(--success))',
          bg: 'bg-success/10',
          text: 'text-success',
          border: 'border-success/30',
        };
      case 'timeout':
        return { stroke: 'hsl(var(--muted-foreground))', bg: 'bg-secondary', text: 'text-muted-foreground', border: 'border-border' };
      case 'failed':
        return {
          stroke: 'hsl(var(--destructive))',
          bg: 'bg-destructive/10',
          text: 'text-destructive',
          border: 'border-destructive/30',
        };
      default:
        return {
          stroke: 'hsl(var(--accent))',
          bg: 'bg-accent/10',
          text: 'text-accent',
          border: 'border-accent/30',
        };
    }
  };

  const colors = getColors();

  const handleRetry = () => {
    navigate('/deposit');
  };

  const handleGoBack = () => {
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 flex flex-col items-center"
      >
        {/* Amount display */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <p className="text-muted-foreground text-sm uppercase tracking-widest mb-2">Montant du dépôt</p>
          <p className="font-display text-4xl text-accent">{amount == null ? '—' : formatCurrency(amount)}</p>
        </motion.div>

        {/* Circular Timer */}
        <div className="relative mb-8">
          <svg 
            width={size} 
            height={size} 
            className="transform -rotate-90"
          >
            {/* Background circle */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth={strokeWidth}
            />
            {/* Progress circle */}
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={colors.stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: 0 }}
              animate={{ strokeDashoffset }}
              transition={{ duration: 0.5, ease: 'linear' }}
            />
          </svg>

          {/* Center content */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {status === 'pending' && (
              <>
                <span className={`font-display text-5xl ${colors.text}`}>{timeDisplay}</span>
                <span className="text-muted-foreground text-xs uppercase tracking-widest mt-2">restant</span>
              </>
            )}
            {status === 'completed' && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 10 }}
              >
                <CheckCircle className="w-20 h-20 text-success" strokeWidth={1.5} />
              </motion.div>
            )}
            {status === 'timeout' && <Clock className="h-20 w-20 text-muted-foreground" />}
            {status === 'failed' && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 10 }}
              >
                <XCircle className="w-20 h-20 text-destructive" strokeWidth={1.5} />
              </motion.div>
            )}
          </div>
        </div>

        {/* Status message */}
        <motion.div
          key={status}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`px-6 py-4 rounded-sm border ${colors.bg} ${colors.border} mb-8 text-center max-w-sm`}
        >
          <p className={`font-medium ${colors.text}`}>{statusMessage}</p>
          {status === 'pending' && (
            <p className="text-muted-foreground text-sm mt-2">
              {requiresPreAuth ? 'Ne saisissez pas de nouveau code pendant la vérification.' : 'Ne faites pas de deuxième paiement pendant la vérification.'}
            </p>
          )}
          {status === 'failed' && requiresPreAuth && <p className="mt-2 text-sm text-muted-foreground">Demandez un nouveau code SMS en composant *144*4*6# pour le montant exact avant de réessayer. Le précédent code ne peut pas être réutilisé.</p>}
        </motion.div>

        {/* Action buttons */}
        {(status === 'failed' || status === 'timeout') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex gap-4"
          >
            <Button variant="outline"
              onClick={handleGoBack}
              className="px-6 py-3 border border-border text-foreground rounded-lg hover:bg-secondary transition-colors"
            >
              Retour
            </Button>
            {status === 'failed' && <Button
              onClick={handleRetry}
              className="px-6 py-3 bg-accent text-primary font-semibold rounded-lg hover:bg-accent/90 transition-colors"
            >
              Réessayer
            </Button>}
          </motion.div>
        )}

        {status === 'completed' && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-muted-foreground text-sm"
          >
            Redirection vers le tableau de bord...
          </motion.p>
        )}

        {status === 'pending' && (
          <Button variant="ghost"
            onClick={handleGoBack}
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Revenir au compte
          </Button>
        )}
      </motion.div>
    </div>
  );
}

export default DepositStatus;
