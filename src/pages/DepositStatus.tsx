import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshProfile } = useAuth();
  
  const depositId = searchParams.get('id');
  const amountParam = searchParams.get('amount');
  const amount = amountParam ? parseInt(amountParam) : 0;

  const [status, setStatus] = useState<Status>('pending');
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [statusMessage, setStatusMessage] = useState('En attente de confirmation...');
  const [operatorCode, setOperatorCode] = useState(searchParams.get('operator') || '');
  const requiresPreAuth = requiresPaymentPreAuthorisation(operatorCode);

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

  const checkDepositStatus = useCallback(async () => {
    if (!depositId) return null;

    try {
      // Ask the server to verify with the payment provider (settles instantly when confirmed).
      const providerResponse = await supabase.functions.invoke('pawapay-status', { body: { depositId } }).catch(() => null);
      const providerResult = providerResponse?.data as { source?: string; checkoutUrl?: string } | null;
      if (providerResult?.source === 'saspay' && !searchParams.get('provider') && typeof providerResult.checkoutUrl === 'string') {
        window.location.assign(providerResult.checkoutUrl);
        return null;
      }
      const { data: deposit, error } = await supabase
        .from('deposits')
        .select('status, failure_reason, operator_code')
        .eq('id', depositId)
        .single();

      if (error) {
        console.error('Error checking deposit:', error);
        return null;
      }

      if (deposit?.operator_code) setOperatorCode(deposit.operator_code);
      return deposit;
    } catch (error) {
      console.error('Error:', error);
      return null;
    }
  }, [depositId, searchParams]);

  // Polling effect
  useEffect(() => {
    if (!depositId || (status !== 'pending' && status !== 'timeout')) return;

    const pollInterval = setInterval(async () => {
      const deposit = await checkDepositStatus();
      
      if (deposit) {
        if (deposit.status === 'completed') {
          setStatus('completed');
          setStatusMessage('Dépôt confirmé !');
          await refreshProfile();
          
          // Redirect after 2 seconds
          setTimeout(() => {
            toast.success('Votre dépôt a été crédité avec succès !');
            navigate('/dashboard');
          }, 2000);
        } else if (deposit.status === 'failed') {
          setStatus('failed');
          setStatusMessage(deposit.failure_reason || 'Le dépôt a échoué');
        }
      }
    }, 10000); // Check local status every ten seconds; the server also reconciles automatically

    return () => clearInterval(pollInterval);
  }, [depositId, status, checkDepositStatus, refreshProfile, navigate]);

  // Countdown effect
  useEffect(() => {
    if (status !== 'pending') return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setStatus('timeout');
          setStatusMessage('Confirmation toujours en cours. Ne refaites pas de dépôt : le suivi continue automatiquement.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  // Get colors based on status
  const getColors = () => {
    switch (status) {
      case 'completed':
        return {
          stroke: '#22c55e', // green-500
          bg: 'bg-green-500/10',
          text: 'text-green-400',
          border: 'border-green-500/30',
        };
      case 'timeout':
        return { stroke: 'hsl(var(--muted-foreground))', bg: 'bg-secondary', text: 'text-muted-foreground', border: 'border-border' };
      case 'failed':
        return {
          stroke: '#ef4444', // red-500
          bg: 'bg-red-500/10',
          text: 'text-red-400',
          border: 'border-red-500/30',
        };
      default:
        return {
          stroke: '#FF1F1F', // accent blue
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

  if (!depositId) {
    navigate('/deposit');
    return null;
  }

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
          <p className="font-display text-4xl text-accent">{formatCurrency(amount)}</p>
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
              stroke="rgba(255,255,255,0.1)"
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
              style={{
                filter: status === 'pending' ? 'drop-shadow(0 0 8px rgba(212, 175, 55, 0.5))' : 
                        status === 'completed' ? 'drop-shadow(0 0 12px rgba(34, 197, 94, 0.6))' :
                        'drop-shadow(0 0 12px rgba(239, 68, 68, 0.6))'
              }}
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
                <CheckCircle className="w-20 h-20 text-green-500" strokeWidth={1.5} />
              </motion.div>
            )}
            {status === 'timeout' && <Clock className="h-20 w-20 text-muted-foreground" />}
            {status === 'failed' && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 10 }}
              >
                <XCircle className="w-20 h-20 text-red-500" strokeWidth={1.5} />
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
              {requiresPreAuth ? 'Aucune autre validation n’apparaît sur votre téléphone. Ne payez pas une seconde fois.' : 'Confirmez le paiement sur votre téléphone via USSD'}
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
};

export default DepositStatus;
