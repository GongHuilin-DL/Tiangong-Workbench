(function () {
    'use strict';
    const { esc, api, toast, copyText } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    let items = [];
    const selected = new Set();
    let editingId = null;
  
    async function refresh() {
      try {
        const r = await api('GET', '/api/snippets');
        items = r.snippets || [];
      } catch (e) {
        items = [];
      }
      render();
    }
  
    function render() {
      const box = $('snip-list');
      if (!items.length) {
        box.innerHTML = '<div class="item-empty">还没有文本片段，点「添加片段」创建第一条</div>';
      } else {
        box.innerHTML = items.map((it) =>
          '<div class="item-row ' + (selected.has(it.id) ? 'selected' : '') + '" data-id="' + it.id + '">' +
            '<label class="item-check"><input type="checkbox" ' + (selected.has(it.id) ? 'checked' : '') + '></label>' +
            '<div class="item-info">' +
              '<div class="item-name">' + esc(it.name) + '</div>' +
              (it.description ? '<div class="item-desc">' + esc(it.description) + '</div>' : '') +
              '<div class="item-content">' + esc(it.content) + '</div>' +
            '</div>' +
            '<div class="item-actions">' +
              '<button class="cmd-btn copy">复制</button>' +
              '<button class="cmd-btn edit">编辑</button>' +
            '</div>' +
          '</div>'
        ).join('');
      }
      box.querySelectorAll('.item-row').forEach((el) => {
        const id = el.dataset.id;
        const it = items.find((x) => x.id === id);
        el.querySelector('.item-check input').onchange = (e) => {
          if (e.target.checked) selected.add(id); else selected.delete(id);
          render();
        };
        el.onclick = (e) => {
          if (e.target.closest('.item-check') || e.target.closest('.item-actions')) return;
          copyText(it.content);
        };
        el.querySelector('.copy').onclick = () => copyText(it.content);
        el.querySelector('.edit').onclick = () => openForm(id);
      });
      $('snip-del-sel').textContent = selected.size ? '删除选中(' + selected.size + ')' : '删除选中';
      $('snip-del-sel').disabled = !selected.size;
      $('snip-del-all').disabled = !items.length;
    }
  
    function openForm(id) {
      editingId = id || null;
      const it = id ? items.find((x) => x.id === id) : null;
      $('snip-form-title').textContent = it ? '编辑片段' : '添加片段';
      $('s-name').value = it ? it.name : '';
      $('s-desc').value = it ? it.description : '';
      $('s-content').value = it ? it.content : '';
      $('snip-form-mask').hidden = false;
      $('s-name').focus();
    }
  
    $('snip-add').onclick = () => openForm(null);
    $('snip-form-cancel').onclick = () => { $('snip-form-mask').hidden = true; };
    $('snip-form-mask').addEventListener('click', (e) => {
      if (e.target === $('snip-form-mask')) $('snip-form-mask').hidden = true;
    });
  
    $('snip-form-save').onclick = async () => {
      const body = {
        name: $('s-name').value,
        description: $('s-desc').value,
        content: $('s-content').value,
      };
      if (!body.name.trim() || !body.content.trim()) {
        toast('名称和文本内容不能为空', true);
        return;
      }
      const r = editingId
        ? await api('PUT', '/api/snippets/' + editingId, body)
        : await api('POST', '/api/snippets', body);
      if (r.ok) {
        $('snip-form-mask').hidden = true;
        toast('已保存');
        refresh();
      } else {
        toast(r.error || '保存失败', true);
      }
    };
  
    $('snip-del-sel').onclick = async () => {
      if (!selected.size) return;
      if (!confirm('确定删除选中的 ' + selected.size + ' 条片段？')) return;
      await api('DELETE', '/api/snippets?ids=' + Array.from(selected).join(','));
      selected.clear();
      refresh();
    };
  
    $('snip-del-all').onclick = async () => {
      if (!items.length) return;
      if (!confirm('确定删除全部 ' + items.length + ' 条片段？此操作不可恢复！')) return;
      await api('DELETE', '/api/snippets?all=true');
      selected.clear();
      refresh();
    };
  
    refresh();
  })();