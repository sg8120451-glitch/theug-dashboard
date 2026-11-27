(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.THE_UG_CONFIG || {};
  const pages = {
    overview:["Overview","Your THE UG server control center."],
    general:["General","Core server and bot preferences."],
    moderation:["Moderation","Configure moderation feature preferences."],
    automod:["AutoMod","Review automatic moderation preferences."],
    antinuke:["AntiNuke","Review protection preferences and trusted access."],
    welcome:["Welcome","Configure new-member welcome preferences."],
    autorole:["AutoRole","Configure roles assigned to new members."],
    logging:["Logging","Choose the events your bot should record."],
    tickets:["Tickets","Review ticket system preferences."],
    giveaways:["Giveaways","Review giveaway feature preferences."]
  };
  let supabase = null, user = null, session = null, guilds = [];
  const toast = (message) => { const el=$("toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); };
  const configured = () => cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR_PROJECT") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  if (configured() && window.supabase) supabase = window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
  $("loginBtn").addEventListener("click", async () => {
    if (!supabase) { $("loginStatus").textContent="Add your Supabase URL and anon key in config.js first."; return; }
    $("loginBtn").disabled=true; $("loginStatus").textContent="Opening Discord sign-in…";
    const {error}=await supabase.auth.signInWithOAuth({provider:"discord",options:{redirectTo:location.origin+location.pathname,scopes:"identify email guilds"}});
    if(error){$("loginStatus").textContent=error.message;$("loginBtn").disabled=false;}
  });
  async function start(){
    if(!supabase)return;
    const {data:{session:currentSession}}=await supabase.auth.getSession();
    session=currentSession;
    if(session?.user){user=session.user;showApp();}
    supabase.auth.onAuthStateChange((_event,nextSession)=>{session=nextSession;if(session?.user){user=session.user;showApp();}else{user=null;session=null;$("appView").classList.add("hidden");$("loginView").classList.remove("hidden");}});
  }
  async function showApp(){
    $("loginView").classList.add("hidden");$("appView").classList.remove("hidden");
    $("userLabel").textContent=user.user_metadata?.full_name || user.user_metadata?.name || user.email || "Discord user";
    await loadGuilds();
    render("overview");
  }
  async function loadGuilds(){
    const select=$("guildSelect"); select.innerHTML='<option value="">Select a server</option>';
    const token=session?.provider_token;
    if(!token){select.innerHTML='<option value="">Discord server access unavailable</option>';return;}
    try{
      const response=await fetch("https://discord.com/api/users/@me/guilds",{headers:{Authorization:"Bearer "+token}});
      if(!response.ok)throw new Error("Discord could not return your servers.");
      const all=await response.json();
      guilds=all.filter(g=>{const p=BigInt(g.permissions||"0");return (p&8n)===8n||(p&32n)===32n;});
      guilds.forEach(g=>{const o=document.createElement("option");o.value=g.id;o.textContent=g.name;select.appendChild(o);});
      if(!guilds.length)toast("No servers with Manage Server or Administrator permission were found.");
    }catch(e){toast(e.message);}
  }
  function render(page){
    const [title,description]=pages[page]||pages.overview;
    $("pageTitle").textContent=title;
    document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
    const selected=$("guildSelect").value;
    const server=guilds.find(g=>g.id===selected);
    let html='<div class="welcome"><h1>'+title+'</h1><p>'+description+'</p></div>';
    if(!server && page!=="overview"){html+='<div class="empty">Select a server you manage to view its settings.</div>';$("pageContent").innerHTML=html;return;}
    if(page==="overview"){
      html+='<div class="stats"><div class="stat"><span>Connected account</span><strong>Discord</strong></div><div class="stat"><span>Available servers</span><strong>'+guilds.length+'</strong></div><div class="stat"><span>Selected server</span><strong>'+(server?escapeHtml(server.name):"None")+'</strong></div></div><div class="panel"><h3>Welcome to THE UG</h3><p>Select a server from the sidebar, then choose a category to review its dashboard controls. Settings are preview-only until the secure bot API is connected.</p></div>';
    }else{
      const items={
        general:["Prefix commands","Slash commands","24/7 music"],
        moderation:["Moderation logs","Staff actions","Auto timeout"],
        automod:["Anti-spam","Word filter","Link filter"],
        antinuke:["Channel protection","Role protection","Ban protection","Trusted users"],
        welcome:["Welcome messages","Welcome image","Goodbye messages"],
        autorole:["Member auto role","Bot auto role"],
        logging:["Message events","Member events","Moderation events","Server events"],
        tickets:["Ticket panel","Support roles","Ticket transcripts"],
        giveaways:["Giveaway commands","Winner announcements"]
      }[page]||[];
      html+='<div class="notice">Preview mode: these switches do not change your live Discord bot yet. The bot API and permission checks must be connected before controls can save settings.</div><div class="settings-grid">';
      items.forEach((name,i)=>{html+='<div class="setting"><div><h3>'+name+'</h3><p>Dashboard control preview</p></div><input class="switch" type="checkbox" aria-label="'+name+'" data-preview="'+i+'"></div>';});
      html+='</div>';
    }
    $("pageContent").innerHTML=html;
    $("pageContent").querySelectorAll("[data-preview]").forEach(input=>input.addEventListener("change",()=>{input.checked=!input.checked;toast("Live bot connection is not configured yet.");}));
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  $("nav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)render(b.dataset.page);});
  $("guildSelect").addEventListener("change",()=>render("overview"));
  $("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
  $("logoutBtn").addEventListener("click",async()=>{if(supabase)await supabase.auth.signOut();});
  start();
})();