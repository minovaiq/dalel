let supportConversations = [];
let selectedSupportUserId = null;
let selectedSupportUser = null;
let supportRealtimeChannel = null;
let supportReloadTimer = null;
let supportLastUnreadCount = 0;
let supportLoadedOnce = false;
let supportAutoReplyRunning = false;

const SUPPORT_AUTO_REPLY = 'تم استلام طلبك بنجاح ✅\n\nسيتم مراجعة رسالتك من قبل فريق الدعم الفني في أقرب وقت ممكن.\n\nفي حال احتجنا إلى معلومات إضافية سنقوم بالتواصل معك عبر هذه المحادثة.\n\nشكراً لتواصلك معنا 🌹';

let supportSoundEnabled = false;
let supportAudioContext = null;

function enableSupportSound(){
  supportSoundEnabled = true;
  try{
    supportAudioContext = supportAudioContext || new (window.AudioContext || window.webkitAudioContext)();
    if(supportAudioContext.state === 'suspended') supportAudioContext.resume();
    localStorage.setItem('support_sound_enabled','1');
  }catch(_e){}
}

function playSupportNewMessageSound(){
  if(!supportSoundEnabled && localStorage.getItem('support_sound_enabled') !== '1') return;

  try{
    const Ctx = window.AudioContext || window.webkitAudioContext;
    supportAudioContext = supportAudioContext || new Ctx();
    const ctx = supportAudioContext;
    if(ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.09);

    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  }catch(_e){}
}

document.addEventListener('click', () => {
  if(!supportSoundEnabled && localStorage.getItem('support_sound_enabled') === '1'){
    enableSupportSound();
  }
}, { once:false });


function supportEscape(value){
  return String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));
}

function supportTimeAgo(dateValue){
  if(!dateValue) return '';
  const diff = Math.max(0, Date.now() - new Date(dateValue).getTime());
  const m = Math.floor(diff / 60000);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if(d > 0) return `منذ ${d} يوم`;
  if(h > 0) return `منذ ${h} ساعة`;
  if(m > 0) return `منذ ${m} دقيقة`;
  return 'الآن';
}

function setSupportText(id, value){
  const el = document.getElementById(id);
  if(el) el.textContent = value;
}

function supportInitials(name, email){
  const raw = (name || email || 'US').trim();
  return raw.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'US';
}


function supportAttachmentLabel(type){
  switch(type){
    case 'image': return '📷 صورة';
    case 'pdf': return '📄 PDF';
    case 'location': return '📍 موقع';
    default: return '';
  }
}

function supportMessagePreview(m){
  const type = m.attachment_type;
  if(type === 'image') return '📷 صورة مرفقة';
  if(type === 'pdf') return `📄 ${m.attachment_name || 'ملف PDF'}`;
  if(type === 'location') return '📍 موقع مرسل';
  return m.message || '';
}

function supportGoogleMapsUrl(m){
  const lat = m.latitude;
  const lng = m.longitude;
  if(lat === null || lat === undefined || lng === null || lng === undefined) return '';
  return `https://www.google.com/maps?q=${encodeURIComponent(lat + ',' + lng)}`;
}

function renderSupportMessageBody(m){
  const type = m.attachment_type || 'text';
  const message = supportEscape(m.message || '');
  const fileName = supportEscape(m.attachment_name || 'ملف مرفق');
  const url = supportEscape(m.attachment_url || '');

  if(type === 'image'){
    if(!url){
      return `<p>${message || 'صورة مرفقة'}</p>`;
    }
    return `
      <div class="support-attachment image-attachment">
        <button type="button" class="support-image-preview" onclick="openSupportLightbox('${url}')">
          <img src="${url}" alt="${fileName}" loading="lazy" />
        </button>
        <div class="support-attachment-meta">
          <span>📷 ${fileName || 'صورة مرفقة'}</span>
          <a href="${url}" target="_blank" rel="noopener">فتح</a>
        </div>
      </div>
      ${message && message !== 'صورة مرفقة' ? `<p>${message}</p>` : ''}
    `;
  }

  if(type === 'pdf'){
    return `
      <div class="support-attachment file-attachment">
        <div class="file-icon">PDF</div>
        <div class="file-info">
          <b>${fileName || 'ملف PDF'}</b>
          <span>${message || 'ملف PDF مرفق'}</span>
        </div>
        ${url ? `<div class="file-actions"><a href="${url}" target="_blank" rel="noopener">فتح</a><a href="${url}" download>تحميل</a></div>` : ''}
      </div>
    `;
  }

  if(type === 'location'){
    const mapUrl = supportGoogleMapsUrl(m);
    const lat = supportEscape(m.latitude ?? '');
    const lng = supportEscape(m.longitude ?? '');
    return `
      <div class="support-attachment location-attachment">
        <div class="location-icon">📍</div>
        <div class="location-info">
          <b>الموقع الحالي</b>
          <span>${lat && lng ? `${lat}, ${lng}` : 'موقع مرسل من التطبيق'}</span>
        </div>
        ${mapUrl ? `<a class="map-open-btn" href="${mapUrl}" target="_blank" rel="noopener">فتح الخرائط</a>` : ''}
      </div>
    `;
  }

  return `<p>${message}</p>`;
}

function openSupportLightbox(url){
  if(!url) return;
  let box = document.getElementById('supportLightbox');
  if(!box){
    box = document.createElement('div');
    box.id = 'supportLightbox';
    box.className = 'support-lightbox';
    box.innerHTML = '<button type="button" onclick="closeSupportLightbox()">×</button><img alt="صورة الدعم" />';
    document.body.appendChild(box);
    box.addEventListener('click', (e) => {
      if(e.target === box) closeSupportLightbox();
    });
  }
  const img = box.querySelector('img');
  if(img) img.src = url;
  box.classList.add('show');
}

function closeSupportLightbox(){
  const box = document.getElementById('supportLightbox');
  if(box) box.classList.remove('show');
}


function scheduleSupportReload(delay = 200){
  clearTimeout(supportReloadTimer);
  supportReloadTimer = setTimeout(() => loadSupportConversations(true, true), delay);
}

function supportStatusFromConversation(c){
  const explicit = [...(c.messages || [])].reverse().find(m => m.conversation_status)?.conversation_status;
  if(explicit) return explicit;
  const last = c.lastMessage;
  if(!last) return 'open';
  return last.sender_type === 'user' ? 'waiting_admin' : 'answered';
}

function supportStatusLabel(status){
  switch(status){
    case 'waiting_admin': return 'بانتظار الرد';
    case 'answered': return 'تم الرد';
    case 'closed': return 'مغلقة';
    default: return 'مفتوحة';
  }
}

async function getAppSetting(key, fallback = ''){
  const { data } = await supabaseClient
    .from('app_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();
  return data?.value || fallback;
}

async function upsertAppSetting(key, value){
  const { error } = await supabaseClient
    .from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if(error) throw error;
}

async function loadSupportSettings(){
  try{
    const [phone, whatsapp, email] = await Promise.all([
      getAppSetting('support_phone', '+9647700000000'),
      getAppSetting('support_whatsapp', '9647700000000'),
      getAppSetting('support_email', 'support@daleldr.com')
    ]);

    const phoneEl = document.getElementById('supportPhone');
    const whatsEl = document.getElementById('supportWhatsapp');
    const emailEl = document.getElementById('supportEmail');

    if(phoneEl) phoneEl.value = phone;
    if(whatsEl) whatsEl.value = whatsapp;
    if(emailEl) emailEl.value = email;
  }catch(e){
    const msg = document.getElementById('supportSettingsMsg');
    if(msg){
      msg.className = 'support-msg error';
      msg.textContent = 'تعذر تحميل إعدادات الدعم';
    }
  }
}

async function saveSupportSettings(){
  const msg = document.getElementById('supportSettingsMsg');
  if(msg){
    msg.className = 'support-msg';
    msg.textContent = 'جاري الحفظ...';
  }

  try{
    await Promise.all([
      upsertAppSetting('support_phone', document.getElementById('supportPhone').value.trim()),
      upsertAppSetting('support_whatsapp', document.getElementById('supportWhatsapp').value.trim()),
      upsertAppSetting('support_email', document.getElementById('supportEmail').value.trim())
    ]);

    if(msg){
      msg.className = 'support-msg';
      msg.textContent = 'تم الحفظ';
      setTimeout(() => { msg.textContent = ''; }, 1600);
    }
  }catch(e){
    console.error(e);
    if(msg){
      msg.className = 'support-msg error';
      msg.textContent = 'فشل الحفظ. تأكد من SQL والصلاحيات.';
    }
  }
}

async function fetchSupportMessages(){
  const { data, error } = await supabaseClient
    .from('support_messages')
    .select('*')
    .order('created_at', { ascending: true });

  if(error) throw error;
  return data || [];
}

async function fetchSupportUsers(ids){
  if(!ids.length) return {};

  const { data } = await supabaseClient
    .from('users')
    .select('id,full_name,email,phone')
    .in('id', ids);

  const map = {};
  (data || []).forEach(u => { map[u.id] = u; });
  return map;
}

async function ensureAutoReplies(messages){
  if(supportAutoReplyRunning) return false;
  supportAutoReplyRunning = true;

  try{
    const groups = new Map();
    messages.forEach(m => {
      if(!m.user_id) return;
      if(!groups.has(m.user_id)) groups.set(m.user_id, []);
      groups.get(m.user_id).push(m);
    });

    const inserts = [];
    groups.forEach((rows, userId) => {
      const userMessages = rows.filter(m => m.sender_type === 'user');
      const adminMessages = rows.filter(m => m.sender_type === 'admin');
      const hasAutoReply = rows.some(m => String(m.message || '').includes('تم استلام طلبك بنجاح'));

      if(userMessages.length > 0 && adminMessages.length === 0 && !hasAutoReply){
        inserts.push({
          user_id: userId,
          sender_type: 'admin',
          message: SUPPORT_AUTO_REPLY,
          is_read: true,
          conversation_status: 'waiting_admin'
        });
      }
    });

    if(inserts.length){
      const { error } = await supabaseClient.from('support_messages').insert(inserts);
      if(error) console.warn('Auto reply skipped:', error.message);
      return !error;
    }
  }finally{
    supportAutoReplyRunning = false;
  }

  return false;
}

function buildSupportConversations(messages, users){
  const map = new Map();

  messages.forEach(m => {
    if(!m.user_id) return;

    if(!map.has(m.user_id)){
      const user = users[m.user_id] || {
        id: m.user_id,
        full_name: 'مستخدم',
        email: '',
        phone: ''
      };
      map.set(m.user_id, {
        userId: m.user_id,
        user,
        messages: [],
        lastMessage: null,
        unread: 0,
        status: 'open'
      });
    }

    const c = map.get(m.user_id);
    c.messages.push(m);
    c.lastMessage = m;

    if(m.sender_type === 'user' && m.is_read === false){
      c.unread++;
    }
  });

  const list = Array.from(map.values());
  list.forEach(c => { c.status = supportStatusFromConversation(c); });

  return list.sort((a, b) => {
    const sa = a.status === 'waiting_admin' ? 1 : 0;
    const sb = b.status === 'waiting_admin' ? 1 : 0;
    if(sa !== sb) return sb - sa;
    return new Date(b.lastMessage?.created_at || 0) - new Date(a.lastMessage?.created_at || 0);
  });
}

function renderSupportStats(messages){
  const userIds = new Set(messages.map(m => m.user_id).filter(Boolean));
  const unreadCount = messages.filter(m => m.sender_type === 'user' && m.is_read === false).length;

  const tempUsers = {};
  const conversations = buildSupportConversations(messages, tempUsers);
  const waitingCount = conversations.filter(c => c.status === 'waiting_admin').length;
  const answeredCount = conversations.filter(c => c.status === 'answered').length;
  const closedCount = conversations.filter(c => c.status === 'closed').length;

  setSupportText('supportConversationsCount', userIds.size);
  setSupportText('supportWaitingCount', waitingCount);
  setSupportText('supportAnsweredCount', answeredCount);
  setSupportText('supportClosedCount', closedCount);
  setSupportText('supportUserMessagesCount', messages.filter(m => m.sender_type === 'user').length);
  setSupportText('supportAdminMessagesCount', messages.filter(m => m.sender_type === 'admin').length);
  setSupportText('supportUnreadCount', unreadCount);

  const title = unreadCount > 0 ? `الدعم الفني (${unreadCount})` : 'الدعم الفني';

  document.querySelectorAll('a[href$="support.html"], a[href="pages/support.html"]').forEach(a => {
    a.setAttribute('data-title', title);
    a.innerHTML = unreadCount > 0
      ? `الدعم الفني <span class="sidebar-support-badge">${unreadCount}</span>`
      : 'الدعم الفني';
  });

  if(supportLoadedOnce && unreadCount > supportLastUnreadCount){
    playSupportNewMessageSound();
  }

  supportLastUnreadCount = unreadCount;
}

function renderConversations(list = supportConversations){
  const box = document.getElementById('supportConversationsList');
  if(!box) return;

  if(!list.length){
    box.innerHTML = '<div class="support-empty">لا توجد محادثات دعم حالياً</div>';
    return;
  }

  box.innerHTML = list.map(c => {
    const name = c.user.full_name || c.user.email || c.user.phone || 'مستخدم';
    const last = supportMessagePreview(c.lastMessage || {});
    const active = selectedSupportUserId === c.userId ? ' active' : '';
    const unread = c.unread ? `<span class="unread-badge">${c.unread}</span>` : '';
    const status = supportStatusLabel(c.status);

    return `<div class="support-conversation${active}" onclick="selectSupportConversation('${c.userId}')">
      <div class="support-avatar">${supportEscape(supportInitials(name, c.user.email))}</div>
      <div class="support-conv-main">
        <b>${supportEscape(name)}</b>
        <p>${supportEscape(last)}</p>
      </div>
      <div class="support-conv-meta">
        <small>${supportTimeAgo(c.lastMessage?.created_at)}</small>
        <span class="status-pill ${supportEscape(c.status)}">${status}</span>
        ${unread}
      </div>
    </div>`;
  }).join('');
}

function renderSelectedThread(){
  const head = document.getElementById('supportThreadHead');
  const list = document.getElementById('supportMessagesList');
  const btn = document.getElementById('supportReplyBtn');
  const closeBtn = document.getElementById('supportCloseBtn');
  const reopenBtn = document.getElementById('supportReopenBtn');

  if(!selectedSupportUser){
    if(head){
      head.innerHTML = '<div><h2>اختر محادثة</h2><p>اضغط على أي مستخدم لعرض الرسائل والرد.</p></div>';
    }
    if(list){
      list.innerHTML = '<div class="support-empty big">لا توجد محادثة محددة حالياً.</div>';
    }
    if(btn) btn.disabled = true;
    if(closeBtn) closeBtn.disabled = true;
    if(reopenBtn) reopenBtn.disabled = true;
    return;
  }

  const name = selectedSupportUser.user.full_name || selectedSupportUser.user.email || selectedSupportUser.user.phone || 'مستخدم';
  const status = supportStatusLabel(selectedSupportUser.status);
  const statusClass = selectedSupportUser.status;

  if(head){
    head.innerHTML = `<div>
        <h2>${supportEscape(name)} <span class="status-pill ${supportEscape(statusClass)}">${status}</span></h2>
        <p>${supportEscape(selectedSupportUser.user.email || selectedSupportUser.user.phone || selectedSupportUser.userId)}</p>
      </div>
      <div class="thread-actions">
        <button type="button" onclick="markSupportRead()">مقروء</button>
        <button type="button" onclick="setSupportConversationStatus('answered')">تم الرد</button>
        <button type="button" onclick="setSupportConversationStatus('closed')">إغلاق</button>
      </div>`;
  }

  if(btn) btn.disabled = selectedSupportUser.status === 'closed';

  if(list){
    const isNearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    list.innerHTML = selectedSupportUser.messages.map(m => {
      const isAdmin = m.sender_type === 'admin';
      const typeLabel = supportAttachmentLabel(m.attachment_type);
      return `<div class="support-bubble ${isAdmin ? 'admin' : 'user'} ${m.attachment_type ? 'has-attachment' : ''}">
        <span class="sender">${isAdmin ? 'الإدارة' : 'المستخدم'} ${typeLabel ? `<em>${typeLabel}</em>` : ''}</span>
        ${renderSupportMessageBody(m)}
        <time>${supportTimeAgo(m.created_at)}</time>
      </div>`;
    }).join('') || '<div class="support-empty big">لا توجد رسائل داخل هذه المحادثة.</div>';

    if(isNearBottom || !supportLoadedOnce) list.scrollTop = list.scrollHeight;
  }
}

async function selectSupportConversation(userId){
  selectedSupportUserId = userId;
  selectedSupportUser = supportConversations.find(c => c.userId === userId) || null;
  renderConversations();
  renderSelectedThread();
  await markSupportRead(false);
}

async function markSupportRead(reload = true){
  if(!selectedSupportUserId) return;

  await supabaseClient
    .from('support_messages')
    .update({ is_read: true })
    .eq('user_id', selectedSupportUserId)
    .eq('sender_type', 'user');

  if(reload) await loadSupportConversations(true, true);
}

async function setSupportConversationStatus(status){
  if(!selectedSupportUserId) return;

  try{
    const { error } = await supabaseClient
      .from('support_messages')
      .update({ conversation_status: status })
      .eq('user_id', selectedSupportUserId);

    if(error) throw error;
    await loadSupportConversations(true, true);
  }catch(e){
    console.error(e);
    alert('تعذر تغيير حالة المحادثة. شغل ملف SQL المرفق أولاً.');
  }
}


async function sendSupportReplyPushNotification(userId, message){
  if(!userId || !message) return false;

  const cleanMessage = String(message || '').replace(/\s+/g, ' ').trim();

  const smartBody = cleanMessage.length > 90
    ? `${cleanMessage.slice(0, 90)}... اضغط لقراءة الرد الكامل`
    : cleanMessage;

  try{
    const { data, error } = await supabaseClient.functions.invoke(
      'send-support-reply-notification',
      {
        body: {
          user_id: userId,
          title: '💬 رد جديد من الدعم الفني',
          body: smartBody,
          full_body: cleanMessage
        }
      }
    );

    if(error){
      console.warn('Support push notification failed:', error);
      return false;
    }

    console.log('Support push notification sent:', data);
    return true;
  }catch(e){
    console.warn('Support push notification exception:', e);
    return false;
  }
}

async function sendSupportReply(){
  if(!selectedSupportUserId) return;

  const input = document.getElementById('supportReplyInput');
  const message = (input?.value || '').trim();
  if(!message){
    alert('اكتب الرد أولاً');
    return;
  }

  const btn = document.getElementById('supportReplyBtn');
  if(btn){
    btn.disabled = true;
    btn.textContent = 'إرسال...';
  }

  try{
    const { error } = await supabaseClient
      .from('support_messages')
      .insert({
        user_id: selectedSupportUserId,
        message,
        sender_type: 'admin',
        is_read: true,
        conversation_status: 'answered'
      });

    if(error) throw error;

    await supabaseClient
      .from('support_messages')
      .update({ conversation_status: 'answered' })
      .eq('user_id', selectedSupportUserId);

    await sendSupportReplyPushNotification(selectedSupportUserId, message);

    input.value = '';
    await loadSupportConversations(true, true);
  }catch(e){
    console.error(e);
    alert('فشل إرسال الرد. تأكد من صلاحيات Supabase.');
  }finally{
    if(btn){
      btn.disabled = false;
      btn.textContent = 'إرسال الرد';
    }
  }
}

function filterSupportConversations(term){
  const q = String(term || '').trim().toLowerCase();
  if(!q){
    renderConversations();
    return;
  }

  const filtered = supportConversations.filter(c => {
    const u = c.user || {};
    const hay = [
      u.full_name,
      u.email,
      u.phone,
      c.lastMessage?.message,
      supportStatusLabel(c.status)
    ].join(' ').toLowerCase();
    return hay.includes(q);
  });

  renderConversations(filtered);
}

async function loadSupportConversations(keepSelection = true, silent = false){
  const box = document.getElementById('supportConversationsList');
  if(box && !silent){
    box.innerHTML = '<div class="support-empty">جاري تحميل المحادثات...</div>';
  }

  try{
    let messages = await fetchSupportMessages();
    const autoInserted = await ensureAutoReplies(messages);
    if(autoInserted){
      messages = await fetchSupportMessages();
    }

    renderSupportStats(messages);

    const ids = Array.from(new Set(messages.map(m => m.user_id).filter(Boolean)));
    const users = await fetchSupportUsers(ids);

    supportConversations = buildSupportConversations(messages, users);

    if(selectedSupportUserId){
      selectedSupportUser = supportConversations.find(c => c.userId === selectedSupportUserId) || null;
    }else if(!keepSelection && supportConversations.length){
      selectedSupportUserId = supportConversations[0].userId;
      selectedSupportUser = supportConversations[0];
    }

    renderConversations();
    renderSelectedThread();
    supportLoadedOnce = true;
  }catch(e){
    console.error(e);
    if(box){
      box.innerHTML = '<div class="support-empty">تعذر تحميل المحادثات. تأكد من تشغيل SQL.</div>';
    }
  }
}

function initSupportRealtime(){
  if(supportRealtimeChannel || !window.supabaseClient?.channel) return;

  supportRealtimeChannel = supabaseClient
    .channel('support-messages-admin-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'support_messages' },
      () => scheduleSupportReload(120)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'app_settings' },
      () => loadSupportSettings()
    )
    .subscribe();
}

async function loadSupportPage(){
  await Promise.all([
    loadSupportSettings(),
    loadSupportConversations(true, false)
  ]);
  initSupportRealtime();
}

window.enableSupportSound = enableSupportSound;
window.loadSupportPage = loadSupportPage;
window.filterSupportConversations = filterSupportConversations;
window.saveSupportSettings = saveSupportSettings;
window.selectSupportConversation = selectSupportConversation;
window.sendSupportReply = sendSupportReply;
window.markSupportRead = markSupportRead;
window.setSupportConversationStatus = setSupportConversationStatus;

if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', () => {
    loadSupportPage();
    setInterval(() => loadSupportConversations(true, true), 15000);
  });
}else{
  loadSupportPage();
  setInterval(() => loadSupportConversations(true, true), 15000);
}

window.openSupportLightbox = openSupportLightbox;
window.closeSupportLightbox = closeSupportLightbox;
