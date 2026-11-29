(function () {
  'use strict';
  const { esc, api, toast, copyText } = window.TG;
  const $ = (id) => document.getElementById(id);

  let vaultState = 'uninitialized';
  let keyMode = 'password';
  let keyFilePath = '';
  let texts = [];
  let files = [];
  let editingTextId = null;

  // 【新增：记录两个列表的独立排序状态】
  let textSort = 'default';
  let fileSort = 'default';

  async function refreshStatus() {
    try {
      const r = await api('GET', '/api/vault/status');
      vaultState = r.state;
      keyMode = r.keyMode || 'password';
      keyFilePath = r.keyFilePath || '';
    } catch (e) {
      return;
    }
    render();
  }

  function render() {
    $('vault-init-view').hidden = vaultState !== 'uninitialized';
    $('vault-locked-view').hidden = vaultState !== 'locked';
    $('vault-unlocked-view').hidden = vaultState !== 'unlocked';
    $('vault-lock-btn').hidden = vaultState !== 'unlocked';
    $('vault-mode-btn').hidden = vaultState !== 'unlocked';
    const badge = $('vault-state-badge');
    if (vaultState === 'uninitialized') {
      badge.textContent = '未初始化';
      badge.className = 'vault-badge warn';
    } else if (vaultState === 'locked') {
      badge.textContent = '已锁定';
      badge.className = 'vault-badge locked';
    } else {
      badge.textContent = '已解锁';
      badge.className = 'vault-badge ok';
    }
    if (vaultState === 'locked') {
      $('vault-lock-mode-file').hidden = keyMode !== 'file';
      $('vault-lock-mode-pass').hidden = keyMode === 'file';
      $('vault-keyfile-path').textContent = keyFilePath;
    }
    if (vaultState === 'unlocked') {
      loadTexts();
      loadFiles();
    }
  }

  // 【新增：动态注入排序下拉框】
  function initSortControls() {
    // 1. 敏感文本排序控件 (插入到“全部删除”的右边)
    const vtDelAll = $('vt-del-all');
    if (!document.getElementById('vt-sort') && vtDelAll) {
      const sel = document.createElement('select');
      sel.id = 'vt-sort';
      sel.className = 'cmd-btn';
      sel.style.cssText = 'padding: 4px 8px; font-size: 0.85em; border-radius: 8px; margin-left: 4px;';
      sel.innerHTML = `
        <option value="default">默认顺序</option>
        <option value="name_asc">名称 (A-Z)</option>
        <option value="name_desc">名称 (Z-A)</option>
      `;
      sel.value = textSort;
      sel.onchange = (e) => {
        textSort = e.target.value;
        renderTexts(); // 切换后立刻重新渲染
      };
      // 插入到“全部删除”按钮之后
      vtDelAll.parentNode.insertBefore(sel, vtDelAll.nextSibling);
    }

    // 2. 文件加密排序控件 (插入到“全部删除”的右边)
    const vfDelAll = $('vf-del-all');
    if (!document.getElementById('vf-sort') && vfDelAll) {
      const sel = document.createElement('select');
      sel.id = 'vf-sort';
      sel.className = 'cmd-btn';
      sel.style.cssText = 'padding: 4px 8px; font-size: 0.85em; border-radius: 8px; margin-left: 4px;';
      sel.innerHTML = `
        <option value="default">默认顺序</option>
        <option value="name_asc">名称 (A-Z)</option>
        <option value="name_desc">名称 (Z-A)</option>
      `;
      sel.value = fileSort;
      sel.onchange = (e) => {
        fileSort = e.target.value;
        renderFiles(); // 切换后立刻重新渲染
      };
      // 插入到“全部删除”按钮之后
      vfDelAll.parentNode.insertBefore(sel, vfDelAll.nextSibling);
    }
  }

  /* ---------------- 初始化 ---------------- */

  $('vault-init-btn').onclick = async () => {
    const p1 = $('vault-init-pass1').value;
    const p2 = $('vault-init-pass2').value;
    const kf = $('vault-init-keyfile').value.trim();
    let body;
    if (kf) {
      body = { keyFilePath: kf };
    } else {
      if (!p1 || p1.length < 6) { toast('主密码至少 6 位', true); return; }
      if (p1 !== p2) { toast('两次输入的密码不一致', true); return; }
      body = { password: p1 };
    }
    try {
      const r = await api('POST', '/api/vault/init', body);
      if (r.ok) {
        toast(kf ? '已初始化，密钥文件已生成' : '保险箱已初始化');
        if (r.keyFilePath) toast('密钥文件：' + r.keyFilePath + '（请妥善备份）');
        refreshStatus();
      } else {
        toast(r.error || '初始化失败', true);
      }
    } catch (e) {
      toast('请求失败', true);
    }
  };

  /* ---------------- 解锁 / 锁定 ---------------- */

  $('vault-unlock-btn').onclick = async () => {
    try {
      const r = await api('POST', '/api/vault/unlock', { password: $('vault-unlock-pass').value });
      if (r.ok) {
        $('vault-unlock-pass').value = '';
        refreshStatus();
      } else {
        toast(r.error || '解锁失败', true);
      }
    } catch (e) {
      toast('请求失败', true);
    }
  };
  $('vault-unlock-pass').onkeydown = (e) => {
    if (e.key === 'Enter') $('vault-unlock-btn').click();
  };

  $('vault-lock-btn').onclick = async () => {
    await api('POST', '/api/vault/lock');
    toast('保险箱已锁定');
    refreshStatus();
  };

  /* ---------------- 密钥方式切换 ---------------- */

  $('vault-mode-btn').onclick = () => {
    $('vault-mode-cur').textContent = keyMode === 'password'
      ? '当前：主密码'
      : '当前：密钥文件（' + keyFilePath + '）';
    $('vault-mode-sel').value = keyMode === 'password' ? 'file' : 'password';
    $('vault-mode-sel').onchange();
    $('vault-mode-mask').hidden = false;
  };
  $('vault-mode-sel').onchange = () => {
    const mode = $('vault-mode-sel').value;
    $('vault-mode-pass-row').style.display = mode === 'password' ? '' : 'none';
    $('vault-mode-keyfile-row').style.display = mode === 'file' ? '' : 'none';
  };
  $('vault-mode-cancel').onclick = () => { $('vault-mode-mask').hidden = true; };
  $('vault-mode-mask').addEventListener('click', (e) => {
    if (e.target === $('vault-mode-mask')) $('vault-mode-mask').hidden = true;
  });

  $('vault-mode-save').onclick = async () => {
    const mode = $('vault-mode-sel').value;
    let body;
    if (mode === 'password') {
      const p = $('vault-mode-pass').value;
      if (!p || p.length < 6) { toast('主密码至少 6 位', true); return; }
      body = { mode: 'password', password: p };
    } else {
      const kf = $('vault-mode-keyfile').value.trim();
      if (!kf) { toast('请提供密钥文件路径', true); return; }
      body = { mode: 'file', keyFilePath: kf };
    }
    try {
      const r = await api('POST', '/api/vault/change-mode', body);
      if (r.ok) {
        $('vault-mode-mask').hidden = true;
        toast('密钥方式已切换，全部数据已用新密钥重新加密');
        if (r.keyFilePath) toast('密钥文件：' + r.keyFilePath + '（请妥善备份）');
        refreshStatus();
      } else {
        toast(r.error || '切换失败', true);
      }
    } catch (e) {
      toast('请求失败', true);
    }
  };

  /* ---------------- 敏感文本 ---------------- */

  async function loadTexts() {
    try {
      const r = await api('GET', '/api/vault/texts');
      texts = r.ok ? (r.texts || []) : [];
    } catch (e) {
      texts = [];
    }
    renderTexts();
  }

  function fmtSize(n) {
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
    return n + ' B';
  }

  function renderTexts() {
    const box = $('vt-list');
    initSortControls(); // 确保控件存在

    let displayTexts = [...texts];
    if (textSort === 'name_asc') {
      displayTexts.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-CN'));
    } else if (textSort === 'name_desc') {
      displayTexts.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'zh-CN'));
    }

    if (!displayTexts.length) {
      box.innerHTML = '<div class="item-empty">还没有条目，点「添加条目」保存第一个敏感信息</div>';
    } else {
      box.innerHTML = displayTexts.map((t) =>
        '<div class="vt-item" data-id="' + t.id + '">' +
          '<div class="vt-info">' +
            '<div class="vt-name">' + esc(t.name) + '</div>' +
            '<div class="vt-content" title="点击复制">' + esc(t.content) + '</div>' +
          '</div>' +
          '<div class="item-actions">' +
            '<button class="cmd-btn vt-copy">复制</button>' +
            '<button class="cmd-btn vt-edit">编辑</button>' +
            '<button class="cmd-btn vt-del">删除</button>' +
          '</div>' +
        '</div>'
      ).join('');
    }
    
    box.querySelectorAll('.vt-item').forEach((el) => {
      const id = el.dataset.id;
      const t = texts.find((x) => x.id === id);
      el.querySelector('.vt-content').onclick = () => copyText(t.content);
      el.querySelector('.vt-copy').onclick = () => copyText(t.content);
      el.querySelector('.vt-edit').onclick = () => openTextForm(t);
      el.querySelector('.vt-del').onclick = async () => {
        if (!confirm('确定删除条目「' + t.name + '」？')) return;
        await api('DELETE', '/api/vault/texts?ids=' + id);
        loadTexts();
      };
    });
    $('vt-del-all').disabled = !texts.length;
  }

  function openTextForm(t) {
    editingTextId = t ? t.id : null;
    $('vt-form-title').textContent = t ? '编辑条目' : '添加条目';
    $('vt-f-name').value = t ? t.name : '';
    $('vt-f-content').value = t ? t.content : '';
    $('vt-form-mask').hidden = false;
    $('vt-f-name').focus();
  }

  $('vt-add').onclick = () => openTextForm(null);
  $('vt-form-cancel').onclick = () => { $('vt-form-mask').hidden = true; };
  $('vt-form-mask').addEventListener('click', (e) => {
    if (e.target === $('vt-form-mask')) $('vt-form-mask').hidden = true;
  });

  $('vt-form-save').onclick = async () => {
    const body = { name: $('vt-f-name').value, content: $('vt-f-content').value };
    if (!body.name.trim() || !body.content) {
      toast('名称和内容不能为空', true);
      return;
    }
    const r = editingTextId
      ? await api('PUT', '/api/vault/texts/' + editingTextId, body)
      : await api('POST', '/api/vault/texts', body);
    if (r.ok) {
      $('vt-form-mask').hidden = true;
      toast('已加密保存');
      loadTexts();
    } else {
      toast(r.error || '保存失败', true);
    }
  };

  $('vt-del-all').onclick = async () => {
    if (!texts.length) return;
    if (!confirm('确定删除全部 ' + texts.length + ' 个条目？此操作不可恢复！')) return;
    const ids = texts.map((t) => t.id).join(',');
    await api('DELETE', '/api/vault/texts?ids=' + ids);
    loadTexts();
  };

  /* ---------------- 文件加密 ---------------- */

  async function loadFiles() {
    try {
      const r = await api('GET', '/api/vault/files');
      files = r.ok ? (r.files || []) : [];
    } catch (e) {
      files = [];
    }
    renderFiles();
  }

  function renderFiles() {
    const box = $('vf-list');
    initSortControls(); // 确保控件存在

    let displayFiles = [...files];
    if (fileSort === 'name_asc') {
      displayFiles.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-CN'));
    } else if (fileSort === 'name_desc') {
      displayFiles.sort((a, b) => (b.name || '').localeCompare(a.name || '', 'zh-CN'));
    }

    if (!displayFiles.length) {
      box.innerHTML = '<div class="item-empty">还没有加密文件，点「加密文件」上传</div>';
    } else {
      box.innerHTML = displayFiles.map((f) =>
        '<div class="vt-item" data-id="' + f.id + '">' +
          '<div class="vt-info">' +
            '<div class="vt-name">' + esc(f.name) + '</div>' +
            '<div class="vt-content">' + fmtSize(f.size) + ' · ' + esc(f.createdAt) + '</div>' +
          '</div>' +
          '<div class="item-actions">' +
            '<button class="cmd-btn vf-decrypt">解密下载</button>' +
            '<button class="cmd-btn vt-del">删除</button>' +
          '</div>' +
        '</div>'
      ).join('');
    }
    box.querySelectorAll('.vt-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('.vf-decrypt').onclick = () => {
        window.location.href = '/api/vault/files/' + id + '/decrypt';
      };
      el.querySelector('.vt-del').onclick = async () => {
        if (!confirm('确定删除该加密文件？')) return;
        await api('DELETE', '/api/vault/files?ids=' + id);
        loadFiles();
      };
    });
    $('vf-del-all').disabled = !files.length;
  }

  $('vf-file-input').onchange = async () => {
    const f = $('vf-file-input').files[0];
    if (!f) return;
    if (f.size > 100 * 1024 * 1024) {
      toast('文件超过 100MB 上限', true);
      $('vf-file-input').value = '';
      return;
    }
    try {
      const fd = new FormData();
      fd.append('file', f);
      const resp = await fetch('/api/vault/files/encrypt', { method: 'POST', body: fd });
      const r = await resp.json();
      if (r.ok) {
        toast('已加密保存：' + r.file.name);
        loadFiles();
      } else {
        toast(r.error || '加密失败', true);
      }
    } catch (e) {
      toast('上传失败', true);
    }
    $('vf-file-input').value = '';
  };

  $('vf-del-all').onclick = async () => {
    if (!files.length) return;
    if (!confirm('确定删除全部 ' + files.length + ' 个加密文件？此操作不可恢复！')) return;
    const ids = files.map((f) => f.id).join(',');
    await api('DELETE', '/api/vault/files?ids=' + ids);
    loadFiles();
  };

  /* ---------------- tab 切换 ---------------- */

  document.querySelectorAll('#vault-card [data-vtab]').forEach((t) => {
    t.onclick = () => {
      document.querySelectorAll('#vault-card [data-vtab]').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      $('vault-texts-view').hidden = t.dataset.vtab !== 'texts';
      $('vault-files-view').hidden = t.dataset.vtab !== 'files';
    };
  });

  refreshStatus();
})();