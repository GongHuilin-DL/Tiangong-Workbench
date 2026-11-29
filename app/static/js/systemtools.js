(function () {
    'use strict';
    const { api, toast } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    async function refresh() {
      let tools = [];
      try {
        const r = await api('GET', '/api/system/tools');
        tools = r.tools || [];
      } catch (e) {
        $('systools-box').innerHTML = '<div class="note-empty">系统工具加载失败</div>';
        return;
      }
      const groups = {};
      tools.forEach((t) => {
        (groups[t.group] = groups[t.group] || []).push(t);
      });
      $('systools-box').innerHTML = Object.entries(groups).map(([g, ts]) =>
        '<div class="systools-group">' +
          '<div class="systools-group-title">' + g + '</div>' +
          '<div class="systools-grid">' +
            ts.map((t) =>
              '<button class="systool-btn" data-id="' + t.id + '" title="' + t.desc + '">' +
                t.name + (t.uac ? '<span class="systool-uac">UAC</span>' : '') +
              '</button>'
            ).join('') +
          '</div>' +
        '</div>'
      ).join('');
      $('systools-box').querySelectorAll('.systool-btn').forEach((b) => {
        b.onclick = async () => {
          try {
            const r = await api('POST', '/api/system/tools/' + b.dataset.id + '/run');
            if (r.ok) {
              toast(r.executed ? '已执行：' + b.textContent.replace('UAC', '') : '命令已组装（当前平台不执行）');
            } else {
              toast(r.error || '执行失败', true);
            }
          } catch (e) {
            toast('请求失败，请确认服务正在运行', true);
          }
        };
      });
    }
  
    refresh();
  })();