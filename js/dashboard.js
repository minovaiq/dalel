const DASHBOARD_SECTIONS = [
  { key:'doctors', table:'doctors', label:'الأطباء', icon:'⚕', cls:'blue', color:'#2f7bff', latest:'آخر طبيب مضاف' },
  { key:'specialties', table:'specialties', label:'التخصصات', icon:'✦', cls:'violet', color:'#8b5cf6', latest:'آخر تخصص مضاف' },
  { key:'pharmacies', table:'pharmacies', label:'الصيدليات', icon:'◈', cls:'green', color:'#23d39a', latest:'آخر صيدلية مضافة' },
  { key:'schools', table:'schools', label:'المدارس', icon:'▣', cls:'orange', color:'#ff9f2f', latest:'آخر مدرسة مضافة' },
  { key:'hospitals', table:'hospitals', label:'المستشفيات', icon:'✚', cls:'cyan', color:'#22d3ee', latest:'آخر مستشفى مضاف' },
  { key:'laboratories', table:'laboratories', label:'المختبرات', icon:'⚗', cls:'purple', color:'#a855f7', latest:'آخر مختبر مضاف' },
  { key:'service_categories', table:'service_categories', label:'أقسام الخدمات', icon:'▦', cls:'blue', color:'#0ea5e9', latest:'آخر قسم خدمة' },
  { key:'offers', table:'offers', label:'العروض', icon:'🎁', cls:'green', color:'#10b981', latest:'آخر عرض مضاف' },
  { key:'news', table:'news', label:'الأخبار', icon:'📰', cls:'violet', color:'#6366f1', latest:'آخر خبر مضاف' },
  { key:'government_departments', table:'government_departments', label:'الدوائر الحكومية', icon:'🏛', cls:'blue', color:'#3b82f6', latest:'آخر دائرة مضافة' },
  { key:'restaurants', table:'restaurants', label:'المطاعم', icon:'🍽', cls:'orange', color:'#f97316', latest:'آخر مطعم مضاف' },
  { key:'cafes', table:'cafes', label:'الكافيهات', icon:'☕', cls:'orange', color:'#d97706', latest:'آخر كافيه مضاف' },
  { key:'clinics', table:'clinics', label:'العيادات', icon:'🏥', cls:'cyan', color:'#0ea5e9', latest:'آخر عيادة مضافة' },
  { key:'shops', table:'shops', label:'المتاجر', icon:'🛒', cls:'green', color:'#14b8a6', latest:'آخر متجر مضاف' },
  { key:'hotels', table:'hotels', label:'الفنادق', icon:'🏨', cls:'purple', color:'#8b5cf6', latest:'آخر فندق مضاف' },
  { key:'fuel_stations', table:'fuel_stations', label:'محطات الوقود', icon:'⛽', cls:'cyan', color:'#06b6d4', latest:'آخر محطة مضافة' },
  { key:'jobs', table:'jobs', label:'الوظائف', icon:'💼', cls:'violet', color:'#7c3aed', latest:'آخر وظيفة مضافة' },
  { key:'companies', table:'companies', label:'الشركات', icon:'🏢', cls:'blue', color:'#2563eb', latest:'آخر شركة مضافة' },
  { key:'real_estate', table:'real_estate', label:'العقارات', icon:'🏠', cls:'green', color:'#059669', latest:'آخر عقار مضاف' },
  { key:'banners', table:'banners', label:'البنرات', icon:'▤', cls:'cyan', color:'#0284c7', latest:'آخر بنر مضاف' },
  { key:'notifications', table:'notifications', label:'الإشعارات', icon:'✈', cls:'violet', color:'#9333ea', latest:'آخر إشعار' }
];

const APP_USER_SECTION = { key:'users', table:'users', label:'مستخدمي التطبيق', icon:'👥', cls:'blue', color:'#2f7bff' };
const ACTIVE_USER_SECTION = { key:'active_users', table:'users', label:'المستخدمون النشطون', icon:'🟢', cls:'green', color:'#10b981' };
const INACTIVE_USER_SECTION = { key:'inactive_users', table:'users', label:'غير النشطين', icon:'🔴', cls:'orange', color:'#f97316' };

async function getCount(table){
  try{
    const res = await supabaseClient.from(table).select('id', { count:'exact', head:true });
    return res.error ? 0 : (res.count || 0);
  }catch(_e){ return 0; }
}

async function getFilteredCount(table, column, value){
  try{
    const res = await supabaseClient.from(table).select('id', { count:'exact', head:true }).eq(column, value);
    return res.error ? 0 : (res.count || 0);
  }catch(_e){ return 0; }
}

async function getUserActivityCounts(){
  const totalUsers = await getCount('users');

  // الأفضل: يعتمد على last_seen إذا موجود بقاعدة البيانات
  // النشط = دخل أو فتح التطبيق خلال آخر 30 يوم
  try{
    const activeRes = await supabaseClient
      .from('users')
      .select('id', { count:'exact', head:true })
      .gte('last_seen', new Date(Date.now() - 30*24*60*60*1000).toISOString());

    if(!activeRes.error){
      const activeUsers = activeRes.count || 0;
      return {
        totalUsers,
        activeUsers,
        inactiveUsers: Math.max(0, totalUsers - activeUsers)
      };
    }
  }catch(_e){}

  // احتياطي إذا ما عندك last_seen بعد: يعتمد على is_active
  const [activeUsers, inactiveUsers] = await Promise.all([
    getFilteredCount('users','is_active',true),
    getFilteredCount('users','is_active',false)
  ]);

  return { totalUsers, activeUsers, inactiveUsers };
}

function setText(id, value){ const el=document.getElementById(id); if(el) el.innerText=value; }

function timeAgo(dateValue){
  if(!dateValue) return '';
  const diff = Math.max(0, Date.now() - new Date(dateValue).getTime());
  const m = Math.floor(diff/60000), h=Math.floor(m/60), d=Math.floor(h/24);
  if(d>0) return `منذ ${d} يوم`;
  if(h>0) return `منذ ${h} ساعة`;
  if(m>0) return `منذ ${m} دقيقة`;
  return 'الآن';
}

function escapeHtml(v){return String(v ?? '').replace(/[&<>'"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));}

function pickName(row, fallback='بدون اسم'){
  return row?.full_name || row?.name || row?.title || row?.subject || row?.job_title || row?.owner_name || row?.body || fallback;
}

function pickActor(row, mode){
  if(!row) return 'غير محدد';
  const createdKeys = ['created_by_name','created_by_admin','created_by_email','created_by','added_by_name','added_by','admin_name','admin_email'];
  const updatedKeys = ['updated_by_name','updated_by_admin','updated_by_email','updated_by','modified_by_name','modified_by','admin_name','admin_email'];
  const keys = mode === 'update' ? updatedKeys : createdKeys;
  for(const k of keys){
    const v = row[k];
    if(v !== undefined && v !== null && String(v).trim()) return String(v).trim();
  }
  return 'غير محدد';
}

function rowDate(row, mode){
  if(mode === 'update') return row?.updated_at || row?.modified_at || row?.created_at || null;
  return row?.created_at || row?.updated_at || null;
}

async function getLatestCreated(section){
  try{
    const { data, error } = await supabaseClient
      .from(section.table)
      .select('*')
      .order('created_at',{ascending:false})
      .limit(1);
    const row = data && data[0];
    if(error || !row) return null;
    return {
      icon: section.icon,
      cls: section.cls,
      type: 'create',
      title: `إضافة ${section.label}`,
      name: pickName(row),
      actor: pickActor(row, 'create'),
      actorLabel: 'أضاف',
      created_at: rowDate(row, 'create')
    };
  }catch(_e){ return null; }
}

async function getLatestUpdated(section){
  try{
    const { data, error } = await supabaseClient
      .from(section.table)
      .select('*')
      .order('updated_at',{ascending:false})
      .limit(1);
    const row = data && data[0];
    if(error || !row || !row.updated_at) return null;
    return {
      icon: '✏️',
      cls: section.cls,
      type: 'update',
      title: `تعديل ${section.label}`,
      name: pickName(row),
      actor: pickActor(row, 'update'),
      actorLabel: 'عدّل',
      created_at: rowDate(row, 'update')
    };
  }catch(_e){ return null; }
}

function renderStatsStrip(sections){
  const strip = document.querySelector('.stats-strip');
  if(!strip) return;
  strip.innerHTML = sections.map(s => `
    <div class="dash-stat ${escapeHtml(s.cls)}" style="--accent:${escapeHtml(s.color)}">
      <div class="stat-icon">${escapeHtml(s.icon)}</div>
      <div><p>${escapeHtml(s.label)}</p><h3>${s.count || 0}</h3><b></b></div>
    </div>
  `).join('');
}

function renderDashboard(sections, latestRows=[]){
  renderStatsStrip(sections);

  const activity = document.getElementById('activityList');
  if(activity){
    activity.innerHTML = latestRows.length
      ? latestRows.map(r=>`
        <div class="activity-row smart-activity-row">
          <i class="${escapeHtml(r.cls)}">${escapeHtml(r.icon)}</i>
          <div>
            <b>${escapeHtml(r.title)}: ${escapeHtml(r.name)}</b>
            <p><strong>${escapeHtml(r.actorLabel)}:</strong> ${escapeHtml(r.actor)}</p>
          </div>
          <small>${timeAgo(r.created_at)}</small>
        </div>`).join('')
      : '<div class="empty-state">لا توجد إضافات أو تعديلات حديثة</div>';
  }
}

async function loadStats(){
  const { totalUsers, activeUsers, inactiveUsers } = await getUserActivityCounts();

  const entityCounts = await Promise.all(DASHBOARD_SECTIONS.map(async s => ({...s, count: await getCount(s.table)})));
  const userCounts = [
    {...APP_USER_SECTION, count: totalUsers},
    {...ACTIVE_USER_SECTION, count: activeUsers},
    {...INACTIVE_USER_SECTION, count: inactiveUsers}
  ];
  const counts = [...userCounts, ...entityCounts];

  const created = await Promise.all(DASHBOARD_SECTIONS.map(getLatestCreated));
  const updated = await Promise.all(DASHBOARD_SECTIONS.map(getLatestUpdated));
  const latestRows = [...created, ...updated]
    .filter(Boolean)
    .sort((a,b)=>new Date(b.created_at || 0)-new Date(a.created_at || 0))
    .slice(0,12);

  const byKey = Object.fromEntries(counts.map(s => [s.key, s.count || 0]));
  setText('usersCount', byKey.users || 0);
  setText('activeUsersCount', byKey.active_users || 0);
  setText('inactiveUsersCount', byKey.inactive_users || 0);
  setText('doctorsCount', byKey.doctors || 0);
  setText('specialtiesCount', byKey.specialties || 0);
  setText('pharmaciesCount', byKey.pharmacies || 0);
  setText('schoolsCount', byKey.schools || 0);
  setText('hospitalsCount', byKey.hospitals || 0);
  setText('laboratoriesCount', byKey.laboratories || 0);

  renderDashboard(counts, latestRows);
}

loadStats();
window.addEventListener('supportUnreadChanged', () => loadStats());
