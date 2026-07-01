let editingAdminId = null;
const DEFAULT_PERMISSIONS = Object.keys(window.ADMIN_PERMISSIONS_LABELS || {});

function getCheckedPermissions(){
  const out={};
  document.querySelectorAll('#permissionsBox input[type="checkbox"]').forEach(i=>out[i.value]=i.checked);
  return out;
}
function permissionGroups(){
  const labels = window.ADMIN_PERMISSIONS_LABELS || {};
  const order = [
    ['dashboard','الرئيسية'],
    ['admins','إدارة الأدمن'],
    ['doctors','الأطباء'],
    ['specialties','التخصصات'],
    ['pharmacies','الصيدليات'],
    ['schools','المدارس'],
    ['hospitals','المستشفيات'],
    ['laboratories','المختبرات'],
    ['service_categories','إدارة الأقسام'],
    ['offers','العروض والخصومات'],
    ['news','الأخبار'],
    ['government_departments','الدوائر الحكومية'],
    ['restaurants','المطاعم'],
    ['cafes','الكافيهات'],
    ['shops','المتاجر'],
    ['hotels','الفنادق'],
    ['fuel_stations','محطات الوقود'],
    ['jobs','الوظائف'],
    ['companies','الشركات'],
    ['real_estate','العقارات'],
    ['banners','البنرات'],
    ['notifications','الإشعارات'],
    ['delete_requests','طلبات الحذف'],
    ['support','الدعم الفني']
  ];
  return order.map(([prefix,title])=>{
    const keys = Object.keys(labels).filter(k=>k===prefix+'_view' || k.startsWith(prefix+'_'));
    return {prefix,title,keys};
  }).filter(g=>g.keys.length);
}

function togglePermissionGroup(prefix, checked){
  document.querySelectorAll(`#permissionsBox input[data-prefix="${prefix}"]`).forEach(i=>i.checked=checked);
}
function renderPermissionBoxes(selected={}){
  const box=document.getElementById('permissionsBox'); if(!box) return;
  const role=document.getElementById('adminRole').value;
  box.innerHTML='';

  permissionGroups().forEach(group=>{
    const wrap=document.createElement('div');
    wrap.className='permission-group-card';

    const allChecked = group.keys.every(key => role === 'super_admin' || selected[key] === true);
    const header=document.createElement('div');
    header.className='permission-group-head';
    header.innerHTML=`
      <label class="permission-group-title">
        <input type="checkbox" ${allChecked?'checked':''} ${role==='super_admin'?'disabled':''} onchange="togglePermissionGroup('${group.prefix}', this.checked)">
        <b>${group.title}</b>
      </label>
      <small>${group.keys.length} صلاحية</small>
    `;
    wrap.appendChild(header);

    const grid=document.createElement('div');
    grid.className='permission-group-grid';
    group.keys.forEach(key=>{
      const label=document.createElement('label');
      label.className='permission-item';
      const checked = role === 'super_admin' || selected[key] === true;
      label.innerHTML=`<input type="checkbox" data-prefix="${group.prefix}" value="${key}" ${checked?'checked':''} ${role==='super_admin'?'disabled':''}> ${window.ADMIN_PERMISSIONS_LABELS[key] || key}`;
      grid.appendChild(label);
    });
    wrap.appendChild(grid);
    box.appendChild(wrap);
  });
}
function resetAdminForm(){
  editingAdminId=null;
  ['adminName','adminEmail','adminPassword'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('adminRole').value='admin';
  document.getElementById('adminActive').checked=true;
  renderPermissionBoxes();
}
async function loadAdmins(){
  const {data,error}=await supabaseClient.from('admin_users').select('*').order('created_at',{ascending:false});
  if(error){ alert(error.message); return; }
  const body=document.getElementById('adminsTable'); if(!body) return;
  body.innerHTML='';
  (data||[]).forEach(a=>{
    const count = a.role==='super_admin' ? 'كل الصلاحيات' : Object.values(a.permissions||{}).filter(Boolean).length + ' صلاحية';
    body.innerHTML += `<tr>
      <td>${a.full_name || '-'}</td>
      <td style="direction:ltr">${a.email || '-'}</td>
      <td><span class="role-pill">${a.role}</span></td>
      <td><span class="status-pill ${a.is_active?'ok':'no'}">${a.is_active?'مفعل':'موقوف'}</span></td>
      <td>${count}</td>
      <td><button onclick="editAdminAccount('${a.id}')">تعديل</button> <button class="pro-delete-btn" onclick="deleteAdminAccount('${a.id}')">حذف</button></td>
    </tr>`;
  });
}
async function createAdminAccount(){
  const full_name=document.getElementById('adminName').value.trim();
  const email=document.getElementById('adminEmail').value.trim();
  const password=document.getElementById('adminPassword').value;
  const role=document.getElementById('adminRole').value;
  const is_active=document.getElementById('adminActive').checked;
  const permissions=getCheckedPermissions();
  if(!email || (!editingAdminId && !password)){ alert('اكتب البريد وكلمة المرور'); return; }

  if(editingAdminId){
    const {error}=await supabaseClient.from('admin_users').update({full_name,email,role,is_active,permissions}).eq('id',editingAdminId);
    if(error){ alert(error.message); return; }
    alert('تم تحديث الأدمن'); resetAdminForm(); loadAdmins(); return;
  }

  const {data,error}=await supabaseClient.functions.invoke('create-admin',{body:{email,password,full_name,role,is_active,permissions}});
  if(error){ alert('فشل إنشاء الأدمن: ' + error.message); return; }
  if(data && data.error){ alert(data.error); return; }
  alert('تم إنشاء حساب الأدمن'); resetAdminForm(); loadAdmins();
}
async function editAdminAccount(id){
  if(!window.requireAdminPermission('admins_update')) return;
  const {data,error}=await supabaseClient.from('admin_users').select('*').eq('id',id).single();
  if(error){ alert(error.message); return; }
  editingAdminId=id;
  document.getElementById('adminName').value=data.full_name || '';
  document.getElementById('adminEmail').value=data.email || '';
  document.getElementById('adminPassword').value='';
  document.getElementById('adminRole').value=data.role || 'admin';
  document.getElementById('adminActive').checked=data.is_active !== false;
  renderPermissionBoxes(data.permissions || {});
  document.querySelector('.form-panel').scrollIntoView({behavior:'smooth'});
}
async function updateAdminPermissions(){ return createAdminAccount(); }
async function deleteAdminAccount(id){
  if(!confirm('حذف الأدمن من جدول الصلاحيات؟ حساب Auth لا ينحذف إلا من Supabase Auth أو Edge Function إضافية.')) return;
  const {error}=await supabaseClient.from('admin_users').delete().eq('id',id);
  if(error){ alert(error.message); return; }
  loadAdmins();
}
renderPermissionBoxes();
loadAdmins();
