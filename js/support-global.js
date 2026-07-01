(function(){
  let channel = null;
  let timer = null;
  let lastUnread = 0;

  function playSidebarSupportSound(){
    if(localStorage.getItem('support_sound_enabled') !== '1') return;
    try{
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 760;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.20);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.22);
    }catch(_e){}
  }

  function updateSidebar(unread){
    document.querySelectorAll('a[href$="support.html"], a[href="pages/support.html"]').forEach(a => {
      if(a.id === 'topSupportButton') return;
      a.setAttribute('data-title', unread > 0 ? `الدعم الفني (${unread})` : 'الدعم الفني');
      a.innerHTML = unread > 0 ? `الدعم الفني <span class="sidebar-support-badge">${unread}</span>` : 'الدعم الفني';
    });
  }

  function updateTopbar(unread){
    const btn = document.getElementById('topSupportButton');
    const badge = document.getElementById('topSupportBadge');
    if(!btn) return;
    btn.setAttribute('title', unread > 0 ? `رسائل دعم جديدة: ${unread}` : 'الدعم الفني');
    btn.setAttribute('aria-label', unread > 0 ? `رسائل دعم جديدة: ${unread}` : 'الدعم الفني');
    btn.classList.toggle('has-unread', unread > 0);
    if(badge){
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.style.display = unread > 0 ? 'inline-flex' : 'none';
    }
  }

  async function refreshUnread(){
    if(!window.supabaseClient) return;
    try{
      const { count, error } = await supabaseClient
        .from('support_messages')
        .select('id', { count:'exact', head:true })
        .eq('sender_type','user')
        .eq('is_read', false);
      if(!error){
        const unread = count || 0;
        if(lastUnread && unread > lastUnread) playSidebarSupportSound();
        lastUnread = unread;
        updateSidebar(unread);
        updateTopbar(unread);
        window.dispatchEvent(new CustomEvent('supportUnreadChanged', { detail:{ unread } }));
      }
    }catch(_e){}
  }

  function schedule(){ clearTimeout(timer); timer = setTimeout(refreshUnread, 300); }

  function init(){
    refreshUnread();
    setInterval(refreshUnread, 15000);
    if(window.supabaseClient && supabaseClient.channel && !channel){
      channel = supabaseClient
        .channel('support-global-unread')
        .on('postgres_changes', { event:'*', schema:'public', table:'support_messages' }, schedule)
        .subscribe();
    }
  }

  window.refreshSupportUnreadBadge = refreshUnread;
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
