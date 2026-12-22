# Ömer Atici, portfolio

Portfolio personnel en **React 19 + Vite**. Le décor est dessiné en **WebGL** avec three.js : un objet en verre, avec de la vraie réfraction, traverse tout le site.

## Le principe : une seule matière de verre

Il n'y a qu'un seul objet de verre. Quand on défile, il change de forme d'une section à l'autre :

1. **Accueil** : l'anneau entoure le portrait, une goutte grossit les lettres du nom.
2. **Profil** : l'anneau s'ouvre comme une porte, on passe dedans. Le verre devient une barre qui traduit la phrase en anglais, turc ou kurde.
3. **Projets** : la barre devient un bloc avec la capture du projet à l'intérieur. Le bloc se retourne pour montrer la deuxième capture.
4. **Parcours** : un zoom sans fin. Le zéro de 2026 est un anneau de verre avec 2025 dans son trou. On plonge dedans, et ainsi de suite jusqu'à 2021. Un clic sur l'anneau fait plonger aussi.
5. **Outils** : le dernier zéro s'ouvre sur 32 pastilles qui tombent, se poussent et se rangent par catégorie.
6. **Ailleurs** : une boule de verre avec la Terre dedans, qui tourne vers le pays choisi.
7. **Contact** : l'anneau rétrécit et devient le O de « ÖMER ».

- **Accessibilité** : avec « réduire les animations », chaque section devient une image fixe. Sans WebGL, le portrait, les captures et les listes s'affichent normalement. Tout est utilisable au clavier.
- **Chargement** : un Ö pâle attend le verre (classe `attente` sur `<html>`), puis l'anneau apparaît à la même place.
- **Qualité automatique** : la finesse de l'image baisse toute seule si l'appareil ralentit. Sous 9 images par seconde, le verre s'arrête et la page normale prend le relais.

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

Les projets, le parcours, les outils, les voyages, les coordonnées et la phrase traduite sont dans `src/data/portfolio.js`. Les phrases d'accueil et de profil sont dans `src/sections/Hero.jsx` et `src/sections/Profile.jsx`.

Les captures des projets sont dans `src/assets/`, avec leur taille en pixels dans `shots` (`w` et `h`). Pour garder une image nette dans le verre, viser environ 1800 x 1125.

Une nouvelle année dans le parcours apparaît toute seule. Il reste à lui choisir ses couleurs, avec une ligne `.band--2027` au début de `styles.css`.

Pour changer le portrait, remplacer `src/assets/omer.webp` (photo détourée, 1200 x 1800, fond transparent).

## Structure

```
src/
  data/portfolio.js   contenu
  sections/           Hero, Profile, Projects, Path, Tools, World, Contact
  components/         Glass (le canvas), Word (grands mots), Nav
  glass/
    story.js          chorégraphie : quelle forme, où et quand
    stage.js          rendu : page derrière le verre, puis verre
    shaders.js        réfraction, reflets, fonds de couleur, portrait
    years.js          le parcours : les années emboîtées et la plongée
    shapes.js         forme de base qui se déforme (goutte, barre, bloc, boule)
    pills.js          physique des pastilles
    words.js          grands mots dessinés dans la scène
    live.js           état partagé entre les sections et la scène
  styles.css          couleurs (variables CSS) et mise en page
```

Chaque section a deux couleurs de fond (`--c0`, `--c1`), une couleur de grand mot (`--ink`) et une couleur de texte (`--text`), au début de `styles.css`. Un élément avec `data-glass="drop"`, `"bar"`, `"slab"`, `"globe"` ou `"dot"` donne sa place et sa taille à l'objet de verre.

## Démo du CRM (`/crm/`)

`public/crm/` contient la démo publique du CRM M-Atici, déjà construite : données inventées, aucun serveur. Ne pas la modifier à la main. Pour la mettre à jour, depuis le dépôt `mon-projet-cda` : `cd frontend && npm run build:demo`, puis remplacer le contenu de `public/crm/` par celui de `frontend/dist/`.

## Démos de Mac-Locker et du monitoring

`public/mac-locker/` et `public/monitoring/` sont des pages simples (HTML, CSS, JS), modifiables directement. Tout y est simulé dans le navigateur, avec des données inventées. Le style commun est dans `public/demos/base.css`.

## Crédits

Texture de la Terre : images NASA (domaine public), via le paquet npm `earth-visualization`. Police : Mona Sans (licence OFL).
