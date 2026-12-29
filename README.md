# Bastodoc
*ce projet utilise docusaurus*

Bienvenue dans le projet **bastodoc**. Vous pouvez retrouver une version en ligne ici : [bastodoc](https://docs.bastienbonora.fr/), ou alors compiler une version chez vous directement avec npm. (*je vous explique plus bas comment faire*).

Ce projet est néé de la simple envie de documenter ce que je fais, cela passe par de simple projet, des notes ou alors des explications dont j'ai besoin.

Il est possible qu'il soit présent une quantité non négligeable d'erreur, je m'en excuse. Si jamais vous en trouvez qui sont trop grosses pour ne pas être enlevées, n'hésitez pas à me contacter ici : fracorbas@gmail.com. Je serais ravi de me corriger et d'apprendre de nouveau.

## Compiler le projet

Vous devez au préalable avoir :
* npm
* git

Je vous laisse aller voir les documentations officielles quant à l'installation de ces outils : 
* [install npm - npmjs.com docs](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm)
* [install git - git-scm.com](https://git-scm.com/install/linux)

Une fois que ces outils sont installés, placez vous dans le répertoire où cloner ce repo, puis clonez-le :
```bash
git clone https://github.com/Fracorbas02/Fracorbas-Docs.git
```

Placez vous ensuite dans ce dosser puis lancez le serveur via la commande :
```bash
npm start
```

Votre navigateur internet devrait automatiquement vous ouvrir une fenêtre. Si ce n'est pas le cas, rendez-vous sur cette URL : `http://localhost:3000/`

## Source unique et synchronisation

Les dossiers `docs/` et `blog/` de ce dépôt sont la source unique de la documentation reprise par le portfolio et Gopher. Pour régénérer ces deux miroirs, placez `Fracorbas-Docs`, `portfolio` et `gopher` dans le même dossier parent, puis lancez :

```bash
npm ci
npm run sync:documentation
```

La commande compile le site publié, régénère `portfolio/src/JSON/docs.json` et `articles.json` avec les parseurs du portfolio, puis régénère `gopher/docs/`, `gopher/blog/` et le menu racine. Les contenus marqués `draft: true` sont exclus. Elle ne committe et ne pousse rien : relisez les diffs des trois dépôts avant publication.

Les fichiers générés dans les deux autres dépôts ne doivent pas être édités à la main. Après une modification de leur structure ou de leur format, adaptez d'abord les parseurs ou le générateur concerné, puis relancez cette commande.
