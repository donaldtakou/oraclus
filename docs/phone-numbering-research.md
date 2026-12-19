# Vérification des numéros mobiles — 20 novembre 2026

> Note du 19 décembre 2026. Cette étude conserve le périmètre historique. La liste actuelle des inscriptions suit `src/lib/registration-phone-plans.json`, la migration 0008 et les réseaux SasPay disponibles. Les comptes existants conservent leurs anciens indicatifs.

## Périmètre et limites

Sept pays proposés à l'inscription : Cameroun, Burkina Faso, Côte d'Ivoire, Bénin, Congo-Brazzaville, Gabon, Sénégal. Sources publiques consultées et métadonnées mobiles de **libphonenumber-js 1.13.17**. Il ne s'agit pas d'un registre exhaustif certifié de toutes les attributions de 2026 : les publications disponibles ont des dates différentes, certains blocs ne sont pas documentés publiquement et les métadonnées peuvent être en retard. Réexaminer les décisions des régulateurs lors des mises à jour.

Un numéro au bon format peut être inventé, inactif ou non attribué à un abonné. **Seule une vérification OTP reçue et confirmée prouve la maîtrise du numéro. Aucun OTP n'est ajouté par ce changement.** La portabilité interdit de déduire avec certitude l'opérateur actuel du préfixe ; les opérateurs de paiement proposés ne définissent pas les opérateurs autorisés à s'inscrire. Wave est un service de paiement, pas un bloc de numéros mobiles autonome. Les familles béninoises 0125–0129 sont classées mixtes fixe/mobile : elles restent acceptées pour ne pas exclure de vrais mobiles, mais le préfixe seul ne permet pas de trancher leur type de ligne.

## Résultats utilisés

| Pays | Indicatif | Format mobile accepté | Principales plages / informations |
|---|---|---|---|
| Cameroun | +237 | 9 chiffres | 62x (Camtel), 640–642 et 655–659/686–689/69x (Orange), 650–654/67x/680–683 (MTN), 66x/685 (Viettel). Validation des familles mobiles 62x, 640–642, 65x–69x ; pas de prétention à vérifier chaque sous-bloc attribué. |
| Burkina Faso | +226 | 8 chiffres | 01–07, 44–46, 50–58, 60–79 selon les métadonnées mobiles. La décision n°2025-000258 confirme explicitement **44 pour Orange**. Les anciens noms Airtel/Telmob/ONATEL figurent dans les documents historiques ; Orange, Moov Africa et Telecel sont les réseaux de référence. |
| Côte d'Ivoire | +225 | 10 chiffres | 01 (Moov), 05 (MTN), 07 (Orange). Les numéros fixes 21/25/27 ne sont pas des mobiles. |
| Bénin | +229 | 10 chiffres | **01 obligatoire**, suivi d'une famille mobile 25–29, 4x, 5x, 6x ou 9x suivant les métadonnées. Les familles 20–24 sont exclues comme fixes. Les articles de presse de 2026 regroupent parfois les ressources fixes et mobiles de Celtiis : ne pas accepter 0120–0124 sur cette seule base. |
| Congo-Brazzaville | +242 | 9 chiffres, zéro conservé | 01/04/05/06 dans le plan historique ; certaines ressources 02 sont classées mobiles par les métadonnées. MTN a reçu la série **061000000–061999999**, mise en service le 9 octobre 2024. Ne pas confondre +242 et +243. |
| Gabon | +241 | 9 chiffres locaux avec 0 ; **8 chiffres après +241 sans 0** | Formats actuels : 060/061 (sous-blocs), 062/065/066 et 074/076/077. Les anciens 02/04/05/06/07 à huit chiffres locaux ne sont plus acceptés à l'inscription. Zéro local retiré pour l'identité internationale. |
| Sénégal | +221 | 9 chiffres | Familles mobiles 70/71/75/76/77/78/79 et 721 selon les métadonnées ; 70 Expresso, 76 Yas/ex-Free, 77/78 Orange, 75 MVNO notamment Promobile. Ne pas attribuer automatiquement l'opérateur courant. |

## Références consultées

- UIT : [Plans nationaux de numérotation](https://www.itu.int/oth/t0202/en).
- Cameroun : [ART — plan national officiel](https://www.art.cm/en/node/246773), [PDF](https://www.art.cm/sites/default/files/documents/PLAN%20NATIONAL%20DE%20NUMEROTATION.pdf), [Libon Orange, 11 septembre 2026](https://help.libon.com/fr/articles/183074-liste-des-indicatifs-orange-cameroun).
- Burkina Faso : [ARCEP — PNN et décision du 23 août 2024](https://www.arcep.bf/plan-national-de-numerotation-pnn/), [décision du 27 juin 2025, mise à jour du site 22 avril 2026](https://www.arcep.bf/download/decision-27-06-2025-n258/), [UIT : attributions publiées jusqu'à mai 2023](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000210020PDFF.pdf). La décision scannée a été téléchargée et lue par OCR ; elle attribue le préfixe 44.
- Côte d'Ivoire : [ARTCI FAQ](https://artci.ci/faq/), [Orange — passage à 10 chiffres](https://www.orange.ci/fr/plan-national-de-numerotation-a-10-chiffres.html). La page historique ARTCI « Plan national » reste datée de 2014 et décrit huit chiffres : ne pas la réutiliser comme règle actuelle.
- Bénin : [ARCEP communiqué janvier 2025](https://arcep.bj/wp-content/uploads/2025/01/Communiqu%C3%A9-n2.pdf), [ARCEP ressources](https://arcep.bj/les-ressources-en-numerotation/), [Moov — migration](https://www.moov-africa.bj/faq-changement-du-plan-national-de-numerotation/), [Koriactu, mars/octobre 2026 — source secondaire à interpréter avec prudence](https://koriactu.com/prefixes-par-reseau-de-telephonie-benin-arcep/).
- Congo : [ARPCE PNN](https://drsce.arpce.cg/homologation-et-numerotation/numerotation/), [UIT compilation ARPCE, novembre 2024](https://www.itu.int/dms_pub/itu-t/oth/02/02/T020200002E0009PDFF.pdf).
- Gabon : [UIT — notification ARCEP du 28 février 2024](https://www.itu.int/dms_pub/itu-t/oth/02/02/T020200004E0005PDFE.pdf), [ARCEP formulaire confirmant la migration](https://www.arcep.ga/uploads/reglementation/formulaires/NouveauDossier/DEMANDE%20DE%20BLOC%20DE%20NUMEROS%20(PQ).pdf), [AGP — nouveaux préfixes](https://agpgabon.ga/numerotation-telephonique-suspension-des-numeros-a-8-chiffres-a-compter-davril-2024/).
- Sénégal : [UIT — compilation ARTP octobre 2023](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000B80006PDFF.pdf), [APS — outils PNN et portabilité lancés janvier 2026](https://aps.sn/dematerialisation-lartp-met-en-ligne-sept-applications-deux-autres-en-cours-delaboration/).
- Validation : [libphonenumber-js](https://github.com/catamphetamine/libphonenumber-js), métadonnées mobiles max incluses dans la version installée.

## Mise à jour

Mettre à jour la bibliothèque et `src/lib/registration-phone-plans.json`, réexaminer les exceptions nationales, puis appliquer une nouvelle migration remplaçant le validateur SQL avec les mêmes patterns et exécuter les tests de parité. Les comptes historiques ne sont pas modifiés ni supprimés.
