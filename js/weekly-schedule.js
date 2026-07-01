
/* جدول أوقات العمل الموحد - نفس ترتيب الأطباء */
(function(){
  const DAYS = ['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];

  function q(id){ return document.getElementById(id); }
  function rows(){ return Array.from(document.querySelectorAll('#genericWeeklySchedule .schedule-row, #doctorWeeklySchedule .schedule-row, #cityWeeklySchedule .schedule-row')); }
  function setValue(id, value){ const el=q(id); if(el) el.value = value ?? ''; }
  function getValue(id){ const el=q(id); return el ? String(el.value || '').trim() : ''; }

  function normalizeDay(value){
    return String(value || '')
      .replace(/أ/g,'ا').replace(/إ/g,'ا').replace(/آ/g,'ا')
      .replace(/ة/g,'ه').replace(/ى/g,'ي').trim();
  }

  function scheduleToText(schedule){
    const active = (schedule || []).filter(x => x.enabled);
    if(!active.length) return '';
    return active.map(x => `${x.day} ${x.from || '--:--'} - ${x.to || '--:--'}`).join('، ');
  }

  function scheduleToDays(schedule){
    const active = (schedule || []).filter(x => x.enabled).map(x => x.day);
    if(!active.length) return '';
    if(active.length === 7) return 'كل يوم';
    return active.join('، ');
  }

  function parseSchedule(value){
    if(!value) return [];
    if(Array.isArray(value)) return value;
    if(typeof value === 'object') return Array.isArray(value.days) ? value.days : [];
    if(typeof value === 'string'){
      try{
        const parsed = JSON.parse(value);
        if(Array.isArray(parsed)) return parsed;
        if(parsed && Array.isArray(parsed.days)) return parsed.days;
      }catch(_e){}
    }
    return [];
  }

  function getGenericWeeklySchedule(){
    return rows().map(row => {
      const enabled = row.querySelector('.schedule-enabled')?.checked || false;
      const from = row.querySelector('.schedule-from')?.value || '';
      const to = row.querySelector('.schedule-to')?.value || '';
      return { day: row.dataset.day || '', enabled, from, to };
    }).filter(x => x.day);
  }

  function syncGenericWorkingInputs(){
    const schedule = getGenericWeeklySchedule();
    const active = schedule.filter(x => x.enabled);
    const first = active[0];
    const daysText = scheduleToDays(schedule) || 'كل يوم';
    const hoursText = scheduleToText(schedule);

    setValue('workingDays', daysText);
    setValue('working_days', daysText);
    setValue('startTime', first?.from || '');
    setValue('start_time', first?.from || '');
    setValue('endTime', first?.to || '');
    setValue('end_time', first?.to || '');
    setValue('workingHours', hoursText);
    setValue('working_hours', hoursText);
    setValue('workingSchedule', JSON.stringify(schedule));
    setValue('working_schedule', JSON.stringify(schedule));

    rows().forEach(row => {
      const checked = row.querySelector('.schedule-enabled')?.checked || false;
      row.classList.toggle('active', checked);
    });

    return { schedule, daysText, hoursText, first };
  }

  function setGenericWeeklySchedule(value){
    const parsed = parseSchedule(value);
    const existingDays = normalizeDay(getValue('workingDays') || getValue('working_days'));
    const start = (getValue('startTime') || getValue('start_time') || '08:00').slice(0,5);
    const end = (getValue('endTime') || getValue('end_time') || '19:00').slice(0,5);

    rows().forEach(row => {
      const day = row.dataset.day || '';
      const rowDay = normalizeDay(day);
      const match = parsed.find(x => normalizeDay(x.day || x.name) === rowDay);
      let enabled = false;
      let from = start;
      let to = end;

      if(match){
        enabled = !!(match.enabled ?? match.is_open ?? match.active);
        from = String(match.from || match.start || match.start_time || start).slice(0,5);
        to = String(match.to || match.end || match.end_time || end).slice(0,5);
      }else if(!parsed.length){
        enabled = !existingDays || existingDays.includes('كل يوم') || existingDays.includes(rowDay);
      }

      const enabledEl = row.querySelector('.schedule-enabled');
      const fromEl = row.querySelector('.schedule-from');
      const toEl = row.querySelector('.schedule-to');
      if(enabledEl) enabledEl.checked = enabled;
      if(fromEl) fromEl.value = from || '08:00';
      if(toEl) toEl.value = to || '19:00';
      row.classList.toggle('active', enabled);
    });

    syncGenericWorkingInputs();
  }

  function bindGenericWeeklySchedule(){
    const box = q('genericWeeklySchedule') || q('doctorWeeklySchedule') || q('cityWeeklySchedule');
    if(!box || box.dataset.genericBound === '1') return;
    box.dataset.genericBound = '1';
    box.addEventListener('change', syncGenericWorkingInputs);
    box.addEventListener('input', syncGenericWorkingInputs);
    setGenericWeeklySchedule(parseSchedule(getValue('workingSchedule') || getValue('working_schedule')));
  }

  window.getGenericWeeklySchedule = getGenericWeeklySchedule;
  window.syncGenericWorkingInputs = syncGenericWorkingInputs;
  window.setGenericWeeklySchedule = setGenericWeeklySchedule;
  window.genericScheduleToText = scheduleToText;
  window.genericScheduleToDays = scheduleToDays;

  document.addEventListener('DOMContentLoaded', bindGenericWeeklySchedule);
})();
