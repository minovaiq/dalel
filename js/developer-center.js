
let devReport = null;
let devAllTables = [];

function devSet(id, value){ const el=document.getElementById(id); if(el) el.textContent=value; }
function devLog(value){ const el=document.getElementById('devConsole'); if(!el) return; el.textContent = typeof value === 'string' ? value : JSON.stringify(value,null,2); }
function fmt(v){ return (v===null||v===undefined||v==='') ? '—' : v; }
function num(v){ return Number(v||0).toLocaleString('ar-IQ'); }

async function loadDeveloperCenter(){
  devLog('جاري تحميل تقرير قاعدة البيانات...');
  try{
    const { data, error } = await supabaseClient.rpc('get_admin_database_report');
    if(error) throw error;
    devReport = data?.get_admin_database_report || data;
    if(!devReport) throw new Error('لا توجد بيانات من get_admin_database_report');
    renderDeveloperCenter(devReport);
    devLog({ ok:true, message:'تم تحديث التقرير', loaded_at:new Date().toISOString() });
  }catch(e){
    console.error(e);
    devLog({ ok:false, error:e.message || String(e), hint:'تأكد من تشغيل SQL الخاص بالدالة get_admin_database_report' });
  }
}

function renderDeveloperCenter(r){
  const s = r.summary || {}, h = r.health || {}, u = r.updates || {};
  const problems = Number(h.users_without_fcm_token||0)+Number(h.places_without_location||0)+Number(h.places_without_image||0);
  const score = Math.max(0, Math.min(100, 100 - (problems*4)));
  const ring=document.getElementById('devScoreRing');
  if(ring){ ring.style.setProperty('--score', score+'%'); ring.textContent=score+'%'; }
  devSet('devHealthText', score>=90?'النظام بحالة ممتازة':score>=75?'النظام جيد مع بعض الملاحظات':'يحتاج مراجعة');
  devSet('devProblemsBadge', problems+' مشكلة');
  const badge=document.getElementById('devProblemsBadge'); if(badge){ badge.className='dev-badge '+(problems? (problems>8?'red':'orange'):'green'); }

  const kpis = [
    ['💾','حجم قاعدة البيانات',fmt(s.database_size),'إجمالي'],
    ['▦','عدد الجداول',num(s.tables_count),'Public'],
    ['👥','المستخدمون',num(s.users_count),'تطبيق'],
    ['🔔','الإشعارات',num(s.notifications_count),'إجمالي'],
    ['💬','رسائل الدعم',num(s.support_messages_count),'كل الرسائل'],
    ['📭','دعم غير مقروء',num(s.unread_support_messages),'بانتظار', Number(s.unread_support_messages)>0?'orange':'green'],
  ];
  const kpiBox=document.getElementById('devKpis');
  if(kpiBox){ kpiBox.innerHTML=kpis.map(k=>`<div class="dev-kpi ${k[4]||''}"><span>${k[0]} ${k[1]}</span><b>${k[2]}</b><small>${k[3]}</small></div>`).join(''); }

  const healthItems = [
    ['🔴','مستخدمون بدون FCM Token',h.users_without_fcm_token||0,'يؤثر على إشعارات الدعم والإشعارات الفردية'],
    ['📍','أماكن بدون إحداثيات',h.places_without_location||0,'قد لا تظهر بالخريطة أو الأقرب إليك'],
    ['🖼️','عناصر بدون صورة',h.places_without_image||0,'يفضل رفع صورة لكل عنصر'],
  ];
  const health=document.getElementById('devHealthList');
  if(health){ health.innerHTML=healthItems.map(x=>{
    const count=Number(x[2]||0); const cls=count===0?'':'bad'; const label=count===0?'سليم':num(count);
    return `<div class="dev-health-item"><div><span>${x[0]}</span><section><b>${x[1]}</b><span>${x[3]}</span></section></div><em class="dev-health-status ${cls}">${label}</em></div>`;
  }).join(''); }

  const updates=document.getElementById('devUpdates');
  if(updates){ updates.innerHTML = [
    ['🌤️ آخر تحديث للطقس',u.latest_weather_update],
    ['🕌 آخر تحديث للأذان',u.latest_prayer_update],
    ['🔔 آخر إشعار',u.latest_notification],
  ].map(x=>`<div class="dev-update-card"><span>${x[0]}</span><b>${fmt(x[1])}</b></div>`).join(''); }

  devAllTables = Array.isArray(r.tables) ? r.tables : [];
  renderDevTables(devAllTables);
}

function sizeNumber(sizeText){
  const s=String(sizeText||'0').toLowerCase(); const n=parseFloat(s)||0;
  if(s.includes('mb')) return n*1024; if(s.includes('gb')) return n*1024*1024; if(s.includes('bytes')) return n/1024; return n;
}
function renderDevTables(list){
  devSet('devTablesCount', (list||[]).length+' جدول');
  const max = Math.max(...(list||[]).map(t=>sizeNumber(t.size)),1);
  const body=document.getElementById('devTablesBody'); if(!body) return;
  body.innerHTML=(list||[]).map(t=>{
    const pct=Math.max(4, Math.round((sizeNumber(t.size)/max)*100));
    return `<tr><td><b>${t.table_name}</b></td><td>${num(t.rows_estimate)}</td><td>${t.size}</td><td><div class="dev-size-bar"><i style="width:${pct}%"></i></div></td></tr>`;
  }).join('') || '<tr><td colspan="4">لا توجد جداول</td></tr>';
}
function filterDevTables(term){
  const q=String(term||'').trim().toLowerCase();
  if(!q) return renderDevTables(devAllTables);
  renderDevTables(devAllTables.filter(t=>String(t.table_name||'').toLowerCase().includes(q)));
}

async function runDevFunction(name, body={}){
  devLog(`تشغيل ${name} ...`);
  try{
    const { data, error } = await supabaseClient.functions.invoke(name, { body });
    if(error) throw error;
    devLog({ function:name, ok:true, response:data });
    if(['update-daily-prayer-times','generate-daily-weather'].includes(name)) setTimeout(loadDeveloperCenter, 900);
  }catch(e){
    console.error(e); devLog({ function:name, ok:false, error:e.message || String(e) });
  }
}

async function copyDevReport(){
  try{ await navigator.clipboard.writeText(JSON.stringify(devReport,null,2)); devLog('تم نسخ التقرير إلى الحافظة'); }
  catch(e){ devLog('تعذر النسخ: '+(e.message||e)); }
}

window.loadDeveloperCenter=loadDeveloperCenter;
window.filterDevTables=filterDevTables;
window.runDevFunction=runDevFunction;
window.copyDevReport=copyDevReport;
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', loadDeveloperCenter); else loadDeveloperCenter();
