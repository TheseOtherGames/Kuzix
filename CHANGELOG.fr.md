# Journal des modifications

## 0.8.13 - 2027-01-01
- [feat] Voici Kubi, un cube bleu lumineux en pixels qui vous aide
- [feat] Kubi donne des astuces sur chaque page
- [feat] Kubi relit votre quiz pendant que vous l'écrivez
- [feat] Kubi repère les questions les plus dures dans vos résultats
- [feat] Kubi peut être désactivé dans les réglages

## 0.8.12 - 2027-01-01
- [feat] La connexion Google/GitHub vous ramène à la page quittée
- [fix] Le site de développement suit le port configuré du serveur
- [fix] Les joueurs qui perdent la connexion apparaissent déconnectés
- [fix] Enregistrer deux fois un nouveau quiz ne crée plus de doublon
- [fix] Les réponses aux sondages ne baissent plus votre précision
- [fix] Un formulaire au score masqué le masque aussi dans l'historique
- [fix] Les bilans à voix haute ne comptent que les questions posées
- [fix] Les curseurs acceptent des bornes décimales avec un pas entier
- [fix] Une coupure de connexion ne termine plus la question
- [fix] Les noms Google et GitHub courts fonctionnent partout
- [fix] Les longues réponses à ordonner ne déconnectent plus les joueurs
- [fix] Une classe entière peut répondre à un formulaire en même temps
- [fix] Les exports s'ouvrent avec les accents dans Excel
- [fix] Messages d'erreur manquants en français
- [security] Un message trop gros ne fait plus planter le serveur de jeu
- [security] Les réponses d'une partie en cours ne sont plus lisibles
- [security] Les scores ne bougent qu'une fois la réponse révélée
- [security] Changer de mot de passe déconnecte aussi les écrans d'hôte
- [security] Limites plus strictes sur les codes devinés et le spam
- [security] Un modérateur ne peut plus modérer ses propres quiz
- [security] Les e-mails ne sont visibles que des admins utilisateurs
- [security] Un quiz banni ne peut plus être dupliqué
- [security] Supprimer son compte l'efface aussi des réponses aux formulaires
- [security] Bibliothèque de connexion au jeu mise à jour

## 0.8.11 - 2026-12-19
- [feat] Classement plein écran toutes les 2 questions, réglable par quiz
- [feat] Les joueurs glissent à leur nouvelle place, les scores défilent
- [feat] Des flèches montrent qui monte ou descend au classement
- [fix] Le top 5 ne déborde plus sur la question sur petit écran

## 0.8.10 - 2026-12-06
- [feat] Onglet Formulaires : créez des formulaires avec les questions des quiz
- [feat] Partagez le lien d'un formulaire, chacun le remplit quand il veut
- [feat] Les questions d'un formulaire ont une bonne réponse ou aucune
- [feat] Un formulaire peut demander un nom, un e-mail, ou rien
- [feat] Un formulaire peut afficher ou masquer le score à la fin
- [feat] Les questions d'un formulaire peuvent être obligatoires

## 0.8.9 - 2026-12-06
- [feat] Faites glisser l'aperçu du curseur pour choisir la bonne réponse
- [feat] Les images des questions portent le logo Kuzix.fr en filigrane
- [feat] Envoyez des images plus grandes, jusqu'à 2 Mo
- [feat] Les images ne sont envoyées qu'à l'enregistrement du quiz
- [feat] Questions à épingle : placez une épingle sur l'image
- [feat] Les joueurs peuvent faire glisser leur épingle pour l'ajuster
- [feat] Questions de remise en ordre : replacez les mots mélangés
- [feat] Chaque joueur reçoit son propre mélange
- [feat] Les joueurs font glisser les éléments dans l'ordre
- [feat] Limite de rôle pour les éléments à ordonner (6 par défaut)
- [fix] Les exports de quiz gardent les images des questions
- [perf] Les images sont compressées sur le serveur, plus légères à stocker
- [style] Les questions à épingle indiquent que l'image est obligatoire
- [style] Les éléments à ordonner ont des tuiles colorées

## 0.8.8 - 2026-12-05
- [perf] Le fond animé ne surcharge plus le processeur

## 0.8.7 - 2026-12-04
- [feat] Ajoutez une image ou un GIF animé à chaque question, par glisser-déposer
- [security] Images envoyées vérifiées, limitées en taille et servies en sécurité
- [style] Les images de question remplissent l'écran de l'animateur, lisibles de loin

## 0.8.6 - 2026-12-02
- [feat] Nouvel avatar Cerveau

## 0.8.5 - 2026-12-01
- [feat] Changez votre mot de passe depuis les paramètres du profil
- [feat] Télécommande : commandes de la partie dans un dock en bas
- [feat] Charte graphique : image de partage et conseils d'usage
- [feat] Charte graphique : icônes, avatars et ton
- [feat] Page des rôles : cliquez sur un badge pour voir tous les rôles
- [feat] Les rôles peuvent lever une limite avec -1
- [fix] La barre du haut de la télécommande ne déborde plus
- [fix] La charte graphique montre le code de partie à 6 chiffres
- [style] Nouvelles captures sur la page d'accueil
- [style] Nouvelle image de partage avec le logo blanc

## 0.8.4 - 2026-11-30
- [feat] Code de la partie sur l'écran hôte pendant le jeu, ouvre le panneau pour rejoindre

## 0.8.3 - 2026-11-30
- [feat] Mode à voix haute : option pour masquer les réponses à l'écran
- [feat] Réordonner les réponses dans l'éditeur de quiz
- [feat] L'éditeur de quiz demande avant d'abandonner vos modifications
- [feat] Questions à curseur : deviner un nombre, exact ou intervalle
- [feat] Le prompt IA peut aussi écrire des questions à curseur
- [feat] Enregistrer un quiz vous garde dans l'éditeur
- [feat] Bouton d'ajout de question en bas de la liste de l'éditeur
- [fix] La page ne défile plus derrière une popup ouverte
- [fix] Toucher deux fois les boutons +/- du curseur ne zoome plus sur mobile
- [style] Bouton d'abandon plus clair avec une infobulle dans l'éditeur de quiz
- [refactor] Bases pour ajouter facilement de nouveaux types de questions

## 0.8.2 - 2026-11-30
- [feat] Décor de saison : Noël, Saint-Valentin, poisson d'avril, plage, rentrée, Halloween
- [feat] Réglages pour couper décorations et animations
- [feat] Mode à voix haute : sans téléphone, chacun son tour (#1, @GeoffreyGx)
- [feat] Le journal remercie les contributeurs GitHub
- [fix] Un seul compte par e-mail, majuscules ou non
- [fix] Ouvrir la fenêtre télécommande met la partie en pause
- [style] Liens vers les tickets plus visibles dans le journal
- [refactor] Moteur de jeu prêt pour d'autres modes

## 0.8.1 - 2026-11-28
- [feat] Pilote une partie depuis ton téléphone
- [feat] Choisis quel appareil affiche la partie
- [feat] La page d'accueil présente la télécommande

## 0.8.0 - 2026-11-26
- [feat] La salle d'attente affiche les places et réglages
- [feat] Les cartes de la bibliothèque comptent les ajouts du quiz
- [feat] Cartes de créateur publiques avec stats, recherche et tri
- [feat] Les auteurs de la bibliothèque mènent à leur carte
- [feat] La première publication prévient que votre carte devient publique
- [feat] Bouton retour sur les cartes de créateur
- [feat] Le bouton d'ajout s'explique dans une infobulle
- [feat] Rôles : badges avec limites personnalisées, donnés par les admins
- [feat] Badge de rôle sur les profils publics et la bibliothèque
- [feat] Les rôles peuvent ouvrir certaines sections de l'administration
- [feat] Quatre nouveaux graphiques d'activité sur le tableau de bord admin
- [fix] Un quiz de la bibliothèque ne s'ajoute qu'une fois à vos quiz
- [fix] Les fenêtres ne défilent plus sur le côté
- [fix] Les tableaux admin ne défilent plus sur le côté
- [style] Salle d'attente de l'hôte repensée, étapes pour rejoindre
- [style] Nouvelle capture de la salle d'attente sur la page d'accueil
- [style] Bouton auteur plus visible avec infobulle sur les cartes
- [style] Les quiz de la carte de créateur ne répètent plus l'auteur
- [style] Les infobulles restent lisibles sur les boutons désactivés
- [style] Nouvel aperçu de quiz avec des cartes de questions colorées
- [style] Mêmes boutons d'action dans tous les tableaux admin
- [style] Les graphiques admin gardent une largeur confortable

## 0.7.0 - 2026-11-24
- [feat] Confirmation de l'e-mail optionnelle pour les inscriptions par mot de passe
- [feat] Les parties sont limitées à 30 joueurs avec l'offre gratuite
- [fix] Traductions françaises manquantes pour les erreurs pour rejoindre une partie
- [fix] Les quiz supprimés ne comptent plus dans la limite de quiz
- [fix] Les halos du fond ne sont plus géants sur mobile
- [security] Règles de mot de passe renforcées à l'inscription
- [security] Les noms d'utilisateur font au moins 3 caractères
- [security] La connexion Google/GitHub sécurise les comptes créés avec cet e-mail
- [security] Les codes de partie ne peuvent plus être devinés en masse
- [security] Un seul joueur par connexion pour rejoindre une partie
- [security] Les liens de connexion venant d'un tiers sont refusés
- [style] Nouvel écran « vérifiez votre boîte mail » après l'inscription
- [style] E-mail de confirmation aux couleurs de Kuzix

## 0.6.4 - 2026-11-24
- [feat] Bouton de langue dans l'en-tête sur ordinateur

## 0.6.3 - 2026-11-22
- [feat] Nouvelle page d'accueil : captures, fonctionnement, fonctions, offres, FAQ
- [feat] Clic sur une capture de l'accueil pour l'agrandir
- [feat] Aperçu des futures offres payantes dans les tarifs
- [feat] Les sections de l'accueil ont leur propre lien
- [feat] Conditions et mentions légales visibles des moteurs de recherche
- [feat] Pages principales décrites pour les liens Google
- [fix] Le serveur ne plante plus sur une base de données neuve
- [style] Séparateurs entre les sections de l'accueil

## 0.6.2 - 2026-11-21
- [feat] QR code pour rejoindre la partie dans le salon hôte
- [feat] Les codes de quiz n'utilisent plus que des chiffres
- [fix] L'en-tête mobile ne déborde plus avec l'onglet admin

## 0.6.1 - 2026-11-17
- [feat] Nouveaux avatars : loup, sushi, chauve-souris, tortue, aigle, corbeau, phénix, phoque, poisson-clown, hippocampe, étoile de mer, tacos, ananas, nouilles, kebab, petit pois, chêne et tatou
- [feat] Nouvelle catégorie d’avatars Plantes avec le cactus et 10 nouvelles plantes
- [feat] 45 nouveaux chapeaux, accessoires de visage et objets
- [style] Le choix d’avatar est rangé par sections (une famille de personnages à la fois, chapeaux, accessoires de visage et objets aussi) avec des noms de familles plus courts et plus parlants
- [style] Avatar pieuvre redessiné

## 0.6.0 - 2026-11-15
- [feat] Bibliothèque de quiz publics : parcourir, prévisualiser et copier les quiz partagés par la communauté
- [feat] Publiez vos quiz dans la bibliothèque, avec une confirmation pour publier ou dépublier
- [feat] Les copies indiquent quand elles ne sont plus à jour : voyez le contenu de la nouvelle version, puis récupérez-la
- [feat] Signalez un quiz de la bibliothèque aux modérateurs ; votre signalement reste visible jusqu'à son traitement
- [feat] Section admin Signalements : examiner, ignorer, avertir ou bannir les quiz signalés
- [feat] Les admins peuvent avertir ou bannir un quiz, avec un historique conservé sur le compte du créateur
- [feat] Les admins peuvent voir l'aperçu de n'importe quel quiz en cliquant sur son titre
- [feat] L'export de données inclut vos signalements
- [style] Cartes de la bibliothèque colorées, avec stickers de formes, l'avatar et l'étiquette de nom de l'auteur
- [refactor] Les quiz sont référencés par un identifiant court aléatoire

## 0.5.2 - 2026-11-14
- [feat] Téléchargement de toutes vos données depuis les paramètres du profil
- [feat] Les mentions légales expliquent comment télécharger ou supprimer vos données

## 0.5.1 - 2026-11-13
- [feat] Les nouvelles pages s'ouvrent en haut
- [feat] Suppression du compte depuis les paramètres du profil
- [feat] Pages CGU et mentions légales, liées dans le pied de page
- [style] Pied de page réorganisé en groupes marque, liens et réglages
- [refactor] Code du front réorganisé en dossiers plus clairs
- [refactor] Pages découpées en composants plus petits
- [refactor] Composants similaires fusionnés en composants partagés

## 0.5.0 - 2026-11-13
- [feat] La page de résultats affiche toutes les stats du quiz, des questions et des joueurs
- [feat] Les résultats s'ouvrent sur la dernière session, avec un choix de session
- [feat] L'export des stats ajoute bonnes réponses et temps moyen
- [feat] Export CSV des réponses des joueurs par session
- [feat] Les exports n'indiquent plus si un joueur a un compte
- [feat] Les stats des résultats s'expliquent avec des bulles d'info
- [feat] Page charte graphique : logos, couleurs et style
- [style] Panneau de session et tuiles de stats des résultats redessinés

## 0.4.3 - 2026-11-13
- [feat] Le podium final affiche toujours les trois places
- [feat] Le classement final peut s'afficher en liste complète

## 0.4.2 - 2026-11-13
- [feat] La vue admin affiche des graphiques d'activité sur 30 jours
- [feat] Nouvel avatar chien
- [feat] La déconnexion demande une confirmation
- [style] Les cases du code de partie affichent des caractères aléatoires
- [style] Le bouton retour des résultats suit le style de l'app
- [style] Le bouton de fermeture des fenêtres suit le style de l'app

## 0.4.1 - 2026-11-13
- [feat] Le bouton Jouer explique pourquoi il est désactivé
- [feat] Chaque bouton affiche son nom au survol
- [feat] Chaque onglet du profil a son propre lien
- [feat] Le profil affiche votre e-mail et vos moyens de connexion
- [feat] Les nouveautés sont classées par type, avec liens vers les tickets
- [style] Code de partie saisi dans six cases
- [style] Le titre des fenêtres reste visible au défilement
- [style] Le badge de pseudo admin épouse le pseudo

## 0.4.0 - 2026-11-13
- [feat] La réponse choisie reste cachée jusqu’à la révélation
- [feat] Confirmation affichée une fois la réponse reçue
- [feat] Chaque bouton affiche un titre au survol
- [feat] Bouton pour copier le code de la partie
- [feat] Infobulles sur les boutons de la barre de navigation
- [fix] Les clics répétés ne renvoient plus la même requête
- [fix] Un code de partie inconnu affiche une erreur sur l'accueil
- [fix] Les codes de quiz n'existent que quand le quiz est ouvert
- [fix] Retour à l'accueil après la connexion
- [security] Les requêtes sont limitées pour éviter le spam
- [style] Les boutons de la barre de jeu utilisent l'infobulle de navigation
- [style] Infos des cartes de quiz alignées en bas
- [style] Bouton admin déplacé en fin de barre de navigation

## 0.3.3 - 2026-11-13
- [feat] Aperçus de liens et meilleur référencement
- [style] Fenêtres en plein écran sur mobile
- [style] Nouveau logo et icône d’onglet

## 0.3.2 - 2026-11-12
- [feat] Compteur de caractères sur les champs de pseudo
- [feat] Nouveautés : une fenêtre de changelog, ouverte depuis le bouton de version en pied de page
- [style] Badge « bêta » sur le logo

## 0.3.1 - 2026-11-12
- [feat] Espace admin : utilisateurs, quiz, parties en direct, bannissements et rôles admin
- [feat] L'éditeur de quiz prévient avant de quitter sans enregistrer
- [feat] Les statistiques de partie peuvent être supprimées
- [feat] Suivi d'utilisation
- [security] Limites d'utilisation sur les quiz et les parties
- [style] Icône de lien redessinée
- [style] Nouveau style de personnage par défaut en jeu
