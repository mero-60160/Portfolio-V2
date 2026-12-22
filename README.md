# Ömer Atici, portfolio

Portfolio personnel en **React 19 + Vite**, animé par un moteur **WebGL2** écrit pour ce site (aucune bibliothèque 3D).

## Le principe : « Matière vivante »

Le site n'a qu'un seul nuage de grains (96 000 sur ordinateur, 42 000 sur petit écran). À mesure qu'on défile, ce même nuage vole d'une section à l'autre et devient tour à tour le Ö du nom, le portrait, un objet par projet, les brins du parcours, les couches d'outils, le globe, puis le mot de la page contact.

- **Pointeur** : les grains s'écartent. Un appui long les attire, le relâchement les projette.
- **Titres élastiques** : chaque lettre change de largeur, la ligne remplit toujours l'écran.
- **Deux ambiances** : nuit pétrole et jour nacre. Le changement se propage comme une onde pendant le défilement.
- **Contact** : le visiteur écrit le nom de son entreprise, la matière le dessine et l'objet de l'email se remplit.
- **Accessibilité** : images fixes si « réduire les animations » est activé, photo et captures à la place de la matière sans WebGL, navigation au clavier, défilement natif.

## Lancer le projet

```bash
npm install
npm run dev      # serveur de développement
npm run build    # version de production dans dist/
npm run lint
```

## Mise en ligne

Cloudflare construit et met en ligne la branche `main` à chaque fusion, avec les réglages de `wrangler.jsonc`. Les en-têtes de sécurité sont dans `public/_headers`.

## Modifier le contenu

Les projets, le parcours, les outils, les voyages et les coordonnées sont dans `src/data/portfolio.js`. Les phrases d'accueil et de profil sont dans `src/sections/Hero.jsx` et `src/sections/Profile.jsx`.

## Structure

```
src/
  data/portfolio.js   contenu
  sections/           Hero, Profile, Projects, Path, Tools, World, Contact
  components/         Matter (le canvas), Elastic (titres), Dock (navigation)
  matter/
    engine.js         choix de la forme, pointeur, ambiance, qualité automatique
    shapes.js         fabrication des nuages de points
    shaders.js        physique et rendu des grains
  styles.css          couleurs (variables CSS) et mise en page
```

Pour qu'un élément reçoive la matière, il suffit de lui donner `data-matter="nom-de-la-forme"`. Le nuage prend la forme de l'élément le plus proche du centre de l'écran, à sa taille et à sa place. `data-tone="nuit"` ou `"jour"` sur une section choisit l'ambiance.

Le nombre de grains baisse tout seul si l'appareil ralentit. Pour comparer : `?qualite=haute` le bloque au maximum, `?qualite=basse` à 24 000.

## Démo du CRM (`/crm/`)

`public/crm/` contient la démo publique du CRM M-Atici, déjà construite : données inventées, aucun serveur. Ne pas la modifier à la main. Pour la mettre à jour, depuis le dépôt `mon-projet-cda` : `cd frontend && npm run build:demo`, puis remplacer le contenu de `public/crm/` par celui de `frontend/dist/`.

## Démos de Mac-Locker et du monitoring

`public/mac-locker/` et `public/monitoring/` sont des pages simples (HTML, CSS, JS), modifiables directement. Tout y est simulé dans le navigateur, avec des données inventées. Le style commun est dans `public/demos/base.css`.
