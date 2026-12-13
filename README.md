# Loomillion on Render

Render publishes `site/` directly. Both the Render interface and the original ChatGPT Site send game requests to the same API. Players can create a username and password, play Daily and see scores on either site. Unlimited and archived games work without an account.

The API allows authenticated browser requests from the production Render origin and its own origin. For local development, serve this UI with the local game API at the same origin and remove the game-host meta tag in the local copy. Never commit player data or credentials.
