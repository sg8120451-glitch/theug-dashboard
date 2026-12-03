export async function onRequestPost({ request, env }) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
  try {
    const origin = request.headers.get("Origin");
    if (origin && origin !== new URL(request.url).origin) return json({ error: "Cross-origin requests are not allowed." }, 403);
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.DISCORD_WEBHOOK_URL) {
      return json({ error: "Server setup is incomplete. Configure SUPABASE_URL, SUPABASE_ANON_KEY and DISCORD_WEBHOOK_URL in Cloudflare." }, 503);
    }
    const auth = request.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Please sign in again." }, 401);
    const accessToken = auth.slice(7);
    const userResponse = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { "apikey": env.SUPABASE_ANON_KEY, "Authorization": "Bearer " + accessToken }
    });
    if (!userResponse.ok) return json({ error: "Your dashboard session is invalid. Sign in again." }, 401);
    const authUser = await userResponse.json();
    const body = await request.json();
    const guildId = String(body.guildId || "");
    const discordToken = String(body.discordAccessToken || "");
    if (!/^\d{15,22}$/.test(guildId) || !discordToken) return json({ error: "A valid server and Discord access are required." }, 400);
    const meResponse = await fetch("https://discord.com/api/users/@me", { headers: { "Authorization": "Bearer " + discordToken } });
    if (!meResponse.ok) return json({ error: "Discord authorization expired. Reconnect your Discord account." }, 401);
    const discordUser = await meResponse.json();
    const discordIdentity = (authUser.identities || []).find(identity => identity.provider === "discord");
    const linkedDiscordId = discordIdentity?.identity_data?.sub || discordIdentity?.identity_data?.id || discordIdentity?.provider_id;
    if (!linkedDiscordId || linkedDiscordId !== discordUser.id) return json({ error: "The Discord account does not match the account signed in to this dashboard. Sign in again with the linked account." }, 403);
    const guildResponse = await fetch("https://discord.com/api/users/@me/guilds", { headers: { "Authorization": "Bearer " + discordToken } });
    if (!guildResponse.ok) return json({ error: "Could not verify your Discord server permissions." }, 401);
    const guilds = await guildResponse.json();
    const guild = guilds.find(item => item.id === guildId);
    if (!guild) return json({ error: "That server is not available to your Discord account." }, 403);
    const permissions = BigInt(guild.permissions || "0");
    if ((permissions & 8n) !== 8n && (permissions & 32n) !== 32n) return json({ error: "You need Administrator or Manage Server permission in that server." }, 403);
    const webhookResponse = await fetch(env.DISCORD_WEBHOOK_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "THE UG Notifications",
        embeds: [{
          title: "Webhook test successful",
          description: "THE UG Dashboard successfully sent a test notification to Discord.",
          color: 0xD4AF37,
          fields: [{ name: "Status", value: "Accepted by Discord", inline: true }, { name: "Source", value: "THE UG Dashboard", inline: true }],
          footer: { text: "THE UG • Integration Test" }, timestamp: new Date().toISOString()
        }],
        allowed_mentions: { parse: [] }
      })
    });
    if (!webhookResponse.ok) return json({ error: "Discord rejected the webhook (" + webhookResponse.status + "). Check the Cloudflare webhook secret." }, 502);
    return json({ success: true });
  } catch (error) {
    return json({ error: "Webhook test could not be completed: " + String(error?.message || error) }, 500);
  }
}