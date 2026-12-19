import { DAY_MS } from './robot-simulator';

type Question = [prompt: string, correct: string, alternative: string, other: string];

const bank: Question[] = [
  ['Quel jour du mois de décembre fête-t-on Noël ?', 'Le 25', 'Le 24', 'Le 31'],
  ['Une personne vous demande votre code de paiement pour vous offrir un cadeau. Que faire ?', 'Refuser et signaler la demande', 'Envoyer le code', 'Transmettre la moitié du code'],
  ['Quel objet décore souvent le sommet du sapin ?', 'Une étoile', 'Un sablier', 'Un cadenas'],
  ['Un prix passe de 100 à 90. Quelle est sa variation ?', '−10 %', '+10 %', '−90 %'],
  ['Dans quel mois commence le jour de l’An ?', 'Janvier', 'Décembre', 'Février'],
  ['Quel élément faut-il vérifier avant de confirmer un transfert ?', 'Le destinataire, le montant et les frais', 'La couleur du bouton', 'Le nombre de notifications'],
  ['Quel animal tire traditionnellement le traîneau du père Noël ?', 'Le renne', 'Le lion', 'Le panda'],
  ['Qu’indique une bougie journalière clôturée ?', 'Les cours observés sur une journée passée', 'Le cours du lendemain', 'Un rendement assuré'],
  ['Vous partagez 18 biscuits de Noël entre 6 amis à parts égales. Combien chacun en reçoit-il ?', '3', '4', '6'],
  ['Une application affiche « en attente » après un paiement. Quel est le bon réflexe ?', 'Vérifier son statut avant de réessayer', 'Répéter le paiement immédiatement', 'Supprimer le reçu'],
  ['Quelle pâtisserie de Noël porte le nom d’un morceau de bois ?', 'La bûche', 'La galette', 'La brioche'],
  ['À quoi sert un reçu de transaction ?', 'À retrouver la référence de l’opération', 'À deviner un mot de passe', 'À supprimer les frais'],
  ['Combien de jours compte décembre ?', '31', '30', '28'],
  ['Quel mot de passe privilégier pour son compte ?', 'Un mot de passe long et unique', 'Sa date de naissance', 'Le même que sur tous ses comptes'],
  ['Quelle date précède le jour de Noël ?', 'Le 24 décembre', 'Le 26 décembre', 'Le 1er janvier'],
  ['Que mesure le volume échangé sur une période ?', 'La quantité échangée', 'Le profit garanti', 'La durée d’un abonnement'],
  ['Il reste 8 cadeaux à emballer. Vous en emballez 5. Combien en reste-t-il ?', '3', '5', '13'],
  ['Où vérifier un message qui prétend venir de votre opérateur ?', 'Dans son application officielle', 'Sur le lien inconnu du message', 'Dans les commentaires d’une publicité'],
  ['Quel objet ouvre-t-on jour après jour en attendant Noël ?', 'Un calendrier de l’Avent', 'Une horloge', 'Une boussole'],
  ['Des frais de 20 sont déduits d’un montant de 500. Quel montant reste-t-il ?', '480', '520', '400'],
  ['Quel arbre décore-t-on traditionnellement à Noël ?', 'Un sapin', 'Un bananier', 'Un manguier'],
  ['Un actif a progressé hier. Que sait-on de son prix demain ?', 'Il reste inconnu', 'Il augmentera forcément', 'Il ne peut plus baisser'],
  ['Quel est le lendemain du 25 décembre ?', 'Le 26 décembre', 'Le 24 décembre', 'Le 1er janvier'],
  ['Quel est le rôle de la double authentification ?', 'Ajouter une étape de vérification', 'Gagner des points', 'Accélérer les paiements'],
  ['Que suspend-on souvent au sapin de Noël ?', 'Des guirlandes', 'Des chaussures de sport', 'Des casseroles'],
  ['Une simulation affiche un bénéfice. Que représente-t-il ?', 'Le résultat d’un scénario', 'Un virement bancaire', 'Un montant à retirer'],
  ['Vous préparez quatre paquets de cinq bougies. Combien de bougies utilisez-vous ?', '20', '9', '15'],
  ['Que faire si vous constatez une opération inconnue ?', 'Contacter le service officiel de son opérateur', 'Publier ses identifiants', 'Effacer son historique'],
  ['Combien de jours séparent le 20 décembre du 25 décembre ?', '5', '4', '6'],
  ['Un cours ouvre à 12 et clôture à 15. Quel est l’écart ?', '3', '12', '27'],
  ['Quel cadeau peut-on envoyer sous forme de message écrit ?', 'Une carte de vœux', 'Une écharpe', 'Une bougie'],
];

// The 11-question stride keeps consecutive sets disjoint, even across the end of the bank.
export function christmasQuestions(day: number) {
  const date = new Date(day * DAY_MS);
  if (date.getUTCMonth() !== 11 || date.getUTCDate() > 25) return [];
  const count = 5 + (day * 5 + Math.floor(day / 7)) % 6;
  return Array.from({ length: count }, (_, i) => {
    const [prompt, correct, ...options] = bank[(day * 11 + i) % bank.length];
    const answer = (day + i * i + Math.floor(i / 2)) % 3;
    options.splice(answer, 0, correct);
    return { prompt, options, answer };
  });
}

export type QuizResult = { answers: number[]; points: number };

export function readQuiz(raw: string | null, count: number): QuizResult | null {
  if (!raw) return null;
  const value = JSON.parse(raw);
  if (!Array.isArray(value?.answers) || !count || value.answers.length !== count ||
    !value.answers.every((a: number) => Number.isInteger(a) && a >= 0 && a <= 2) ||
    !Number.isInteger(value.points) || value.points < 100 || value.points > 300) {
    throw new Error('Résultat de quiz invalide');
  }
  return value;
}

// A single participation draw per local day record. This never writes to the wallet.
export function finishQuiz(key: string, day: number, answers: number[]): QuizResult {
  const count = christmasQuestions(day).length;
  const done = readQuiz(localStorage.getItem(key), count);
  if (done) return done;
  const draw = JSON.stringify({ answers, points: 100 + Math.floor(Math.random() * 201) });
  const result = readQuiz(draw, count);
  if (!result) throw new Error('Quiz indisponible');
  localStorage.setItem(key, draw);
  return result;
}
