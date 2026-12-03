# THE UG Dashboard

A mobile-friendly dark/gold dashboard frontend for THE UG, with Discord sign-in, server selection, configuration previews, a privacy page and a server-side Discord webhook test endpoint.

## Dashboard pages
- Overview
- General, Moderation, AutoMod and Security
- Welcome & AutoRole, Voice and Leveling
- Tickets, Giveaways, Logging and Music
- Integrations (GitHub links and Discord webhook test)
- Privacy

The configuration switches are still preview-only. They do not change the live bot until a permission-checked bot API is implemented and connected.

## Supabase and Discord sign-in
1. Create a Supabase project.
2. In Supabase Authentication → Providers, enable Discord and configure the Discord OAuth client ID and client secret.
3. Add the Supabase callback URL to the Discord application's OAuth2 redirect URLs.
4. In Supabase Authentication → URL Configuration, allow the deployed dashboard URL.
5. Set the project URL and public anon key in `config.js`. Never put a service-role key or Discord client secret in this file.
6. Ensure the Discord OAuth provider grants the `identify`, `email` (optional) and `guilds` scopes so the dashboard can list servers and check permissions.

## Discord webhook test setup (Cloudflare Pages)
The dashboard does not store or display the Discord webhook URL in browser code.

In Cloudflare Pages → your project → Settings → Variables and Secrets, configure these for the production environment (and preview too if you want to test preview deployments):
- `SUPABASE_URL` — your Supabase project URL.
- `SUPABASE_ANON_KEY` — the public Supabase anon key.
- `DISCORD_WEBHOOK_URL` — a Discord incoming webhook URL. Store this as a **secret**, not a plain-text frontend variable.

Deploy the branch after review. Then sign in to the dashboard, select a server where your signed-in Discord account has Administrator or Manage Server permission, open Integrations and press **Send Discord test message**.

The Pages Function at `/api/webhook-test` validates the Supabase session, confirms that the Discord OAuth identity matches the signed-in account, checks the selected server permission, and only then posts a test embed to the server-side webhook. It does not return the webhook URL to the browser.

## GitHub commit notifications
For GitHub's built-in Discord commit notifications, create a Discord webhook in the target channel, then add a repository webhook with the Discord URL ending in `/github`, content type `application/json`, SSL verification enabled, and push events selected. Keep that URL private. This is separate from the dashboard's test endpoint.

## Cloudflare deployment notifications
Cloudflare Pages can deploy from GitHub automatically. To post deploy success/failure messages, add a GitHub Actions workflow or a protected deployment-notification endpoint. The dashboard's test button only verifies delivery to Discord; it does not prove that deployment event notifications are configured.

## Security and limitations
- Never commit Discord bot tokens, OAuth client secrets, Supabase service-role keys or webhook URLs.
- The dashboard's server settings are preview-only until the authenticated bot API is built.
- Do not add permissive browser database policies for guild settings.
- Re-check guild permissions server-side for every future settings read/write.
- Use rate limits and audit logs for future management endpoints.
