
(function(){
  window.openEntityModal = function(title){
    const modal = document.querySelector('.entity-modal');
    const titleEl = document.getElementById('entityModalTitle');
    if(titleEl && title) titleEl.textContent = title;
    if(modal){
      modal.classList.add('show');
      document.body.style.overflow = 'hidden';
      setTimeout(()=>{
        const first = modal.querySelector('input:not([type="hidden"]), textarea, select');
        if(first) first.focus();
      },80);
    }
  };
  window.closeEntityModal = function(){
    document.querySelectorAll('.entity-modal.show').forEach(m=>m.classList.remove('show'));
    if(!document.querySelector('.lab-modal.show') && !document.querySelector('.map-picker-modal.show')) document.body.style.overflow='';
  };
  window.handleEntityModalBackdrop = function(event){
    if(event && event.target && event.target.classList && event.target.classList.contains('entity-modal')) closeEntityModal();
  };
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape') closeEntityModal();
  });
})();
