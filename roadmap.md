# Roadmap — refonte phase 2 (pages internes)
## Maintenance IberionPay
- [x] Suspendre les envois et validations de retraits pour tous : réglage actif et protection en base vérifiés, 88 demandes conservées en attente, fonctions déployées, 23 tests et parcours mobile fictif réussis.
- [ ] Afficher l’avis de maintenance sur l’hébergement externe — nécessite le redéploiement Vercel par le propriétaire ; le blocage des paiements est déjà actif.
## Crédits administrateur et promoteurs
- [x] Exclure les crédits administrateur des commissions et attribuer le statut promoteur sans droits administrateur.
- [x] Permettre un crédit explicitement retirable par l’administrateur ; préserver les commissions réelles et les dépôts personnels.
- [x] Corriger uniquement les commissions administrateur erronées, sans solde négatif — vérifié : aucune commission de ce type en base, aucun solde modifié.
- [x] Tester les règles financières (70 tests) et vérifier le formulaire administrateur sur téléphone avec données simulées.
## Mise à jour IberionPay du 10 décembre
- [x] Orange Burkina : instructions USSD, code SMS obligatoire transmis à IberionPay, attente et refus adaptés ; tests et parcours navigateur simulés réussis.
- [x] Moov Gabon : dépôt, disponibilité, retrait initial et relance ; tests et formulaires simulés vérifiés, aucun taux modifié.
- [ ] Vérifier un paiement réel après redéploiement Vercel — nécessite l’autorisation du propriétaire pour un mouvement d’argent.
## Correction mobile demandée
- [x] Supprimer le verrouillage concurrent de la fenêtre de bienvenue et vérifier le défilement dans les deux sens — deux tests de régression réussis.
- [x] Alléger le chargement des pages et vérifier l'accès aux huit plans sur téléphone — contrôle navigateur à 320, 390 et 1280 px avec données simulées ; session réelle indisponible.

- [x] Compte de test sans solde créé (237699990001, mot de passe hors dépôt)
- [x] Dashboard · Dépôts · Retraits · Plans · Actifs · Historique — redessinés et vérifiés avec le compte de test
- [ ] Équipe et parrainage
- [ ] Tâches (route /tasks → /investments ; Quiz/Actualités)
- [ ] Codes cadeaux (Redeem, Coupons)
- [ ] Profil · Notifications · Paramètres (Security, ChangePassword, ProfileEdit)
- [ ] Administration (le compte de test n'est pas admin : vérification visuelle impossible sans rôle admin)
- [ ] Plans vides en base : vérifier tableau des plans avec de vraies données une fois les plans créés

## IberionPay — migration demandée
- [x] Étendre les paiements aux sept pays documentés et vérifier les restrictions par opérateur — 61 tests, connexion réelle et 14 formulaires simulés vérifiés
- [x] Nouveaux dépôts et tous les chemins de retrait via IberionPay
- [x] Confirmation signée et rapprochement automatique, suivi des anciens paiements
- [x] Connexion fournisseur vérifiée, 28 tests et refus des appels non autorisés
- [ ] Validation dépôt/retrait réel et pages connectées — nécessite un paiement autorisé par le propriétaire et sa session dans l’aperçu

## Vidéo tutoriel des dépôts (9:16)
- [x] Captures des 6 pays et voix off africaine en français (71 s)
- [x] Montage vidéo livré (75 s)
