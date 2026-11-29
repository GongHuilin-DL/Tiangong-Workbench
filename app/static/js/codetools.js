(function () {
    'use strict';
    const { esc, toast, copyText } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    document.querySelectorAll('#codetools-card .note-tab').forEach((t) => {
      t.onclick = () => {
        document.querySelectorAll('#codetools-card .note-tab').forEach((x) => x.classList.remove('active'));
        t.classList.add('active');
        $('ct-diff-view').hidden = t.dataset.view !== 'diff';
        $('ct-format-view').hidden = t.dataset.view !== 'format';
      };
    });
  
    async function post(url, body) {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return r.json();
    }
  
    /* ---------------- Diff ---------------- */
  
    $('ct-diff-btn').onclick = async () => {
      const left = $('ct-left').value;
      const right = $('ct-right').value;
      if (!left.trim() && !right.trim()) { toast('请输入要比对的内容', true); return; }
      try {
        const r = await post('/api/codetools/diff', {
          left: left,
          right: right,
          language: $('ct-diff-lang').value,
          ignoreComments: $('ct-ignore-comments').checked,
          ignoreWhitespace: $('ct-ignore-ws').checked,
        });
        if (!r.ok) { toast(r.error || '比较失败', true); return; }
        renderDiff(r);
      } catch (e) {
        toast('请求失败，请确认服务正在运行', true);
      }
    };
  
    function renderDiff(r) {
      const s = r.stats;
      const statsEl = $('ct-stats');
      statsEl.hidden = false;
      statsEl.innerHTML =
        '<span class="ct-badge add">+' + s.added + '</span>' +
        '<span class="ct-badge del">-' + s.removed + '</span>' +
        '<span class="ct-badge eq">' + s.unchanged + ' 行相同</span>';
      let html = '';
      r.rows.forEach((row) => {
        const lno = row.leftNo == null ? '' : row.leftNo;
        const rno = row.rightNo == null ? '' : row.rightNo;
        const ltext = row.type === 'add' ? '' : esc(row.text);
        const rtext = row.type === 'del' ? '' : esc(row.text);
        html += '<tr class="' + row.type + '">' +
          '<td class="no">' + lno + '</td>' +
          '<td class="txt">' + ltext + '</td>' +
          '<td class="no">' + rno + '</td>' +
          '<td class="txt">' + rtext + '</td>' +
        '</tr>';
      });
      $('ct-table').innerHTML = html;
      $('ct-result').hidden = false;
    }
  
    /* ---------------- 格式化 ---------------- */
  
    $('ct-fmt-btn').onclick = async () => {
      const text = $('ct-fmt-input').value;
      if (!text.trim()) { toast('请输入要格式化的代码', true); return; }
      try {
        const r = await post('/api/codetools/format', {
          text: text,
          language: $('ct-fmt-lang').value,
        });
        if (!r.ok) { toast(r.error || '格式化失败', true); return; }
        $('ct-fmt-output').value = r.result;
      } catch (e) {
        toast('请求失败，请确认服务正在运行', true);
      }
    };
  
    $('ct-fmt-copy').onclick = async () => {
      const v = $('ct-fmt-output').value;
      if (!v) { toast('没有可复制的结果', true); return; }
      copyText(v);
    };
  })();