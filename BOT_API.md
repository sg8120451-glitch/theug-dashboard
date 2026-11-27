# THE UG Bot API — integration plan

The frontend is intentionally preview-only until a trusted API is available.

## Required request flow
1. Browser sends the Supabase access token to the API using `Authorization: Bearer <access_token>`.
2. API validates the token with Supabase Auth (never trust a user ID supplied by the browser).
3. API fetches the user's Discord guild membership and permissions using a securely obtained Discord OAuth token, or verifies equivalent trusted guild authorization.
4. API confirms the user has Administrator or Manage Server permission for the requested guild.
5. API validates the requested setting against an allowlist, then updates the bot's configuration store.
6. Bot loads the updated configuration and applies it to the requested guild.

## Minimum endpoints
- `GET /api/guilds` — return only guilds the authenticated user can manage.
- `GET /api/guilds/:guildId/settings` — return allowed settings after permission verification.
- `PATCH /api/guilds/:guildId/settings` — validate and save allowed settings after permission verification.

## Security requirements
- Keep the Discord bot token and OAuth client secret in server-side environment variables.
- Verify Supabase JWTs server-side.
- Re-check guild permissions on every read/write; never rely on the browser's filtered server list.
- Validate guild IDs, setting names, value types and allowed ranges.
- Add rate limits and audit logs.
- Do not expose arbitrary command execution or unrestricted database access.
