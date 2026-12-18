# Politique de sécurité

## Signaler une vulnérabilité

Merci de **ne pas ouvrir d'issue publique**. Utilisez le signalement privé de GitHub :
onglet **Security → Report a vulnerability** de ce dépôt.

Je m'engage à accuser réception sous 72 h et à publier un correctif dans les meilleurs délais.

## Mesures en place

- Aucun secret dans le dépôt : configuration par variables d'environnement (`.env`, ignoré par Git).
- Analyse automatique : CodeQL, gitleaks (historique complet), `npm audit`, Dependabot.
- Actions GitHub épinglées par SHA, jeton de workflow en lecture seule.
- Détails de la sécurité applicative : voir la section « Sécurité » du README.
