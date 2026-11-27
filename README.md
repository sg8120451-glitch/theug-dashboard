# THE UG Dashboard

Responsive Discord server dashboard frontend for the THE UG bot.

## Included
- Dark responsive dashboard with mobile navigation
- Discord OAuth sign-in through Supabase Auth
- Server list filtered to Administrator / Manage Server permissions
- Overview and management pages: General, Moderation, AutoMod, AntiNuke, Welcome, AutoRole, Logging, Tickets and Giveaways
- Preview-only switches until the secure bot API is connected
- Cloudflare Workers static assets configuration

## Setup

### 1. Supabase
1. Create a Supabase project.
2. In **Authentication → Providers**, enable Discord and add the Discord OAuth client ID and client secret.
3. Copy the Supabase callback URL shown in the Discord provider settings.
4. In the Discord Developer Portal, add that callback URL as an OAuth2 redirect URI.
5. In Supabase **Authentication → URL Configuration**, add your deployed dashboard URL to the allowed redirect URLs.
6. Add the project URL and public anon/publishable key to `config.js`.

### 2. Deploy
Deploy the repository as a static site on Cloudflare Pages using the repository root as the output directory. The included `wrangler.jsonc` can also be used with Wrangler Workers static assets.

### 3. Secrets and security
- Only the public Supabase anon/publishable key belongs in `config.js`.
- Never commit a Discord bot token, OAuth client secret, or Supabase service-role key.
- Do not add permissive browser database policies for guild settings. The future API must validate the user's Discord guild permissions server-side before changing settings.

## Current integration status
The dashboard UI and Discord sign-in flow are in place. The category switches are deliberately preview-only. They do not currently change the live bot or persist settings.

Live management requires a separate authenticated API connected to THE UG bot. That API must verify the signed-in Discord user's permission in the selected guild on every request. Keep all bot credentials on the server, never in browser JavaScript.

## Configuration
Edit `config.js` and replace the two Supabase placeholders. `DISCORD_CLIENT_ID` is informational for the frontend; the Discord OAuth provider credentials are configured in Supabase.
