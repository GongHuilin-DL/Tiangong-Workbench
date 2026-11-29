(function () {
  'use strict';
  const { esc, api, toast } = window.TG;
  const $ = (id) => document.getElementById(id);

  let items = [];
  const selected = new Set();
  let editingId = null;
  let sortBy = 'name_asc'; // 默认按名称 A-Z 排序

  // 绑定排序下拉框事件
  const sortSelect = $('path-sort');
  if (sortSelect) {
    sortBy = sortSelect.value;
    sortSelect.onchange = (e) => {
      sortBy = e.target.value;
      render(); // 切换排序后立即重新渲染
    };
  }

  async function refresh() {
    try {
      const r = await api('GET', '/api/paths');
      items = r.paths || [];
    } catch (e) {
      items = [];
    }
    render();
  }

  function render() {
    const box = $('path-list');

    // 使用数组副本进行排序
    let displayItems = [...items];

    if (sortBy === 'name_asc') {
      displayItems.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-CN'));
    } else if (sortBy === 'name_desc') {
      displayItems.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'zh-CN'));
    }

    if (!displayItems.length) {
      box.innerHTML = '<div class="item-empty">还没有路径，点「添加路径」创建第一条</div>';
    } else {
      box.innerHTML = displayItems.map((it) =>
        '<div class="item-row ' + (selected.has(it.id) ? 'selected' : '') + '" data-id="' + it.id + '">' +
          '<label class="item-check"><input type="checkbox" ' + (selected.has(it.id) ? 'checked' : '') + '></label>' +
          '<div class="item-info">' +
            '<div class="item-name">' + esc(it.name) + '</div>' +
            (it.description ? '<div class="item-desc">' + esc(it.description) + '</div>' : '') +
            '<div class="item-content">' + esc(it.path) + '</div>' +
          '</div>' +
          '<div class="item-actions">' +
            '<button class="cmd-btn open">打开</button>' +
            '<button class="cmd-btn edit">编辑</button>' +
          '</div>' +
        '</div>'
      ).join('');
    }

    box.querySelectorAll('.item-row').forEach((el) => {
      const id = el.dataset.id;
      
      el.querySelector('.item-check input').onchange = (e) => {
        if (e.target.checked) selected.add(id); else selected.delete(id);
        render();
      };
      el.onclick = (e) => {
        if (e.target.closest('.item-check') || e.target.closest('.item-actions')) return;
        openPath(id);
      };
      el.querySelector('.open').onclick = (e) => {
        e.stopPropagation();
        openPath(id);
      };
      el.querySelector('.edit').onclick = (e) => {
        e.stopPropagation();
        openForm(id);
      };
    });

    $('path-del-sel').textContent = selected.size ? '删除选中(' + selected.size + ')' : '删除选中';
    $('path-del-sel').disabled = !selected.size;
    $('path-del-all').disabled = !items.length;
  }

  async function openPath(id) {
    try {
      const r = await api('POST', '/api/paths/' + id + '/open');
      if (r.ok) {
        toast(r.executed ? '已在资源管理器中打开' : '命令已组装（当前平台不打开资源管理器）');
      } else {
        toast(r.error || '打开失败', true);
      }
    } catch (e) {
      toast('请求失败，请确认服务正在运行', true);
    }
  }

  function openForm(id) {
    editingId = id || null;
    const it = id ? items.find((x) => x.id === id) : null;
    $('path-form-title').textContent = it ? '编辑路径' : '添加路径';
    $('p-name').value = it ? it.name : '';
    $('p-desc').value = it ? it.description : '';
    $('p-path').value = it ? it.path : '';
    $('path-form-mask').hidden = false;
    $('p-name').focus();
  }

  $('path-add').onclick = () => openForm(null);
  $('path-form-cancel').onclick = () => { $('path-form-mask').hidden = true; };
  $('path-form-mask').addEventListener('click', (e) => {
    if (e.target === $('path-form-mask')) $('path-form-mask').hidden = true;
  });

  $('path-form-save').onclick = async () => {
    const body = {
      name: $('p-name').value,
      description: $('p-desc').value,
      path: $('p-path').value,
    };
    if (!body.name.trim() || !body.path.trim()) {
      toast('名称和路径不能为空', true);
      return;
    }
    const r = editingId
      ? await api('PUT', '/api/paths/' + editingId, body)
      : await api('POST', '/api/paths', body);
    if (r.ok) {
      $('path-form-mask').hidden = true;
      toast('已保存');
      refresh();
    } else {
      toast(r.error || '保存失败', true);
    }
  };

  $('path-del-sel').onclick = async () => {
    if (!selected.size) return;
    if (!confirm('确定删除选中的 ' + selected.size + ' 条路径？')) return;
    await api('DELETE', '/api/paths?ids=' + Array.from(selected).join(','));
    selected.clear();
    refresh();
  };

  $('path-del-all').onclick = async () => {
    if (!items.length) return;
    if (!confirm('确定删除全部 ' + items.length + ' 条路径？此操作不可恢复！')) return;
    await api('DELETE', '/api/paths?all=true');
    selected.clear();
    refresh();
  };

  refresh();
})();