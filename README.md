# Loomillion on Render

Render publishes `site/` at https://loomillion.onrender.com/. The browser calls `/api/game` on the same origin. Keep the Render rewrite for that exact path in place so Render forwards game requests and session cookies to the backend.

For local development, serve the UI and game API on the same origin. Keep credentials, player records and the question bank out of this repository.
