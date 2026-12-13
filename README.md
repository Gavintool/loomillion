# Loomilion on Render

The static site serves the game from `site/`. No dependencies or build step are needed. Preview locally with `python3 -m http.server 8080 --directory site --bind 127.0.0.1`.

The game host declared in index.html provides anonymous, read-only gameplay data. The Daily and sign-in buttons navigate to the original ChatGPT Site for authenticated sessions, so scores, owner controls and daily resets use one database. This repository has no credentials or player data.
