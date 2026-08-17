# Future Improvements

Backlog of known tradeoffs, deferred features, and hardening tasks — not urgent, but worth tracking.

## Features

### Recipe & nutrition data via external API
Currently the app ships with a fixed set of seed recipes (`scripts/seed_recipes.py`) rather than pulling from a live recipe/nutrition API. `SPOONACULAR_API_KEY` is already plumbed through config (`backend/app/core/config.py`) for this. Plan is to integrate a real API (e.g. Spoonacular) once the core app is stable, to get a larger recipe catalog and accurate nutrition facts instead of the hand-seeded data.

## Hardening backlog

These were flagged during a pre-publish audit. None are currently exploitable given how the app is used and deployed today — they're deployment-configuration and defense-in-depth items to revisit as the app moves toward a real deployment.

- **Auth token storage**: the JWT is kept in `localStorage` (`frontend/src/context/AuthContext.jsx`, `frontend/src/api.js`), which is readable by any script that achieves XSS. No XSS sink exists in the app today, and server-side token revocation (`token_version`) limits the blast radius. If third-party scripts/widgets are ever added, migrate to an httpOnly cookie + CSRF token instead.
- **Response security headers**: no `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, or `Strict-Transport-Security` headers are set. Add before running a publicly reachable hosted instance.
- **Rate limiter and reverse proxies**: `backend/app/core/limiter.py` keys on the raw socket address. If deployed behind a reverse proxy/load balancer, all clients will appear to share the proxy's IP unless the limiter's `key_func` is updated to trust a specific `X-Forwarded-For` hop. Document/set this at deploy time.
- **Signup error messages**: `/auth/signup` returns a distinct "email already exists" message, which allows account-existence enumeration (mitigated by rate limiting). Revisit if/when email verification is added — a generic "check your email" response would close this off entirely.
