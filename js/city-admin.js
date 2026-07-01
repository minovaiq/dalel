const cfg = window.DALIL_PAGE_CONFIG || {};
let editingId = null;
let __rows = [];
let __filteredRows = [];
let __currentPage = 1;
const __pageSize = Number(cfg.pageSize || 10);
function permissionModule(){ return cfg.permissionModule || cfg.table || ''; }
function cityPerm(action){
  const mod = permissionModule();
  return mod ? `${mod}_${action}` : '';
}
function requireCityPerm(action){
  const key = cityPerm(action);
  if(!key || typeof window.requireAdminPermission !== 'function') return true;
  return window.requireAdminPermission(key);
}


function q(id){ return document.getElementById(id); }
function safe(v){ return String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c])); }
function getFileExt(file){ return (file.name.split('.').pop() || 'jpg').toLowerCase(); }
function hasValidLocation(lat,lng){ return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat)!==0 && Number(lng)!==0; }
function mapsUrl(lat,lng){ return hasValidLocation(lat,lng) ? `https://maps.google.com/?q=${Number(lat)},${Number(lng)}` : null; }
function mainName(row){ return row.name || row.title || row.company || 'بدون اسم'; }
function secondText(row){ return row.category || row.specialty || row.city || row.subtitle || row.phone || row.area || ''; }
function boolLabel(v){ return v === false ? '<span class="city-badge danger">متوقف</span>' : '<span class="city-badge ok">نشط</span>'; }
function money(v){ return v == null ? '' : String(v); }

function toast(msg, type='success'){
  let box = document.getElementById('adminToastBox');
  if(!box){
    box = document.createElement('div');
    box.id = 'adminToastBox';
    box.className = 'admin-toast-box';
    document.body.appendChild(box);
  }
  const item = document.createElement('div');
  item.className = `admin-toast ${type}`;
  item.textContent = msg;
  box.appendChild(item);
  setTimeout(()=>item.classList.add('show'),20);
  setTimeout(()=>{ item.classList.remove('show'); setTimeout(()=>item.remove(),250); },2800);
}

function setLoading(on, text='جاري الحفظ...'){
  const btn=q('saveBtn');
  if(btn){
    btn.disabled=!!on;
    btn.dataset.oldText = btn.dataset.oldText || btn.innerText;
    btn.innerText = on ? text : (editingId ? 'حفظ التعديل' : 'إضافة');
  }
}

function openCityEntityModal(title){
  const modal=q('cityEntityModal');
  const titleEl=q('cityEntityModalTitle');
  if(titleEl) titleEl.innerText=title || `إضافة ${cfg.title || ''}`;
  if(modal){
    modal.classList.add('show');
    document.body.style.overflow='hidden';
  }
  setTimeout(()=>{
    const first = modal ? modal.querySelector('input:not([type="hidden"]):not([readonly]), textarea, select') : null;
    if(first) first.focus();
    if(typeof updateMapStatusText==='function' && cfg.hasLocation) updateMapStatusText();
  },80);
}
function closeCityEntityModal(){
  const modal=q('cityEntityModal');
  if(modal) modal.classList.remove('show');
  if(!document.querySelector('.map-picker-modal.show')) document.body.style.overflow='';
}
function handleCityEntityModalBackdrop(event){ if(event && event.target && event.target.id==='cityEntityModal') closeCityEntityModal(); }
window.openCityEntityModal=openCityEntityModal;
window.closeCityEntityModal=closeCityEntityModal;
window.handleCityEntityModalBackdrop=handleCityEntityModalBackdrop;

document.addEventListener('keydown', e => { if(e.key === 'Escape') closeCityEntityModal(); });

async function uploadImage(file){
  if(!file || !cfg.bucket) return null;
  const path = `${Date.now()}-${Math.random().toString(16).slice(2)}.${getFileExt(file)}`;
  const { error } = await supabaseClient.storage.from(cfg.bucket).upload(path, file, { upsert:false, cacheControl:'3600' });
  if(error) throw error;
  const { data } = supabaseClient.storage.from(cfg.bucket).getPublicUrl(path);
  return data.publicUrl;
}



/* =====================================================
   City weekly schedule helpers
   نفس ترتيب أوقات عمل الأطباء، ويولّد:
   working_days + working_hours + start_time + end_time.
   ===================================================== */
function getCityWeeklySchedule(){
  const rows = Array.from(document.querySelectorAll("#cityWeeklySchedule .schedule-row"));
  return rows.map(row => {
    const day = row.dataset.day || "";
    const enabled = row.querySelector(".schedule-enabled")?.checked || false;
    const from = row.querySelector(".schedule-from")?.value || "";
    const to = row.querySelector(".schedule-to")?.value || "";
    return { day, enabled, from, to };
  });
}

function cityScheduleToText(schedule){
  const active = (schedule || []).filter(x => x.enabled);
  if(!active.length) return "";
  return active.map(x => `${x.day} ${x.from || "--:--"} - ${x.to || "--:--"}`).join("، ");
}

function cityScheduleToDaysText(schedule){
  const active = (schedule || []).filter(x => x.enabled).map(x => x.day).filter(Boolean);
  return active.join("، ");
}

function firstActiveScheduleTime(schedule, key){
  const item = (schedule || []).find(x => x && x.enabled && x[key]);
  return item ? item[key] : null;
}

function cityScheduleStartTime(schedule){
  return firstActiveScheduleTime(schedule, "from");
}

function cityScheduleEndTime(schedule){
  return firstActiveScheduleTime(schedule, "to");
}

function normalizeArabicDay(value){
  return String(value || "")
    .trim()
    .replace(/[،,]/g, "")
    .replace("أ", "ا")
    .replace("إ", "ا")
    .replace("آ", "ا")
    .replace("ة", "ه");
}

const CITY_WEEK_DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];

function parseCityScheduleText(value){
  const raw = String(value || "").trim();
  if(!raw) return [];

  const result = [];
  const parts = raw.split(/،|,/).map(x => x.trim()).filter(Boolean);

  parts.forEach(part => {
    const timeMatch = part.match(/(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/);
    if(!timeMatch) return;

    const dayPart = part.replace(timeMatch[0], "").trim();
    const normalizedDayPart = normalizeArabicDay(dayPart);
    const day = CITY_WEEK_DAYS.find(d => normalizeArabicDay(d) === normalizedDayPart)
      || CITY_WEEK_DAYS.find(d => normalizedDayPart.includes(normalizeArabicDay(d)));

    if(day){
      result.push({
        day,
        enabled: true,
        from: timeMatch[1],
        to: timeMatch[2]
      });
    }
  });

  return result;
}

function parseCitySchedule(value){
  if(!value) return [];
  if(Array.isArray(value)) return value;
  if(typeof value === "object") return Array.isArray(value.days) ? value.days : [];
  if(typeof value === "string"){
    try{
      const parsed = JSON.parse(value);
      if(Array.isArray(parsed)) return parsed;
      if(parsed && Array.isArray(parsed.days)) return parsed.days;
    }catch(_e){}
    return parseCityScheduleText(value);
  }
  return [];
}

function updateCityScheduleHiddenFields(){
  if(!cfg.hasSchedule) return;

  const schedule = getCityWeeklySchedule();
  const workingHours = q('working_hours');
  const workingDays = q('working_days');
  const startTime = q('start_time');
  const endTime = q('end_time');

  if(workingHours) workingHours.value = cityScheduleToText(schedule);
  if(workingDays) workingDays.value = cityScheduleToDaysText(schedule);
  if(startTime) startTime.value = cityScheduleStartTime(schedule) || "";
  if(endTime) endTime.value = cityScheduleEndTime(schedule) || "";
}

function setCityWeeklySchedule(schedule){
  if(!cfg.hasSchedule) return;
  const rows = Array.from(document.querySelectorAll("#cityWeeklySchedule .schedule-row"));
  const list = Array.isArray(schedule) ? schedule : [];

  rows.forEach(row => {
    const day = row.dataset.day || "";
    const match = list.find(x => normalizeArabicDay(x.day) === normalizeArabicDay(day));
    const enabledEl = row.querySelector(".schedule-enabled");
    const fromEl = row.querySelector(".schedule-from");
    const toEl = row.querySelector(".schedule-to");

    const enabled = !!match?.enabled;
    if(enabledEl) enabledEl.checked = enabled;
    if(fromEl) fromEl.value = match?.from || "09:00";
    if(toEl) toEl.value = match?.to || "14:00";
    row.classList.toggle("active", enabled);
  });

  updateCityScheduleHiddenFields();
}

function bindCityWeeklySchedule(){
  if(!cfg.hasSchedule) return;
  const box = q("cityWeeklySchedule");
  if(!box || box.dataset.bound === "1") return;

  box.dataset.bound = "1";
  box.addEventListener("change", () => {
    setCityWeeklySchedule(getCityWeeklySchedule());
  });
  box.addEventListener("input", updateCityScheduleHiddenFields);
  setCityWeeklySchedule([]);
}

function formData(){
  const out = {};
  (cfg.fields || []).forEach(f => {
    const el = q(f.name);
    if(!el) return;
    if(f.type === 'file' || f.type === 'schedule') return;
    if(f.type === 'checkbox') out[f.name] = !!el.checked;
    else if(f.type === 'number') out[f.name] = el.value === '' ? null : Number(el.value);
    else out[f.name] = String(el.value || '').trim() || null;
  });
  if(cfg.hasSchedule){
    const schedule = getCityWeeklySchedule();
    out.working_days = cityScheduleToDaysText(schedule) || out.working_days || null;
    out.working_hours = cityScheduleToText(schedule) || out.working_hours || null;
    out.start_time = cityScheduleStartTime(schedule) || out.start_time || null;
    out.end_time = cityScheduleEndTime(schedule) || out.end_time || null;
    out.working_schedule = schedule;
    out.weekly_schedule = schedule;
  }
  if(cfg.hasLocation){
    const lat = out.latitude;
    const lng = out.longitude;
    if(cfg.hasMapUrl) out.map_url = mapsUrl(lat,lng);
  }
  return out;
}

function setPreview(url){
  document.querySelectorAll('.image-preview-box').forEach(box=>{
    if(url){
      box.innerHTML = `<img src="${safe(url)}" alt="preview"><span>معاينة الصورة</span>`;
      box.classList.add('has-image');
    }else{
      box.innerHTML = '<span>اسحب الصورة هنا أو اختر ملف</span>';
      box.classList.remove('has-image');
    }
  });
}

function enhanceFileInputs(){
  (cfg.fields || []).filter(f=>f.type==='file').forEach(f=>{
    const input=q(f.name);
    if(!input || input.dataset.enhanced==='1') return;
    input.dataset.enhanced='1';
    input.classList.add('admin-file-input');
    const drop=document.createElement('div');
    drop.className='image-preview-box';
    drop.innerHTML='<span>اسحب الصورة هنا أو اختر ملف</span>';
    input.insertAdjacentElement('afterend', drop);
    drop.addEventListener('click',()=>input.click());
    input.addEventListener('change',()=>{
      const file=input.files && input.files[0];
      if(file) setPreview(URL.createObjectURL(file));
    });
    ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault(); drop.classList.add('drag');}));
    ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault(); drop.classList.remove('drag');}));
    drop.addEventListener('drop',e=>{
      const file=e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if(!file) return;
      const dt=new DataTransfer();
      dt.items.add(file);
      input.files=dt.files;
      setPreview(URL.createObjectURL(file));
    });
  });
}

function clearForm(){
  editingId = null;
  (cfg.fields || []).forEach(f => {
    const el=q(f.name);
    if(!el) return;
    if(f.type==='checkbox') el.checked=false;
    else el.value='';
  });
  const active=q('is_active'); if(active) active.checked=true;
  const btn=q('saveBtn'); if(btn){ btn.innerText='إضافة'; btn.disabled=false; }
  setPreview(null);
  if(cfg.hasSchedule){ setCityWeeklySchedule([]); }
  if(typeof clearPickedLocation === 'function' && cfg.hasLocation){ clearPickedLocation(); }
  if(typeof updateMapStatusText === 'function' && cfg.hasLocation){ updateMapStatusText(); }
}



function entityDisplayTitle(row){
  return row.name || row.title || row.company || row.job_title || row.property_type || cfg.title || 'عنصر جديد';
}

function notificationTypeForTable(){
  const map = {
    offers: 'offers',
    news: 'news',
    government_departments: 'government_departments',
    restaurants: 'restaurants',
    cafes: 'cafes',
    clinics: 'clinics',
    shops: 'shops',
    hotels: 'hotels',
    fuel_stations: 'fuel_stations',
    companies: 'companies',
    jobs: 'jobs',
    real_estate: 'real_estate'
  };
  return cfg.notificationType || map[cfg.table] || cfg.table || null;
}

function notificationEntityName(){
  const map = {
    offers: 'عرض',
    news: 'خبر',
    government_departments: 'دائرة حكومية',
    restaurants: 'مطعم',
    cafes: 'كافيه',
    clinics: 'عيادة',
    shops: 'متجر',
    hotels: 'فندق',
    fuel_stations: 'محطة وقود',
    companies: 'شركة',
    jobs: 'وظيفة',
    real_estate: 'عقار'
  };
  return map[cfg.table] || cfg.notificationName || cfg.title || 'عنصر';
}

function normalizeValueForCompare(value){
  if(value === undefined || value === null) return '';
  if(typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value).trim();
}

function getOldRowBeforeSave(){
  if(!editingId) return null;
  return (__rows || []).find(r => String(r.id) === String(editingId)) || null;
}

const FIELD_AR_LABELS = {
  name: 'الاسم',
  title: 'العنوان',
  subtitle: 'العنوان الفرعي',
  description: 'الوصف',
  discount: 'الخصم',
  owner_type: 'نوع الجهة',
  owner_id: 'الجهة المرتبطة',
  start_date: 'تاريخ البداية',
  end_date: 'تاريخ الانتهاء',
  category: 'التصنيف',
  specialty: 'التخصص',
  doctor_name: 'اسم الطبيب',
  source: 'المصدر',
  phone: 'رقم الهاتف',
  whatsapp: 'واتساب',
  email: 'البريد الإلكتروني',
  governorate: 'المحافظة',
  city: 'المدينة',
  area: 'المنطقة',
  address: 'العنوان',
  latitude: 'الموقع',
  longitude: 'الموقع',
  map_url: 'رابط الخريطة',
  working_days: 'أيام الدوام',
  working_hours: 'أوقات الدوام',
  start_time: 'وقت الفتح',
  end_time: 'وقت الإغلاق',
  working_schedule: 'جدول الدوام',
  weekly_schedule: 'جدول الدوام',
  cuisine: 'نوع المأكولات',
  delivery: 'خدمة التوصيل',
  wifi: 'الواي فاي',
  family_section: 'القسم العائلي',
  stars: 'تصنيف الفندق',
  diesel: 'توفر الديزل',
  gasoline: 'توفر البنزين',
  company: 'الشركة',
  salary: 'الراتب',
  price: 'السعر',
  property_type: 'نوع العقار',
  is_featured: 'التمييز',
  is_active: 'حالة التفعيل',
  image_url: 'الصورة',
  logo_url: 'الصورة',
  cover_image: 'صورة الغلاف'
};

function fieldLabel(name){
  return FIELD_AR_LABELS[name] || name;
}

function booleanChangeText(field, value){
  const on = value === true || value === 'true' || value === 1 || value === '1';

  if(field === 'gasoline') return on ? 'توفر البنزين' : 'عدم توفر البنزين';
  if(field === 'diesel') return on ? 'توفر الديزل' : 'عدم توفر الديزل';
  if(field === 'delivery') return on ? 'توفر خدمة التوصيل' : 'إيقاف خدمة التوصيل';
  if(field === 'wifi') return on ? 'توفر الواي فاي' : 'إيقاف الواي فاي';
  if(field === 'family_section') return on ? 'توفر القسم العائلي' : 'إيقاف القسم العائلي';
  if(field === 'is_active') return on ? 'تفعيل الظهور' : 'إيقاف الظهور';
  if(field === 'is_featured') return on ? 'تفعيل التمييز' : 'إلغاء التمييز';

  return `تحديث ${fieldLabel(field)}`;
}

function changedFields(oldRow, newRow){
  if(!oldRow || !newRow) return [];
  const fields = [];

  (cfg.fields || []).forEach(f => {
    if(!f || f.type === 'file' || f.type === 'schedule') return;
    const name = f.name;
    if(!name || name === 'latitude' || name === 'longitude') return;
    const oldValue = normalizeValueForCompare(oldRow[name]);
    const newValue = normalizeValueForCompare(newRow[name]);
    if(oldValue !== newValue){
      if(f.type === 'checkbox') fields.push(booleanChangeText(name, newRow[name]));
      else fields.push(`تحديث ${fieldLabel(name)}`);
    }
  });

  const oldLat = normalizeValueForCompare(oldRow.latitude);
  const oldLng = normalizeValueForCompare(oldRow.longitude);
  const newLat = normalizeValueForCompare(newRow.latitude);
  const newLng = normalizeValueForCompare(newRow.longitude);
  if((oldLat !== newLat || oldLng !== newLng) && (newLat || newLng)) fields.push('تحديث الموقع');

  const imageFields = ['image_url', 'logo_url', 'cover_image'];
  imageFields.forEach(name => {
    if(normalizeValueForCompare(oldRow[name]) !== normalizeValueForCompare(newRow[name]) && normalizeValueForCompare(newRow[name])){
      fields.push('تحديث الصورة');
    }
  });

  return [...new Set(fields)].slice(0, 3);
}

function buildCityEntityNotification(isEdit, row, oldRow){
  const entityName = notificationEntityName();
  const itemTitle = entityDisplayTitle(row || {});
  const changes = isEdit ? changedFields(oldRow, row || {}) : [];

  if(!isEdit){
    if(cfg.table === 'news') return { title: 'خبر جديد', body: `تم نشر خبر جديد: ${itemTitle}` };
    if(cfg.table === 'offers') return { title: 'عرض جديد', body: `تمت إضافة عرض جديد: ${itemTitle}` };
    if(cfg.table === 'jobs') return { title: 'وظيفة جديدة', body: `تم نشر وظيفة جديدة: ${itemTitle}` };
    if(cfg.table === 'real_estate') return { title: 'عقار جديد', body: `تمت إضافة عقار جديد: ${itemTitle}` };
    return { title: `إضافة ${entityName}`, body: `تمت إضافة ${entityName}: ${itemTitle}` };
  }

  if(changes.length > 0){
    return {
      title: `تحديث ${entityName}`,
      body: `تم ${changes.join(' و')} في ${entityName}: ${itemTitle}`
    };
  }

  return {
    title: `تحديث ${entityName}`,
    body: `تم تحديث بيانات ${entityName}: ${itemTitle}`
  };
}

async function sendCityEntityNotification(isEdit, row, oldRow = null){
  try{
    if(cfg.disableNotifications === true) return;
    if(typeof sendNotificationToAllUsers !== 'function'){
      console.warn('sendNotificationToAllUsers is not loaded');
      return;
    }

    const notification = buildCityEntityNotification(isEdit, row, oldRow);

    await sendNotificationToAllUsers(
      notification.title,
      notification.body,
      notificationTypeForTable(),
      row && row.id ? row.id : null
    );
  }catch(e){
    console.error('City entity notification error:', e);
  }
}

async function saveItem(){
  try{
    if(!requireCityPerm(editingId ? 'update' : 'create')) return;
    setLoading(true);
    const data = formData();
    const fileField = (cfg.fields || []).find(f => f.type === 'file');
    const fileInput = fileField ? q(fileField.name) : null;
    const file = fileInput && fileInput.files && fileInput.files[0];
    if(file){ data[fileField.column || 'image_url'] = await uploadImage(file); }

    let savedRow = null;
    const isEdit = !!editingId;
    const oldRow = isEdit ? getOldRowBeforeSave() : null;

    async function runSave(payload){
      if(isEdit){
        return await supabaseClient
          .from(cfg.table)
          .update(payload)
          .eq('id', editingId)
          .select('*')
          .single();
      }
      return await supabaseClient
        .from(cfg.table)
        .insert(payload)
        .select('*')
        .single();
    }

    let result = await runSave(data);

    // إذا كان جدول Supabase لا يحتوي على عمود موجود بالفورم، نحذفه ونعيد المحاولة بدل فشل الإضافة
    // مهم لأعمدة الدوام الجديدة إذا لم يتم تشغيل SQL بعد.
    for(let i = 0; i < 6 && result.error && /Could not find the '([^']+)' column/i.test(result.error.message || ''); i++){
      const missingColumn = (result.error.message || '').match(/Could not find the '([^']+)' column/i)?.[1];
      if(missingColumn && Object.prototype.hasOwnProperty.call(data, missingColumn)){
        delete data[missingColumn];
        result = await runSave(data);
      }else{
        break;
      }
    }

    if(result.error) throw result.error;

    savedRow = result.data || (isEdit ? { ...data, id: editingId } : data);
    toast(isEdit ? 'تم التعديل بنجاح' : 'تمت الإضافة بنجاح');

    await sendCityEntityNotification(isEdit, savedRow, oldRow);

    clearForm();
    closeCityEntityModal();
    await loadItems();
  }catch(e){
    console.error(e);
    toast(e.message || 'حدث خطأ أثناء الحفظ', 'error');
  }finally{
    setLoading(false);
  }
}
window.saveItem=saveItem;

function fillForm(row){
  if(!requireCityPerm('update')) return;
  editingId = row.id;
  (cfg.fields || []).forEach(f => {
    if(f.type === 'file' || f.type === 'schedule') return;
    const el = q(f.name); if(!el) return;
    if(f.type === 'checkbox') el.checked = !!row[f.name];
    else el.value = row[f.name] ?? '';
  });
  if(cfg.hasSchedule){
    setCityWeeklySchedule(
      parseCitySchedule(row.working_schedule || row.weekly_schedule || row.working_hours)
    );
  }
  const img = row.image_url || row.logo_url || row.cover_image || '';
  setPreview(img);
  const btn=q('saveBtn'); if(btn) btn.innerText='حفظ التعديل';
  if(typeof updateMapStatusText === 'function' && cfg.hasLocation){ updateMapStatusText(); }
  openCityEntityModal(`تعديل ${cfg.title || ''}`);
}
window.fillForm=fillForm;

async function deleteItem(id){
  if(!requireCityPerm('delete')) return;
  if(!confirm('هل تريد حذف هذا العنصر؟')) return;
  const { error } = await supabaseClient.from(cfg.table).delete().eq('id', id);
  if(error){ toast(error.message, 'error'); return; }
  toast('تم الحذف');
  loadItems();
}
window.deleteItem=deleteItem;

async function toggleActive(id, value){
  if(!requireCityPerm('update')) return;
  const { error } = await supabaseClient.from(cfg.table).update({ is_active: value }).eq('id', id);
  if(error){ toast(error.message, 'error'); return; }
  toast(value ? 'تم التفعيل' : 'تم الإيقاف');
  loadItems();
}
window.toggleActive=toggleActive;

async function toggleShowOnHome(id, value){
  if(!requireCityPerm('update')) return;
  const { error } = await supabaseClient.from(cfg.table).update({ show_on_home: value }).eq('id', id);
  if(error){ toast(error.message, 'error'); return; }
  toast(value ? 'تم إظهار القسم في الرئيسية' : 'تم إخفاء القسم من الرئيسية');
  loadItems();
}
window.toggleShowOnHome=toggleShowOnHome;



function cityNormalizeTimeDisplay(value){
  const raw = String(value || '').trim().slice(0,5);
  const m = raw.match(/^(\d{1,2}):(\d{2})$/);
  if(!m) return raw;
  let h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? 'م' : 'ص';
  h = h % 12;
  if(h === 0) h = 12;
  return `${h}:${min} ${suffix}`;
}

function cityCompactWorkingText(row){
  const hours = String(row.working_hours || '').trim();
  let schedule = row.working_schedule || row.weekly_schedule || null;
  if(typeof schedule === 'string'){
    try{ schedule = JSON.parse(schedule); }catch(_){ schedule = null; }
  }
  if(Array.isArray(schedule)){
    const active = schedule.filter(x => x && x.enabled !== false && (x.from || x.to));
    if(active.length){
      const ranges = active.map(x => `${String(x.from || '').slice(0,5)}-${String(x.to || '').slice(0,5)}`);
      const unique = [...new Set(ranges)];
      if(unique.length === 1){
        const [f,t] = unique[0].split('-');
        const range = `${cityNormalizeTimeDisplay(f)} - ${cityNormalizeTimeDisplay(t)}`;
        if(active.length >= 6) return `كل يوم: ${range}`;
        const names = active.map(x => x.day).filter(Boolean);
        if(names.length >= 2) return `${names[0]} - ${names[names.length - 1]}: ${range}`;
        if(names.length === 1) return `${names[0]}: ${range}`;
        return range;
      }
      return `${active.length} أيام دوام مختلفة`;
    }
  }
  if(hours){
    if(hours.includes('24') || hours.includes('٢٤') || hours.includes('طوال اليوم')) return 'طوال اليوم';
    const matches = [...hours.matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)];
    if(matches.length){
      const ranges = matches.map(m => `${m[1]}-${m[2]}`);
      const unique = [...new Set(ranges)];
      if(unique.length === 1){
        const [f,t] = unique[0].split('-');
        return `كل يوم: ${cityNormalizeTimeDisplay(f)} - ${cityNormalizeTimeDisplay(t)}`;
      }
      return `${matches.length} أيام دوام مختلفة`;
    }
    return hours.length > 34 ? `${hours.slice(0,34)}...` : hours;
  }
  const start = String(row.start_time || '').trim().slice(0,5);
  const end = String(row.end_time || '').trim().slice(0,5);
  const days = String(row.working_days || '').trim();
  if(start && end) return `${days || 'كل يوم'}: ${cityNormalizeTimeDisplay(start)} - ${cityNormalizeTimeDisplay(end)}`;
  return days;
}

function cityWorkingBadge(row){
  const text = cityCompactWorkingText(row);
  return text ? `<span class="work-badge" title="${safe(row.working_hours || text)}">🕒 ${safe(text)}</span>` : '';
}

function infoCell(row){
  const scheduleText = cfg.hasSchedule ? cityWorkingBadge(row) : '';
  if(cfg.hasLocation){
    const loc = hasValidLocation(row.latitude,row.longitude)
      ? `<a class="map-link" target="_blank" href="https://maps.google.com/?q=${row.latitude},${row.longitude}">📍 فتح الموقع</a>`
      : '<span class="muted-cell">غير محدد</span>';
    const extra = row.phone || row.city || row.area || '';
    return `${loc}${extra ? `<br><small>${safe(extra)}</small>` : ''}${scheduleText ? `<br>${scheduleText}` : ''}`;
  }
  const fallback = row.phone || row.discount || row.salary || row.property_type || row.category || row.source || '';
  return `${safe(fallback)}${scheduleText ? `<br>${scheduleText}` : ''}`;
}

function rowImage(row){
  const url = row.image_url || row.logo_url || row.cover_image;
  return url ? `<img class="preview-img" src="${safe(url)}" loading="lazy">` : '<span class="city-badge muted">بدون صورة</span>';
}


function statusCell(row){
  const active = row.is_active === false
    ? '<span class="city-badge danger">متوقف</span>'
    : '<span class="city-badge ok">نشط</span>';

  if(!Object.prototype.hasOwnProperty.call(row, 'show_on_home')){
    return active;
  }

  const home = row.show_on_home === true
    ? '<span class="city-badge primary">بالرئيسية</span>'
    : '<span class="city-badge muted">مخفي من الرئيسية</span>';

  return `
    <div class="city-status-inline">
      ${home}
      ${active}
    </div>
  `;
}

function renderRows(rows){
  const body = q('itemsTable'); if(!body) return;
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / __pageSize));
  if(__currentPage > pages) __currentPage = pages;
  const start = (__currentPage - 1) * __pageSize;
  const pageRows = rows.slice(start, start + __pageSize);
  body.innerHTML = pageRows.map(row => `
    <tr>
      <td>${rowImage(row)}</td>
      <td><b>${safe(mainName(row))}</b><br><small>${safe(secondText(row))}</small></td>
      <td>${infoCell(row)}</td>
      <td>${statusCell(row)}</td>
      <td class="table-actions">
        <button class="edit" onclick='fillForm(${JSON.stringify(row).replace(/'/g,"&#039;")})'>تعديل</button>
        ${('is_active' in row) ? `<button onclick="toggleActive('${row.id}', ${row.is_active === false ? 'true' : 'false'})">${row.is_active === false ? 'تفعيل' : 'إيقاف'}</button>` : ''}
        ${('show_on_home' in row) ? `<button onclick="toggleShowOnHome('${row.id}', ${row.show_on_home === true ? 'false' : 'true'})">${row.show_on_home === true ? 'إخفاء من الرئيسية' : 'عرض في الرئيسية'}</button>` : ''}
        <button class="danger" onclick="deleteItem('${row.id}')">حذف</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="5" class="empty-state">لا توجد بيانات</td></tr>';
  renderPagination(total, pages);
}

function renderPagination(total, pages){
  let box = document.getElementById('cityPagination');
  const table = document.querySelector('.table-wrap');
  if(!table) return;
  if(!box){
    box = document.createElement('div');
    box.id='cityPagination';
    box.className='city-pagination';
    table.insertAdjacentElement('afterend', box);
  }
  box.innerHTML = `
    <span>المجموع: ${total}</span>
    <button ${__currentPage<=1?'disabled':''} onclick="changePage(${__currentPage-1})">السابق</button>
    <b>${__currentPage} / ${pages}</b>
    <button ${__currentPage>=pages?'disabled':''} onclick="changePage(${__currentPage+1})">التالي</button>`;
}
function changePage(p){ __currentPage = Math.max(1, Number(p)||1); renderRows(__filteredRows); }
window.changePage=changePage;

async function loadItems(){
  try{
    const body=q('itemsTable');
    if(body) body.innerHTML='<tr><td colspan="5" class="empty-state">جاري التحميل...</td></tr>';
    const orderBy = cfg.orderBy || 'created_at';
    const ascending = cfg.orderAscending === true;
    const { data, error } = await supabaseClient.from(cfg.table).select('*').order(orderBy, { ascending });
    if(error) throw error;
    __rows = data || [];
    window.__rows = __rows;
    __filteredRows = __rows;
    __currentPage = 1;
    renderRows(__filteredRows);
  }catch(e){
    toast(e.message || 'فشل تحميل البيانات', 'error');
  }
}
window.loadItems=loadItems;

window.__pageQuickSearch = function(v){
  const x = String(v || '').toLowerCase().trim();
  __filteredRows = !x ? __rows : __rows.filter(r => JSON.stringify(r).toLowerCase().includes(x));
  __currentPage = 1;
  renderRows(__filteredRows);
};

document.addEventListener('DOMContentLoaded', ()=>{
  enhanceFileInputs();
  bindCityWeeklySchedule();
  clearForm();
  loadItems();
});


// إغلاق النافذة عند الضغط على زر الإلغاء في الصفحات الجديدة
document.addEventListener('click', function(event){
  const btn = event.target && event.target.closest ? event.target.closest('.actions-row .secondary, .actions-row .modal-secondary-btn') : null;
  if(!btn) return;
  const text = (btn.textContent || '').trim();
  if(text.includes('إلغاء')){
    event.preventDefault();
    clearForm();
    closeCityEntityModal();
  }
});
