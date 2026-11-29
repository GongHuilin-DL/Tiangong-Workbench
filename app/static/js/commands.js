(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  const TYPE_LABEL = { cmd: 'CMD', powershell: 'PowerShell', conda: 'Conda' };
  // 设定类型排序的权重
  const TYPE_WEIGHT = { cmd: 1, powershell: 2, conda: 3 };
  
  let items = [];
  const selected = new Set();
  let editingId = null;
  let currentSort = 'default'; // 新增：排序状态

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  async function api(method, url, body) {
    const opt = { method, headers: { 'Content-Type': 'application/json' } };
    if (body !== undefined) opt.body = JSON.stringify(body);
    const r = await fetch(url, opt);
    return r.json();
  }

  // ================= 动态注入排序控件 =================
  function initSortControl() {
    if ($('cmd-sort')) return;
    const addBtn = $('cmd-add');
    if (!addBtn) return;

    const select = document.createElement('select');
    select.id = 'cmd-sort';
    select.className = 'cmd-btn';
    select.style.cssText = 'padding: 4px 8px; font-size: 0.85em; border-radius: 8px; margin-right: 8px;';
    select.innerHTML = `
      <option value="default">默认顺序</option>
      <option value="type_name_asc">按类型 + 名称</option>
      <option value="name_asc">按名称 (A-Z)</option>
      <option value="name_desc">按名称 (Z-A)</option>
    `;
    select.value = currentSort;
    
    select.onchange = (e) => {
      currentSort = e.target.value;
      render(); // 切换后立刻重新渲染
    };

    // 插入到“添加命令”按钮之前
    addBtn.parentNode.insertBefore(select, addBtn);
  }
  // ====================================================

  async function refresh() {
    try {
      const r = await api('GET', '/api/commands');
      items = r.commands || [];
    } catch (e) {
      items = [];
    }
    initSortControl(); // 确保控件存在
    render();
  }

  function render() {
    const box = $('cmd-list');
    if (!box) return;

    // 使用数据副本进行排序
    let displayItems = [...items];

    if (currentSort === 'type_name_asc') {
      displayItems.sort((a, b) => {
        const wA = TYPE_WEIGHT[a.type] || 99;
        const wB = TYPE_WEIGHT[b.type] || 99;
        if (wA !== wB) return wA - wB; // 类型权重不同，按权重排
        // 类型相同，按名称排
        return (a.name || '').localeCompare(b.name || '', 'zh-CN');
      });
    } else if (currentSort === 'name_asc') {
      displayItems.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-CN'));
    } else if (currentSort === 'name_desc') {
      displayItems.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'zh-CN'));
    }

    if (!displayItems.length) {
      box.innerHTML = '<div class="cmd-empty">还没有命令，点「添加命令」创建第一条</div>';
    } else {
      box.innerHTML = displayItems.map((it) =>
        '<div class="cmd-item ' + (selected.has(it.id) ? 'selected' : '') + '" data-id="' + it.id + '">' +
          '<label class="cmd-check"><input type="checkbox" ' + (selected.has(it.id) ? 'checked' : '') + '></label>' +
          '<span class="cmd-type ' + it.type + '">' + (TYPE_LABEL[it.type] || it.type) + '</span>' +
          '<div class="cmd-info">' +
            '<div class="cmd-name">' + esc(it.name) +
              (it.condaEnv ? '<span class="cmd-env">@' + esc(it.condaEnv) + '</span>' : '') +
            '</div>' +
            '<div class="cmd-desc" title="' + esc(it.command) + '">' + esc(it.description || it.command) + '</div>' +
          '</div>' +
          '<div class="cmd-actions">' +
            '<button class="cmd-btn run">执行</button>' +
            '<button class="cmd-btn edit">编辑</button>' +
          '</div>' +
        '</div>'
      ).join('');
    }
    
    box.querySelectorAll('.cmd-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('.cmd-check input').onchange = (e) => {
        if (e.target.checked) selected.add(id); else selected.delete(id);
        render();
      };
      el.querySelector('.run').onclick = (e) => {
        e.stopPropagation();
        runCmd(id);
      };
      el.querySelector('.edit').onclick = (e) => {
        e.stopPropagation();
        openForm(id);
      };
    });
    
    $('cmd-del-sel').textContent = selected.size ? '删除选中(' + selected.size + ')' : '删除选中';
    $('cmd-del-sel').disabled = !selected.size;
    $('cmd-del-all').disabled = !items.length;
  }

  async function runCmd(id) {
    try {
      const r = await api('POST', '/api/commands/' + id + '/run');
      if (r.ok) {
        toast(r.executed ? '已在新终端中执行' : '命令已组装（当前平台不打开终端）');
      } else {
        toast(r.error || '执行失败', true);
      }
    } catch (e) {
      toast('执行请求失败，请确认服务正在运行', true);
    }
  }

  function toggleEnvRow() {
    $('f-env-row').style.display = $('f-type').value === 'conda' ? '' : 'none';
  }

  async function loadEnvs() {
    try {
      const r = await api('GET', '/api/commands/conda-envs');
      const sel = $('f-env');
      if (!r.found) {
        sel.innerHTML = '<option value="">base（未探测到 conda）</option>';
        return;
      }
      sel.innerHTML = (r.envs || []).map((e) => '<option value="' + esc(e) + '">' + esc(e) + '</option>').join('');
    } catch (e) { /* 保持空 */ }
  }

  async function openForm(id) {
    editingId = id || null;
    const it = id ? items.find((x) => x.id === id) : null;
    $('cmd-form-title').textContent = it ? '编辑命令' : '添加命令';
    $('f-type').value = it ? it.type : 'cmd';
    $('f-name').value = it ? it.name : '';
    $('f-desc').value = it ? it.description : '';
    $('f-command').value = it ? it.command : '';
    toggleEnvRow();
    if ($('f-type').value === 'conda') {
      await loadEnvs();
      $('f-env').value = it ? (it.condaEnv || '') : '';
    }
    $('cmd-form-mask').hidden = false;
    $('f-name').focus();
  }

  $('f-type').onchange = () => {
    toggleEnvRow();
    if ($('f-type').value === 'conda') loadEnvs();
  };

  $('cmd-form-cancel').onclick = () => { $('cmd-form-mask').hidden = true; };
  $('cmd-form-mask').addEventListener('click', (e) => {
    if (e.target === $('cmd-form-mask')) $('cmd-form-mask').hidden = true;
  });

  $('cmd-form-save').onclick = async () => {
    const body = {
      type: $('f-type').value,
      name: $('f-name').value,
      description: $('f-desc').value,
      command: $('f-command').value,
      condaEnv: $('f-type').value === 'conda' ? $('f-env').value : '',
    };
    if (!body.name.trim() || !body.command.trim()) {
      toast('名称和命令内容不能为空', true);
      return;
    }
    const r = editingId
      ? await api('PUT', '/api/commands/' + editingId, body)
      : await api('POST', '/api/commands', body);
    if (r.ok) {
      $('cmd-form-mask').hidden = true;
      toast('已保存');
      refresh();
    } else {
      toast(r.error || '保存失败', true);
    }
  };

  $('cmd-add').onclick = () => openForm(null);

  $('cmd-del-sel').onclick = async () => {
    if (!selected.size) return;
    if (!confirm('确定删除选中的 ' + selected.size + ' 条命令？')) return;
    await api('DELETE', '/api/commands?ids=' + Array.from(selected).join(','));
    selected.clear();
    refresh();
  };

  $('cmd-del-all').onclick = async () => {
    if (!items.length) return;
    if (!confirm('确定删除全部 ' + items.length + ' 条命令？此操作不可恢复！')) return;
    await api('DELETE', '/api/commands?all=true');
    selected.clear();
    refresh();
  };

  let toastTimer = null;
  function toast(text, isErr) {
    const t = $('cmd-toast');
    t.textContent = text;
    t.className = 'cmd-toast show' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'cmd-toast'; }, 2600);
  }

  refresh();
})();