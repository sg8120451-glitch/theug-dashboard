# THE UG Bot API — integration status

## Current frontend and integration endpoints
- Discord OAuth sign-in through Supabase Auth.
- Server list filtered in the browser for Administrator / Manage Server users; server-side checks are repeated by the webhook test function.
- `POST /api/webhook-test` validates the Supabase session, checks that the supplied Discord OAuth identity matches the linked Discord identity, verifies Administrator or Manage Server permission for the selected guild, then sends a test embed through the server-side `DISCORD_WEBHOOK_URL` secret.
- The webhook URL is never returned to the browser.

## Future live configuration API
The dashboard configuration pages are currently preview-only. To make them control the live bot, implement:
- `GET /api/guilds` — return only guilds the authenticated user can manage.
- `GET /api/guilds/:guildId/settings` — return allowlisted settings after permission verification.
- `PATCH /api/guilds/:guildId/settings` — validate and save allowlisted settings after permission verification.

## Security requirements
1. Validate the Supabase access token server-side.
2. Bind Discord authorization to the same linked Discord identity as the authenticated Supabase user.
3. Re-check Administrator or Manage Server permission on every read/write.
4. Validate guild IDs, setting names, value types and allowed ranges.
5. Keep the Discord bot token, OAuth client secret, Supabase service-role key and webhook URL in server-side secrets only.
6. Add rate limits and audit logs.
7. Never expose arbitrary command execution or unrestricted database access.
