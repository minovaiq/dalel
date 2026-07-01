(function(){
  try{
    const authStyle = document.createElement('style');
    authStyle.textContent = 'html.auth-checking body{visibility:hidden!important}';
    document.head.appendChild(authStyle);
  }catch(_e){}
  const LOGIN_PATH = location.pathname.includes('/pages/') ? '../login.html' : 'login.html';
  const ADMIN_PAGE = location.pathname.includes('/pages/') ? 'admins.html' : 'pages/admins.html';
  const HOME_PATH = location.pathname.includes('/pages/') ? '../index.html' : 'index.html';

  const PERM_LABELS = {
    dashboard_view:'عرض الرئيسية',

    admins_view:'عرض الأدمن', admins_create:'إنشاء أدمن', admins_update:'تعديل أدمن', admins_delete:'حذف أدمن',

    doctors_view:'عرض الأطباء', doctors_create:'إضافة طبيب', doctors_update:'تعديل طبيب', doctors_delete:'حذف طبيب',
    specialties_view:'عرض التخصصات', specialties_create:'إضافة تخصص', specialties_update:'تعديل تخصص', specialties_delete:'حذف تخصص',
    pharmacies_view:'عرض الصيدليات', pharmacies_create:'إضافة صيدلية', pharmacies_update:'تعديل صيدلية', pharmacies_delete:'حذف صيدلية',
    schools_view:'عرض المدارس', schools_create:'إضافة مدرسة', schools_update:'تعديل مدرسة', schools_delete:'حذف مدرسة',
    hospitals_view:'عرض المستشفيات', hospitals_create:'إضافة مستشفى', hospitals_update:'تعديل مستشفى', hospitals_delete:'حذف مستشفى',
    laboratories_view:'عرض المختبرات', laboratories_create:'إضافة مختبر', laboratories_update:'تعديل مختبر', laboratories_delete:'حذف مختبر',

    service_categories_view:'عرض إدارة الأقسام', service_categories_create:'إضافة قسم', service_categories_update:'تعديل قسم', service_categories_delete:'حذف قسم',
    offers_view:'عرض العروض والخصومات', offers_create:'إضافة عرض', offers_update:'تعديل عرض', offers_delete:'حذف عرض',
    news_view:'عرض الأخبار', news_create:'إضافة خبر', news_update:'تعديل خبر', news_delete:'حذف خبر',
    government_departments_view:'عرض الدوائر الحكومية', government_departments_create:'إضافة دائرة', government_departments_update:'تعديل دائرة', government_departments_delete:'حذف دائرة',
    restaurants_view:'عرض المطاعم', restaurants_create:'إضافة مطعم', restaurants_update:'تعديل مطعم', restaurants_delete:'حذف مطعم',
    cafes_view:'عرض الكافيهات', cafes_create:'إضافة كافيه', cafes_update:'تعديل كافيه', cafes_delete:'حذف كافيه',
    shops_view:'عرض المتاجر', shops_create:'إضافة متجر', shops_update:'تعديل متجر', shops_delete:'حذف متجر',
    hotels_view:'عرض الفنادق', hotels_create:'إضافة فندق', hotels_update:'تعديل فندق', hotels_delete:'حذف فندق',
    fuel_stations_view:'عرض محطات الوقود', fuel_stations_create:'إضافة محطة وقود', fuel_stations_update:'تعديل محطة وقود', fuel_stations_delete:'حذف محطة وقود',
    jobs_view:'عرض الوظائف', jobs_create:'إضافة وظيفة', jobs_update:'تعديل وظيفة', jobs_delete:'حذف وظيفة',
    companies_view:'عرض الشركات', companies_create:'إضافة شركة', companies_update:'تعديل شركة', companies_delete:'حذف شركة',
    real_estate_view:'عرض العقارات', real_estate_create:'إضافة عقار', real_estate_update:'تعديل عقار', real_estate_delete:'حذف عقار',

    banners_view:'عرض البنرات', banners_create:'إضافة بنر', banners_update:'تعديل بنر', banners_delete:'حذف بنر',
    notifications_view:'عرض الإشعارات', notifications_create:'إرسال إشعار',
    delete_requests_view:'عرض طلبات الحذف', delete_requests_update:'معالجة طلبات الحذف',
    support_view:'عرض الدعم الفني', support_update:'الرد وتعديل إعدادات الدعم'
  };
  window.ADMIN_PERMISSIONS_LABELS = PERM_LABELS;

  function currentModule(){
    const p = location.pathname;
    if(p.includes('admins.html')) return 'admins';
    if(p.includes('doctors.html')) return 'doctors';
    if(p.includes('specialties.html')) return 'specialties';
    if(p.includes('pharmacies.html')) return 'pharmacies';
    if(p.includes('schools.html')) return 'schools';
    if(p.includes('hospitals.html')) return 'hospitals';
    if(p.includes('laboratories.html')) return 'laboratories';
    if(p.includes('service-categories.html')) return 'service_categories';
    if(p.includes('offers.html')) return 'offers';
    if(p.includes('news.html')) return 'news';
    if(p.includes('government-departments.html')) return 'government_departments';
    if(p.includes('restaurants.html')) return 'restaurants';
    if(p.includes('cafes.html')) return 'cafes';
    if(p.includes('shops.html')) return 'shops';
    if(p.includes('hotels.html')) return 'hotels';
    if(p.includes('fuel-stations.html')) return 'fuel_stations';
    if(p.includes('jobs.html')) return 'jobs';
    if(p.includes('companies.html')) return 'companies';
    if(p.includes('real-estate.html')) return 'real_estate';
    if(p.includes('banners.html')) return 'banners';
    if(p.includes('notifications.html')) return 'notifications';
    if(p.includes('delete-requests.html')) return 'delete_requests';
    if(p.includes('support.html')) return 'support';
    return 'dashboard';
  }
  function hasPerm(key){
    const a = window.currentAdmin;
    if(!a) return false;
    if(a.role === 'super_admin') return true;
    const p = a.permissions || {};
    return p[key] === true;
  }
  window.hasAdminPermission = hasPerm;
  window.requireAdminPermission = function(key){
    if(hasPerm(key)) return true;
    alert('ليس لديك صلاحية: ' + (PERM_LABELS[key] || key));
    return false;
  };

  function setHidden(hidden){ document.documentElement.classList.toggle('auth-checking', hidden); }

  function buildSidebarProfile(admin, fallbackEmail){
    const side = document.querySelector('.sidebar');
    if(!side || side.querySelector('.admin-side-profile')) return;
    const name = admin.full_name || 'Admin';
    const email = admin.email || fallbackEmail || '';
    const initials = (name || email || 'AD').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase() || 'AD';
    const box = document.createElement('div');
    box.className = 'admin-side-profile';
    box.innerHTML = '<div class="avatar">'+initials+'</div><div class="admin-side-info"><div class="admin-side-name">'+name+'</div><div class="admin-side-email">'+email+'</div></div>';
    const title = side.querySelector('h2');
    if(title && title.nextSibling) side.insertBefore(box, title.nextSibling); else side.prepend(box);
  }

  function buildAdminBox(email){
    const actions = document.querySelector('.top-actions') || document.querySelector('.pro-command-actions');
    if(!actions || document.querySelector('.admin-email-box')) return;
    const box=document.createElement('div');
    box.className='admin-email-box';
    box.innerHTML='<span>مسجل دخول</span><b>'+email+'</b><button type="button" id="logoutAdminBtn">خروج</button>';
    actions.prepend(box);
    document.getElementById('logoutAdminBtn').onclick=async()=>{ await supabaseClient.auth.signOut(); location.href=LOGIN_PATH; };
  }
  const SIDEBAR_MODULES = [
    {key:'dashboard', perm:'dashboard_view', titles:['الرئيسية'], files:['index.html']},
    {key:'specialties', perm:'specialties_view', titles:['التخصصات'], files:['specialties.html']},
    {key:'doctors', perm:'doctors_view', titles:['الأطباء'], files:['doctors.html']},
    {key:'pharmacies', perm:'pharmacies_view', titles:['الصيدليات'], files:['pharmacies.html']},
    {key:'schools', perm:'schools_view', titles:['المدارس'], files:['schools.html']},
    {key:'hospitals', perm:'hospitals_view', titles:['المستشفيات'], files:['hospitals.html']},
    {key:'laboratories', perm:'laboratories_view', titles:['المختبرات'], files:['laboratories.html']},
    {key:'service_categories', perm:'service_categories_view', titles:['إدارة الأقسام'], files:['service-categories.html']},
    {key:'offers', perm:'offers_view', titles:['العروض والخصومات'], files:['offers.html']},
    {key:'news', perm:'news_view', titles:['الأخبار'], files:['news.html']},
    {key:'government_departments', perm:'government_departments_view', titles:['الدوائر الحكومية'], files:['government-departments.html']},
    {key:'restaurants', perm:'restaurants_view', titles:['المطاعم'], files:['restaurants.html']},
    {key:'cafes', perm:'cafes_view', titles:['الكافيهات'], files:['cafes.html']},
    {key:'shops', perm:'shops_view', titles:['المتاجر'], files:['shops.html']},
    {key:'hotels', perm:'hotels_view', titles:['الفنادق'], files:['hotels.html']},
    {key:'fuel_stations', perm:'fuel_stations_view', titles:['محطات الوقود'], files:['fuel-stations.html']},
    {key:'jobs', perm:'jobs_view', titles:['الوظائف'], files:['jobs.html']},
    {key:'companies', perm:'companies_view', titles:['الشركات'], files:['companies.html']},
    {key:'real_estate', perm:'real_estate_view', titles:['العقارات'], files:['real-estate.html']},
    {key:'banners', perm:'banners_view', titles:['البنرات'], files:['banners.html']},
    {key:'notifications', perm:'notifications_view', titles:['الإشعارات'], files:['notifications.html']},
    {key:'delete_requests', perm:'delete_requests_view', titles:['طلبات الحذف'], files:['delete-requests.html']},
    {key:'support', perm:'support_view', titles:['الدعم الفني'], files:['support.html']},
    {key:'admins', perm:'admins_view', titles:['إدارة الأدمن','الأدمن'], files:['admins.html']}
  ];

  function isInsidePages(){ return location.pathname.includes('/pages/'); }

  function hrefForFile(file){
    if(file === 'index.html') return isInsidePages() ? '../index.html' : 'index.html';
    return isInsidePages() ? file : 'pages/' + file;
  }

  function moduleForHrefOrTitle(anchor){
    const href = (anchor.getAttribute('href') || '').split('#')[0].split('?')[0].toLowerCase();
    const title = (anchor.dataset.title || anchor.textContent || '').trim();
    return SIDEBAR_MODULES.find(m =>
      m.files.some(f => href.endsWith('/' + f) || href === f || href.endsWith(f)) ||
      m.titles.some(t => title.includes(t))
    );
  }

  function firstAllowedHref(){
    const allowed = SIDEBAR_MODULES.find(m => hasPerm(m.perm));
    if(!allowed) return LOGIN_PATH;
    return hrefForFile(allowed.files[0]);
  }

  function addAdminsLink(){
    if(!hasPerm('admins_view')) return;
    const side=document.querySelector('.sidebar');
    if(!side || side.querySelector('[data-admins-link]')) return;
    const a=document.createElement('a');
    a.href=ADMIN_PAGE;
    a.dataset.title='إدارة الأدمن';
    a.dataset.adminsLink='1';
    a.textContent='إدارة الأدمن';
    if(location.pathname.includes('admins.html')) a.classList.add('active');
    const logout = side.querySelector('.side-logout');
    if(logout) side.insertBefore(a, logout); else side.appendChild(a);
  }

  function removeForbiddenElement(el, perm){
    if(!hasPerm(perm)){
      el.remove();
      return true;
    }
    return false;
  }

  function hideForbiddenLinks(){
    document.querySelectorAll('.sidebar a').forEach(a=>{
      const m = moduleForHrefOrTitle(a);
      if(m) removeForbiddenElement(a, m.perm);
    });

    // إخفاء روابط الإجراءات السريعة من الرئيسية إذا ما عنده صلاحية عرض القسم
    document.querySelectorAll('.quick-grid a, .quick-panel a, a.quick').forEach(a=>{
      const m = moduleForHrefOrTitle(a);
      if(m) removeForbiddenElement(a, m.perm);
    });

    // إخفاء زر الدعم العلوي إذا ما عنده صلاحية الدعم
    document.querySelectorAll('#topSupportButton, a[href$="support.html"].top-support-btn, a[href="pages/support.html"].top-support-btn').forEach(a=>{
      if(!hasPerm('support_view')) a.remove();
    });
  }
  function protectForms(){
    const mod=currentModule();
    const canCreate=hasPerm(mod+'_create');
    const canUpdate=hasPerm(mod+'_update');
    if(document.querySelector('.form-panel') && !canCreate && !canUpdate){ document.querySelector('.form-panel').style.display='none'; }
  }
  function wrap(name, perm){
    let tries=0;
    const timer=setInterval(()=>{
      tries++;
      if(typeof window[name] === 'function'){
        const old=window[name];
        window[name]=function(){ if(!window.requireAdminPermission(perm)) return; return old.apply(this, arguments); };
        clearInterval(timer);
      }
      if(tries>40) clearInterval(timer);
    },100);
  }
  function installPermissionGuards(){
    const pairs = {
      addSpecialty:'specialties_create', editSpecialty:'specialties_update', deleteSpecialty:'specialties_delete',
      saveDoctor:'doctors_create', editDoctor:'doctors_update', deleteDoctor:'doctors_delete',
      addPharmacy:'pharmacies_create', editPharmacy:'pharmacies_update', deletePharmacy:'pharmacies_delete',
      addSchool:'schools_create', editSchool:'schools_update', deleteSchool:'schools_delete',
      saveHospital:'hospitals_create', editHospital:'hospitals_update', deleteHospital:'hospitals_delete',
      saveLaboratory:'laboratories_create', editLaboratory:'laboratories_update', deleteLaboratory:'laboratories_delete',
      addBanner:'banners_create', editBanner:'banners_update', deleteBanner:'banners_delete',
      sendNotification:'notifications_create', approveDeleteRequest:'delete_requests_update', rejectDeleteRequest:'delete_requests_update',
      createAdminAccount:'admins_create', updateAdminPermissions:'admins_update', deleteAdminAccount:'admins_delete'
    };
    Object.keys(pairs).forEach(k=>wrap(k,pairs[k]));
  }
  async function boot(){
    if(location.pathname.endsWith('/login.html') || location.pathname.endsWith('login.html')) return;
    setHidden(true);
    const { data:{session} } = await supabaseClient.auth.getSession();
    if(!session){ location.href=LOGIN_PATH; return; }
    const { data, error } = await supabaseClient
      .from('admin_users')
      .select('id,email,full_name,role,is_active,permissions')
      .eq('id', session.user.id)
      .maybeSingle();
    if(error || !data || data.is_active === false){
      await supabaseClient.auth.signOut();
      alert('هذا الحساب ليس أدمن أو غير مفعل.');
      location.href=LOGIN_PATH; return;
    }
    window.currentAdmin = data;
    const mod=currentModule();
    if(!hasPerm(mod+'_view')){
      const redirectTo = firstAllowedHref();
      if(redirectTo === LOGIN_PATH){
        alert('لا توجد أي صلاحيات مفعلة لهذا الحساب.');
        await supabaseClient.auth.signOut();
      }
      location.href = redirectTo;
      return;
    }
    addAdminsLink();
    buildSidebarProfile(data, session.user.email);
    buildAdminBox(data.email || session.user.email);
    hideForbiddenLinks();
    protectForms();
    installPermissionGuards();
    setHidden(false);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
