export default {
  async fetch(request, env) {
    const json = (body, status = 200) => new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
    });

    const origin = request.headers.get("Origin");
    const allowedOrigin = new URL(request.url).origin;
    if (origin && origin !== allowedOrigin) return json({ error: "Cross-origin request blocked." }, 403);

    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ success: true, service: "THE UG Dashboard Worker", checks: {
        supabaseUrl: Boolean(env.SUPABASE_URL),
        supabaseKey: Boolean(env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY),
        botApiUrl: Boolean(env.BOT_API_URL),
        dashboardSecret: Boolean(env.DASHBOARD_API_SECRET),
        discordWebhook: Boolean(env.DISCORD_WEBHOOK_URL)
      } });
    }

    try {
      if (request.method !== "POST" && request.method !== "GET" && request.method !== "PATCH") {
        return json({ error: "Method not allowed." }, 405);
      }

      if (!env.SUPABASE_URL || !(env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY)) {
        return json({ error: "Supabase Worker configuration is incomplete." }, 503);
      }

      const auth = request.headers.get("Authorization") || "";
      if (!auth.startsWith("Bearer ")) return json({ error: "Please sign in again." }, 401);
      const sessionToken = auth.slice(7);

      const userResponse = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", {
        headers: { "apikey": (env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY), "Authorization": "Bearer " + sessionToken }
      });
      if (!userResponse.ok) return json({ error: "Your dashboard session is invalid. Sign in again." }, 401);
      const authUser = await userResponse.json();

      const path = url.pathname;

      if (path === "/api/webhook-test" && request.method === "POST") {
        if (!env.DISCORD_WEBHOOK_URL) return json({ error: "Webhook secret is not configured." }, 503);
        const body = await request.json();
        const guildId = String(body.guildId || "");
        const discordToken = String(body.discordAccessToken || "");
        const verified = await verifyDiscord(authUser, discordToken, guildId);
        if (!verified.ok) return json({ error: verified.error }, verified.status);

        const hook = await fetch(env.DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "THE UG Notifications",
            embeds: [{
              title: "Webhook test successful",
              description: "THE UG Dashboard successfully sent a test notification to Discord.",
              color: 0xD4AF37,
              fields: [
                { name: "Status", value: "Accepted by Discord", inline: true },
                { name: "Source", value: "THE UG Dashboard", inline: true }
              ],
              footer: { text: "THE UG • Integration Test" },
              timestamp: new Date().toISOString()
            }],
            allowed_mentions: { parse: [] }
          })
        });
        if (!hook.ok) return json({ error: "Discord rejected the webhook (" + hook.status + ")." }, 502);
        return json({ success: true });
      }

      const match = path.match(/^\/api\/v1\/guilds\/(\d+)(?:\/(config|settings))?$/);
      if (!match) return json({ error: "API endpoint not found." }, 404);
      if (request.method !== "GET" && !(request.method === "PATCH" && match[2] === "settings")) {
        return json({ error: "Method not allowed." }, 405);
      }
      if (!env.BOT_API_URL || !env.DASHBOARD_API_SECRET) {
        return json({ error: "Bot API Worker secrets are not configured." }, 503);
      }

      const guildId = match[1];
      const discordToken = request.headers.get("X-Discord-Access-Token") || "";
      const verified = await verifyDiscord(authUser, discordToken, guildId);
      if (!verified.ok) return json({ error: verified.error }, verified.status);

      let bodyText;
      if (request.method === "PATCH") {
        bodyText = await request.text();
        if (new TextEncoder().encode(bodyText).byteLength > 10000) return json({ error: "Request too large." }, 413);
        let parsed;
        try { parsed = JSON.parse(bodyText); } catch { return json({ error: "Invalid JSON." }, 400); }
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || "discordAccessToken" in parsed) {
          return json({ error: "Invalid settings payload." }, 400);
        }
      }

      const botPath = "/api/v1/guilds/" + guildId + (match[2] ? "/" + match[2] : "");
      const target = new URL(botPath, env.BOT_API_URL);
      if (target.origin !== new URL(env.BOT_API_URL).origin) return json({ error: "Invalid bot API destination." }, 500);

      const botResponse = await fetch(target.toString(), {
        method: request.method,
        headers: {
          "Authorization": "Bearer " + env.DASHBOARD_API_SECRET,
          ...(bodyText ? { "Content-Type": "application/json" } : {})
        },
        ...(bodyText ? { body: bodyText } : {})
      });
      const responseText = await botResponse.text();
      return new Response(responseText, {
        status: botResponse.status,
        headers: { "Content-Type": botResponse.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store" }
      });
    } catch (error) {
      return json({ error: "Request could not be completed." }, 500);
    }

    async function verifyDiscord(authUser, discordToken, guildId) {
      if (!/^\d{15,22}$/.test(String(guildId || "")) || !discordToken) {
        return { ok: false, status: 400, error: "A valid server and Discord access are required." };
      }
      const meResponse = await fetch("https://discord.com/api/users/@me", {
        headers: { "Authorization": "Bearer " + discordToken }
      });
      if (!meResponse.ok) return { ok: false, status: 401, error: "Discord authorization expired. Reconnect Discord." };
      const discordUser = await meResponse.json();
      const identity = (authUser.identities || []).find(item => item.provider === "discord");
      const linkedId = identity?.identity_data?.sub || identity?.identity_data?.id || identity?.provider_id;
      if (!linkedId || linkedId !== discordUser.id) {
        return { ok: false, status: 403, error: "The linked Discord account does not match." };
      }
      const guildResponse = await fetch("https://discord.com/api/users/@me/guilds", {
        headers: { "Authorization": "Bearer " + discordToken }
      });
      if (!guildResponse.ok) return { ok: false, status: 401, error: "Could not verify Discord server permissions." };
      const guilds = await guildResponse.json();
      const guild = guilds.find(item => item.id === guildId);
      if (!guild) return { ok: false, status: 403, error: "That server is not available to your Discord account." };
      const permissions = BigInt(guild.permissions || "0");
      if ((permissions & 8n) !== 8n && (permissions & 32n) !== 32n) {
        return { ok: false, status: 403, error: "You need Administrator or Manage Server permission." };
      }
      return { ok: true };
    }
  }
};
