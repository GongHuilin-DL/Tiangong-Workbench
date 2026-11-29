(function () {
  'use strict';
  const { esc, api, toast } = window.TG;
  const $ = (id) => document.getElementById(id);

  let categories = [];
  let sites = [];
  let currentCat = 'all';
  let browsers = [];
  let currentBrowser = '';
  let editingSiteId = null;
  let currentSort = 'default'; // 新增：当前排序状态

  try { currentBrowser = localStorage.getItem('tg_browser') || ''; } catch (e) {}

  // ================= 动态注入排序控件 =================
  function initSortControl() {
    if ($('bm-sort')) return;
    const browserSel = $('bm-browser');
    if (!browserSel) return;

    const select = document.createElement('select');
    select.id = 'bm-sort';
    select.className = 'bm-browser-sel'; // 复用现有的下拉框样式
    select.title = '排序方式';
    select.style.marginRight = '8px';
    select.innerHTML = `
      <option value="default">默认顺序</option>
      <option value="category_name">按分类 + 名称</option>
      <option value="name_asc">按名称 (A-Z)</option>
    `;

    select.onchange = (e) => {
      currentSort = e.target.value;
      renderSites(); // 切换后立刻重新渲染
    };

    // 插入到浏览器选择控件的前面
    browserSel.parentNode.insertBefore(select, browserSel);
  }
  // ====================================================

  async function refresh() {
    try {
      const r = await api('GET', '/api/bookmarks');
      categories = r.categories || [];
      sites = r.sites || [];
    } catch (e) {
      categories = []; sites = [];
    }
    initSortControl(); // 确保控件存在
    renderCats();
    renderSites();
  }

  /* ---------------- 分类 ---------------- */

  function renderCats() {
    const counts = {};
    sites.forEach((s) => { counts[s.categoryId] = (counts[s.categoryId] || 0) + 1; });
    let html =
      '<div class="bm-cat-item' + (currentCat === 'all' ? ' active' : '') + '" data-cid="all">' +
        '<span class="bm-cat-name">全部网址</span><span class="bm-cat-count">' + sites.length + '</span>' +
      '</div>';
    html += categories.map((c) =>
      '<div class="bm-cat-item' + (currentCat === c.id ? ' active' : '') + '" data-cid="' + c.id + '">' +
        '<span class="bm-cat-name">' + esc(c.name) + '</span>' +
        '<span class="bm-cat-count">' + (counts[c.id] || 0) + '</span>' +
        '<span class="bm-cat-ops">' +
          '<button class="bm-mini" data-act="rename" title="重命名">✎</button>' +
          '<button class="bm-mini" data-act="delcat" title="删除分类">✕</button>' +
        '</span>' +
      '</div>'
    ).join('');
    $('bm-cats').innerHTML = html;

    $('bm-cats').querySelectorAll('.bm-cat-item').forEach((el) => {
      const cid = el.dataset.cid;
      el.onclick = (e) => {
        if (e.target.closest('.bm-cat-ops')) return;
        currentCat = cid;
        renderCats();
        renderSites();
      };
      const rn = el.querySelector('[data-act="rename"]');
      const dc = el.querySelector('[data-act="delcat"]');
      if (rn) rn.onclick = async () => {
        const c = categories.find((x) => x.id === cid);
        const name = prompt('修改分类名称：', c.name);
        if (!name || !name.trim() || name.trim() === c.name) return;
        const r = await api('PUT', '/api/bookmarks/categories/' + cid, { name: name.trim() });
        if (!r.ok) toast(r.error || '重命名失败', true);
        refresh();
      };
      if (dc) dc.onclick = async () => {
        const c = categories.find((x) => x.id === cid);
        const n = sites.filter((s) => s.categoryId === cid).length;
        if (!confirm('确定删除分类「' + c.name + '」？\n该分类下的 ' + n + ' 条网址将一并删除，此操作不可恢复！')) return;
        const r = await api('DELETE', '/api/bookmarks/categories/' + cid);
        if (!r.ok) { toast(r.error || '删除失败', true); return; }
        toast('已删除分类及 ' + r.deletedSites + ' 条网址');
        if (currentCat === cid) currentCat = 'all';
        refresh();
      };
    });
  }

  $('bm-add-cat').onclick = async () => {
    const name = prompt('请输入新分类名称：');
    if (!name || !name.trim()) return;
    const r = await api('POST', '/api/bookmarks/categories', { name: name.trim() });
    if (!r.ok) { toast(r.error || '创建失败', true); return; }
    currentCat = r.category.id;
    refresh();
  };

  /* ---------------- 网址 ---------------- */

  function renderSites() {
    // 1. 获取当前要显示的网址列表
    let list = currentCat === 'all'
      ? [...sites]
      : sites.filter((s) => s.categoryId === currentCat);

    // 2. 根据排序策略进行排序
    if (currentSort === 'category_name') {
      list.sort((a, b) => {
        // 获取分类在 categories 数组中的索引，用来决定分类的先后顺序
        const idxA = categories.findIndex(c => c.id === a.categoryId);
        const idxB = categories.findIndex(c => c.id === b.categoryId);
        
        // 找不到分类的（比如数据异常）排到最后
        const catIdxA = idxA === -1 ? 9999 : idxA;
        const catIdxB = idxB === -1 ? 9999 : idxB;

        if (catIdxA !== catIdxB) {
          return catIdxA - catIdxB; // 分类索引不同，按分类排
        }
        // 分类相同，按名称 A-Z 排
        return (a.name || '').localeCompare(b.name || '', 'zh-CN');
      });
    } else if (currentSort === 'name_asc') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-CN'));
    }

    // 3. 渲染 DOM
    const box = $('bm-sites');
    if (!list.length) {
      box.innerHTML = '<div class="item-empty">' + (currentCat === 'all' ? '暂无网址' : '该分类下暂无网址') + '</div>';
      return;
    }
    box.innerHTML = list.map((s) =>
      '<div class="bm-site" data-id="' + s.id + '">' +
        '<div class="bm-site-name">' + esc(s.name) + '</div>' +
        '<div class="bm-site-desc" title="' + esc(s.url) + '">' + esc(s.desc || s.url) + '</div>' +
        '<div class="bm-site-ops">' +
          '<button class="bm-mini" data-act="up" title="上移">↑</button>' +
          '<button class="bm-mini" data-act="down" title="下移">↓</button>' +
          '<button class="bm-mini" data-act="edit" title="编辑">✎</button>' +
          '<button class="bm-mini" data-act="del" title="删除">✕</button>' +
        '</div>' +
      '</div>'
    ).join('');
    
    box.querySelectorAll('.bm-site').forEach((el) => {
      const id = el.dataset.id;
      const s = sites.find((x) => x.id === id);
      el.onclick = (e) => {
        if (e.target.closest('.bm-site-ops')) return;
        openSite(s);
      };
      el.querySelector('[data-act="up"]').onclick = () => reorder(id, 'up');
      el.querySelector('[data-act="down"]').onclick = () => reorder(id, 'down');
      el.querySelector('[data-act="edit"]').onclick = () => openSiteForm(s);
      el.querySelector('[data-act="del"]').onclick = async () => {
        if (!confirm('确定删除网址「' + s.name + '」？')) return;
        await api('DELETE', '/api/bookmarks/sites?ids=' + id);
        refresh();
      };
    });
  }

  async function reorder(id, dir) {
    await api('POST', '/api/bookmarks/sites/' + id + '/reorder', { direction: dir });
    refresh();
  }

  async function openSite(s) {
    try {
      const r = await api('POST', '/api/bookmarks/open', { url: s.url, browser: currentBrowser });
      if (r.ok) toast(r.executed ? '已打开：' + s.name : '命令已组装（当前平台不打开）');
      else toast(r.error || '打开失败', true);
    } catch (e) {
      toast('请求失败，请确认服务正在运行', true);
    }
  }

  /* ---------------- 网址表单（添加/编辑/移动分类） ---------------- */

  function catOptions(sel) {
    return categories.map((c) =>
      '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>'
    ).join('');
  }

  function openSiteForm(site) {
    editingSiteId = site ? site.id : null;
    $('bm-form-title').textContent = site ? '编辑网址' : '添加网址';
    $('b-name').value = site ? site.name : '';
    $('b-url').value = site ? site.url : '';
    $('b-desc').value = site ? (site.desc || '') : '';
    const cid = site ? site.categoryId : (currentCat === 'all' ? (categories[0] ? categories[0].id : '') : currentCat);
    $('b-cat').innerHTML = catOptions(cid);
    $('bm-form-mask').hidden = false;
    $('b-name').focus();
  }

  $('bm-add-site').onclick = () => {
    if (!categories.length) { toast('请先创建分类', true); return; }
    openSiteForm(null);
  };
  $('bm-form-cancel').onclick = () => { $('bm-form-mask').hidden = true; };
  $('bm-form-mask').addEventListener('click', (e) => {
    if (e.target === $('bm-form-mask')) $('bm-form-mask').hidden = true;
  });

  $('bm-form-save').onclick = async () => {
    const body = {
      name: $('b-name').value,
      url: $('b-url').value,
      desc: $('b-desc').value,
      categoryId: $('b-cat').value,
    };
    if (!body.name.trim() || !body.url.trim()) { toast('名称和网址不能为空', true); return; }
    const r = editingSiteId
      ? await api('PUT', '/api/bookmarks/sites/' + editingSiteId, body)
      : await api('POST', '/api/bookmarks/sites', body);
    if (r.ok) {
      $('bm-form-mask').hidden = true;
      toast('已保存');
      refresh();
    } else {
      toast(r.error || '保存失败', true);
    }
  };

  /* ---------------- 浏览器选择 ---------------- */

  async function loadBrowsers() {
    try {
      const r = await api('GET', '/api/bookmarks/browsers');
      browsers = r.browsers || [];
      renderBrowserSel();
      if (!browsers.length) {
        toast('未检测到已安装浏览器，将使用系统默认打开；可在下拉中「手动指定」浏览器路径');
      }
    } catch (e) { /* 下拉保持系统默认 */ }
  }

  function renderBrowserSel() {
    const isManual = currentBrowser && !browsers.some((b) => b.path === currentBrowser);
    let html = '<option value="">系统默认</option>';
    html += browsers.map((b) =>
      '<option value="' + esc(b.path) + '">' + esc(b.name) + '</option>'
    ).join('');
    if (isManual) {
      html += '<option value="' + esc(currentBrowser) + '">自定义：' + esc(currentBrowser) + '</option>';
    }
    html += '<option value="__manual__">手动指定…</option>';
    $('bm-browser').innerHTML = html;
    $('bm-browser').value = currentBrowser || '';
  }

  $('bm-browser').onchange = () => {
    let v = $('bm-browser').value;
    if (v === '__manual__') {
      const p = prompt('请输入浏览器可执行文件完整路径：\n如 C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', currentBrowser);
      if (!p || !p.trim()) { renderBrowserSel(); return; }
      v = p.trim();
    }
    currentBrowser = v;
    try { localStorage.setItem('tg_browser', v); } catch (e) {}
    renderBrowserSel();
    toast(v ? '已选择指定浏览器' : '已恢复系统默认');
  };

  /* ---------------- 导入可选包 ---------------- */

  $('bm-import').onclick = async () => {
    if (!confirm('将导入 G-K 五类可选网址包（远程与控制/下载工具/爬虫与数据/安全工具/开发工具），已存在的网址会自动跳过。继续？')) return;
    const r = await api('POST', '/api/bookmarks/import-optional');
    if (r.ok) {
      toast('导入完成：新增 ' + r.addedCategories + ' 个分类、' + r.addedSites + ' 条网址');
      refresh();
    } else {
      toast(r.error || '导入失败', true);
    }
  };

  refresh();
  loadBrowsers();
})();