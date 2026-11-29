(function () {
  'use strict';
  const { esc, api, toast, copyText } = window.TG;
  const $ = (id) => document.getElementById(id);

  let items = [];
  const selected = new Set();
  let editingId = null;
  let sortBy = 'name_asc'; // 默认按名称 A-Z 排序

  // 绑定排序下拉框事件
  const sortSelect = $('snip-sort');
  if (sortSelect) {
    // 同步初始状态
    sortBy = sortSelect.value; 
    
    sortSelect.onchange = (e) => {
      sortBy = e.target.value;
      console.log("【天工台调试】排序策略切换为:", sortBy);
      render(); // 切换排序后立即重新渲染
    };
  } else {
    console.error("【天工台调试】未找到 id 为 snip-sort 的下拉框，请检查 HTML 代码！");
  }

  async function refresh() {
    try {
      const r = await api('GET', '/api/snippets');
      items = r.snippets || [];
      console.log("【天工台调试】从后端获取的原始数据顺序:", items.map(i => i.name));
    } catch (e) {
      items = [];
    }
    render();
  }

  function render() {
    const box = $('snip-list');
    if (!box) return;

    // 使用数组副本进行排序
    let displayItems = [...items];

    // 健壮的排序逻辑
    if (sortBy === 'name_asc') {
      displayItems.sort((a, b) => {
        const nameA = String(a.name || '').trim().toLowerCase();
        const nameB = String(b.name || '').trim().toLowerCase();
        return nameA.localeCompare(nameB, 'zh-CN');
      });
    } else if (sortBy === 'name_desc') {
      displayItems.sort((a, b) => {
        const nameA = String(a.name || '').trim().toLowerCase();
        const nameB = String(b.name || '').trim().toLowerCase();
        return nameB.localeCompare(nameA, 'zh-CN');
      });
    }
    
    console.log("【天工台调试】UI 渲染时的数据顺序:", displayItems.map(i => i.name));

    if (!displayItems.length) {
      box.innerHTML = '<div class="item-empty">还没有文本片段，点「添加片段」创建第一条</div>';
    } else {
      box.innerHTML = displayItems.map((it) =>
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
      // 注意：要在原始 items 中寻找对象，而不是排序后的 displayItems
      const it = items.find((x) => x.id === id); 
      
      el.querySelector('.item-check input').onchange = (e) => {
        if (e.target.checked) selected.add(id); else selected.delete(id);
        render();
      };
      el.onclick = (e) => {
        if (e.target.closest('.item-check') || e.target.closest('.item-actions')) return;
        copyText(it.content);
      };
      el.querySelector('.copy').onclick = (e) => {
        e.stopPropagation();
        copyText(it.content);
      };
      el.querySelector('.edit').onclick = (e) => {
        e.stopPropagation();
        openForm(id);
      };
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