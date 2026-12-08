# Tomato.gg · Vue compacte

Cette extension indépendante pour Brave permet de consulter son profil World of Tanks depuis la barre d’outils. Elle lit les données affichées par Tomato.gg dans un onglet temporaire en arrière-plan, puis le referme. Elle fonctionne avec un compte gratuit, sans clé API.

## Aperçu

**Statistiques du profil** — le sélecteur WN8 / WNX permet de comparer les performances globales et récentes.

![Profil de Jeez_Us17 avec le WN8 sélectionné et les statistiques par période](docs/images/statistiques.png)

**Dernière session et batailles** — le bilan de session est suivi des résultats par bataille, avec la carte, le char et les crédits gagnés ou perdus.

![Récapitulatif de session et cartes de bataille avec les dégâts, les frags, les crédits et le WN8](docs/images/session-batailles.png)

**Mes chars** — les statistiques de carrière, les badges de maîtrise et les marques d’excellence de chaque char.

![Onglet Mes chars filtré par rang VIII et par char moyen, avec les colonnes Maîtrise et MoE](docs/images/mes-chars.png)

## Installer sur Brave

1. [Télécharge le dépôt au format ZIP](https://github.com/imat17/Extension-tomatogg/archive/refs/heads/main.zip), puis décompresse-le dans un dossier que tu conserveras.
2. Dans la barre d’adresse de Brave, saisis `brave://extensions/` et appuie sur **Entrée**.
3. Active **Mode développeur** en haut à droite, puis clique sur **Charger l’extension non empaquetée**.
4. Sélectionne le dossier décompressé qui contient directement `manifest.json`.
5. Ouvre le menu **Extensions** (icône puzzle), puis épingle **Tomato.gg · Vue compacte**. Clique sur la mascotte pour ouvrir ton profil.

## Consulter son profil

L’extension utilise le profil World of Tanks connecté à Tomato.gg dans Brave. Si elle ne détecte aucun joueur, elle affiche **Jeez_Us17 (EU)**. Le clan, les classements et les ressources apparaissent selon les informations visibles sur le site.

- **La flèche à droite du pseudo** ouvre la liste des joueurs enregistrés avec l’étoile sur Tomato.gg dans le même profil Brave. Sélectionne un joueur pour afficher ses statistiques, sa session et ses batailles disponibles. Rouvre le menu pour revenir à ton profil.
- **Stats Overview** compare les résultats globaux et les périodes récentes. Choisis **WN8** ou **WNX** pour appliquer cet indice au tableau, à la session, aux chars et aux batailles. Le choix est mémorisé dans Brave. Pour obtenir les valeurs et couleurs correspondantes, l’extension utilise le sélecteur de Tomato.gg dans l’onglet temporaire. Cela peut aussi modifier l’indice affiché lors de ta prochaine visite sur le site.
- **Mes chars** affiche les statistiques de carrière du profil par lots de 20. Tu peux ouvrir cet onglet dès l’ouverture de l’extension. Lors de la première lecture, les chars apparaissent progressivement et les résultats de recherche se complètent au fil du chargement. Le garage complet est conservé par profil, région et indice. Après cinq minutes, sa prochaine consultation affiche la copie enregistrée pendant son actualisation. **Actualiser** force une nouvelle lecture. Combine une partie du nom, un rang et un type de char pour filtrer tout le garage, y compris les chars au-delà des 20 premiers. Clique à nouveau sur le rang ou le symbole de type sélectionné pour retirer ce filtre. Trie les chars par batailles, victoires, dégâts moyens ou WN8/WNX. Les colonnes **Maîtrise** et **MoE** reprennent les insignes visibles sur Tomato.gg.
- **Dernière session** rassemble les résultats de la session et les performances par char lorsque Tomato.gg les publie.
- **Battles** présente les batailles aléatoires. Clique sur **Charger les batailles suivantes** pour parcourir l’historique disponible ou sur **Actualiser** pour relire le profil.

## Mettre à jour

Remplace les fichiers du dossier installé par ceux de la nouvelle version. Dans `brave://extensions/`, clique sur **Recharger** sur la carte de l’extension, puis rouvre-la.
