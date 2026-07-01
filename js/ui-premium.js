(function(){
    function $(s,r){return (r||document).querySelector(s)}
    function $all(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
    function pageIcon(title){
        if(/طبيب|الأطباء/.test(title)) return '⚕';
        if(/تخصص/.test(title)) return '✦';
        if(/صيد/.test(title)) return '◈';
        if(/مدرس/.test(title)) return '▣';
        if(/مستشف/.test(title)) return '✚';
        if(/مختبر/.test(title)) return '◇';
        if(/بنر/.test(title)) return '▤';
        if(/إشعار/.test(title)) return '◉';
        return '⌂';
    }
    function enhanceLayout(){
        document.body.classList.add('pro-v7','clean-v8');
        const main=$('.content'); if(!main || $('.pro-command-bar')) return;
        const title=$('h1',main);
        const pageTitle=(title?title.textContent.trim():document.title||'لوحة التحكم');
        const hasForm=!!$('.form-panel');
        const bar=document.createElement('div');
        bar.className='pro-command-bar';
        bar.innerHTML=`
            <div class="pro-page-head">
                <div class="pro-page-icon">${pageIcon(pageTitle)}</div>
                <div><h3>${pageTitle}</h3></div>
            </div>
            <div class="pro-command-actions">
                <input class="pro-search" type="search" placeholder="بحث...">
                ${hasForm ? '<button type="button" class="primary" data-pro-scroll-form>＋ إضافة</button>' : ''}
                <button type="button" onclick="location.reload()">↻ تحديث</button>
            </div>`;
        main.insertBefore(bar, main.firstChild);
        if(title) title.classList.add('pro-old-title');
        const addBtn=bar.querySelector('[data-pro-scroll-form]');
        if(addBtn) addBtn.onclick=function(){ const f=$('.form-panel'); if(f) f.scrollIntoView({behavior:'smooth',block:'start'}); };
        bar.querySelector('.pro-search').addEventListener('input',function(){filterTables(this.value)});
    }
    function filterTables(q){
        q=(q||'').trim().toLowerCase();
        $all('tbody tr').forEach(row=>{
            const txt=row.textContent.toLowerCase();
            row.style.display=(!q || txt.includes(q))?'':'none';
        });
    }
    function enhanceFileInputs(){
        $all('input[type="file"]').forEach(function(input){
            if(input.dataset.enhancedV8) return; input.dataset.enhancedV8='1';
            input.title='اختيار صورة';
            const wrap=document.createElement('div'); wrap.className='pro-upload-box clean-upload';
            const parent=input.parentNode; parent.insertBefore(wrap,input); wrap.appendChild(input);
            const label=document.createElement('div'); label.className='pro-upload-label';
            label.innerHTML='<span class="pro-upload-icon">🖼</span><div><b>اختيار صورة</b><small>اضغط أو اسحب الصورة هنا</small></div>';
            wrap.appendChild(label);
            ['dragenter','dragover'].forEach(ev=>wrap.addEventListener(ev,e=>{e.preventDefault();wrap.classList.add('drag')}));
            ['dragleave','drop'].forEach(ev=>wrap.addEventListener(ev,e=>{e.preventDefault();wrap.classList.remove('drag')}));
            wrap.addEventListener('drop',function(e){ if(e.dataTransfer.files && e.dataTransfer.files[0]){ input.files=e.dataTransfer.files; input.dispatchEvent(new Event('change')); }});
            input.addEventListener('change',function(){
                let old=wrap.querySelector('.pro-file-preview'); if(old) old.remove();
                let file=input.files && input.files[0]; if(!file) return;
                label.querySelector('small').textContent=file.name;
                if(file.type && file.type.startsWith('image/')){
                    let img=document.createElement('img'); img.className='pro-file-preview'; img.src=URL.createObjectURL(file); wrap.appendChild(img);
                }
            });
        });
    }
    function enhanceTables(){
        $all('tbody tr').forEach(function(row){
            if(row.dataset.toolsV8) return; row.dataset.toolsV8='1';
            const buttons=$all('button',row);
            const editBtn=buttons.find(b => /edit|تعديل/i.test((b.getAttribute('onclick')||'')+' '+b.textContent));
            const delBtn=buttons.find(b => /delete|حذف/i.test((b.getAttribute('onclick')||'')+' '+b.textContent));
            if(editBtn){ editBtn.classList.add('pro-edit-btn'); editBtn.textContent='تعديل'; }
            if(delBtn){ delBtn.classList.add('pro-delete-btn'); delBtn.textContent='حذف'; }
            const img=row.querySelector('img');
            if(img){ img.loading='lazy'; }
        });
    }
    function boot(){
        enhanceLayout(); enhanceFileInputs(); enhanceTables();
        setInterval(enhanceTables,900);
    }
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();

// Dark reference UI helpers: profile block + quick table search, no data logic changes.
(function(){
  document.body.classList.add('dark-dashboard');
  window.__pageQuickSearch = function(q){
    q = (q || '').trim().toLowerCase();
    document.querySelectorAll('tbody tr').forEach(tr=>{
      tr.style.display = !q || tr.innerText.toLowerCase().includes(q) ? '' : 'none';
    });
  };
  function enhanceSidebar(){
    const side = document.querySelector('.sidebar');
    if(!side || side.querySelector('.admin-side-profile')) return;
    const box=document.createElement('div');
    box.className='admin-side-profile';
    const email=(localStorage.getItem('admin_email') || localStorage.getItem('adminEmail') || 'admin@admin.com');
    box.innerHTML='<div class="avatar">MA</div><div class="admin-side-info"><div class="admin-side-name">Super Admin</div><div class="admin-side-email">'+email+'</div></div>';
    const h=side.querySelector('h2'); if(h) h.insertAdjacentElement('afterend', box);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', enhanceSidebar); else enhanceSidebar();
})();


// Smooth internal navigation without changing page logic.
(function(){
  if(window.__smoothAdminNavInstalled) return;
  window.__smoothAdminNavInstalled = true;
  document.addEventListener('click', function(e){
    const a = e.target.closest && e.target.closest('a[href]');
    if(!a) return;
    const href = a.getAttribute('href') || '';
    if(!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
    if(a.target && a.target !== '_self') return;
    e.preventDefault();
    document.body.classList.add('page-leaving');
    setTimeout(function(){ location.href = href; }, 120);
  }, true);
})();


// Premium loader + smooth page transitions.
(function(){
  if(window.__premiumLoaderV2) return;
  window.__premiumLoaderV2 = true;
  function ensureLoader(){
    if(document.querySelector('.admin-page-loader')) return;
    var loader = document.createElement('div');
    loader.className = 'admin-page-loader';
    loader.innerHTML = '<div class="loader-card"><span class="spinner"></span><span>جاري التحميل...</span></div>';
    document.body.appendChild(loader);
  }
  function ready(){
    ensureLoader();
    requestAnimationFrame(function(){
      document.body.classList.add('admin-ready');
    });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
  window.addEventListener('pageshow', function(){
    document.body.classList.remove('page-leaving');
    document.body.classList.add('admin-ready');
  });
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]');
    if(!a) return;
    var href = a.getAttribute('href') || '';
    if(!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return;
    if(a.target && a.target !== '_self') return;
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ensureLoader();
    document.body.classList.add('page-leaving');
    setTimeout(function(){ location.href = href; }, 170);
  }, true);
})();
