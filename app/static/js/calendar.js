(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
  
    const state = { year: 0, month: 0 };
  
    async function loadCalendar(y, m) {
      try {
        const r = await (await fetch('/api/calendar/month?year=' + y + '&month=' + m)).json();
        if (!r.ok) return;
        state.year = r.year;
        state.month = r.month;
        $('cal-title').textContent = r.title;
        $('cal-lunar-title').textContent = r.lunarTitle;
        const today = new Date().toISOString().slice(0, 10);
        $('cal-grid').innerHTML = r.days.map((d) => {
          const cls = ['cal-cell'];
          if (!d.inMonth) cls.push('out');
          if (d.date === today) cls.push('today');
          if (d.isWeekend) cls.push('weekend');
          if (d.legal) cls.push('legal');
          if (d.festival) cls.push('festival');
          if (d.term) cls.push('term');
          return '<div class="' + cls.join(' ') + '" title="' + d.date + '">' +
            '<span class="cal-day">' + d.day + '</span>' +
            '<span class="cal-label">' + d.label + '</span>' +
            '</div>';
        }).join('');
      } catch (e) {
        $('cal-grid').innerHTML = '<div class="cal-error">日历加载失败，请确认服务正在运行</div>';
      }
    }
  
    function shiftMonth(delta) {
      let y = state.year;
      let m = state.month + delta;
      if (m < 1) { y -= 1; m = 12; }
      if (m > 12) { y += 1; m = 1; }
      loadCalendar(y, m);
    }
  
    $('cal-prev').onclick = () => shiftMonth(-1);
    $('cal-next').onclick = () => shiftMonth(1);
    $('cal-today').onclick = () => {
      const n = new Date();
      loadCalendar(n.getFullYear(), n.getMonth() + 1);
    };
  
    const n = new Date();
    loadCalendar(n.getFullYear(), n.getMonth() + 1);
  })();