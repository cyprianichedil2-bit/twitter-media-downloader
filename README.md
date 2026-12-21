# X Media Downloader

```
              .-"""""""""""-.
          .-'     _______     '-.
       .-'     .'#######'.       '-.
     .'       /###/   \###\         '.
    <        |###|  @  |###|          >
     '.       \###\___/###/         .'
       '-.     '.#######.'       .-'
          '-.     '-----'     .-'
              '-...........-'
```

Extension Chrome (Manifest V3) qui ajoute un bouton de téléchargement sur chaque post X/Twitter contenant des images ou des GIF.

## Fonctionnalités

- Télécharge les images en qualité originale.
- Convertit les GIF de X (qui sont en réalité des MP4) en vrais fichiers `.gif`.
- **Maj + clic** sur le bouton : télécharge le MP4 original au lieu du GIF.
- Demande où enregistrer chaque fichier.
- Nomme les fichiers `utilisateur_idDuPost.ext` (avec `_1`, `_2`… s'il y a plusieurs médias).

## Installation

1. Ouvre `chrome://extensions`.
2. Active le **Mode développeur** (en haut à droite).
3. Clique sur **Charger l'extension non empaquetée** et choisis ce dossier.
4. Va sur [x.com](https://x.com) : le bouton apparaît dans la barre d'actions des posts avec un média.

## Fichiers

| Fichier | Rôle |
|---|---|
| `manifest.json` | Déclaration de l'extension |
| `content.js` | Ajoute le bouton et récupère les médias du post |
| `gif-encoder.js` | Encodeur GIF (conversion MP4 → GIF) |
| `background.js` | Lance les téléchargements |
| `content.css` | Style du bouton et des notifications |
