(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
  
    function buildTicks() {
      let html = '';
      for (let i = 0; i < 60; i++) {
        const major = i % 5 === 0;
        const rad = (i * 6 * Math.PI) / 180;
        const r1 = major ? 83 : 89;
        const r2 = 93;
        const x1 = (100 + r1 * Math.sin(rad)).toFixed(2);
        const y1 = (100 - r1 * Math.cos(rad)).toFixed(2);
        const x2 = (100 + r2 * Math.sin(rad)).toFixed(2);
        const y2 = (100 - r2 * Math.cos(rad)).toFixed(2);
        html += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
          '" class="' + (major ? 'tick-major' : 'tick-minor') + '"/>';
      }
      $('clock-ticks').innerHTML = html;
    }
  
    function update() {
      const now = new Date();
      const h = now.getHours() % 12;
      const m = now.getMinutes();
      const s = now.getSeconds();
      $('hour-hand').setAttribute('transform', 'rotate(' + (h * 30 + m * 0.5) + ' 100 100)');
      $('min-hand').setAttribute('transform', 'rotate(' + (m * 6 + s * 0.1) + ' 100 100)');
      $('sec-hand').setAttribute('transform', 'rotate(' + (s * 6) + ' 100 100)');
      const p = (v) => String(v).padStart(2, '0');
      $('clock-digital').textContent = p(now.getHours()) + ':' + p(m) + ':' + p(s);
      const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][now.getDay()];
      $('clock-date').textContent = (now.getMonth() + 1) + '月' + now.getDate() + '日 ' + wd;
    }
  
    buildTicks();
    update();
    setInterval(update, 1000);
  })();