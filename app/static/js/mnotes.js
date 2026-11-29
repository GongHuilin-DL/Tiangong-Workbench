(function () {
  'use strict';
  const { esc, api, toast } = window.TG;
  const $ = (id) => document.getElementById(id);

  let items = [];
  const selected = new Set();
  let currentId = null;
  let saveTimer = null;
  let searchQuery = ''; 
  let sortBy = 'time_desc'; 

  // ================= 分类管理 =================
  const CATS_KEY = 'tg_mnotes_categories';
  const NOTE_MAP_KEY = 'tg_mnotes_note_map'; 
  
  let categories = [];
  let noteCategoryMap = {}; 
  let currentCategory = 'all';

  function initCategories() {
    let savedCats = null;
    try { savedCats = JSON.parse(localStorage.getItem(CATS_KEY)); } catch (e) {}
    
    if (!savedCats || !Array.isArray(savedCats)) {
      savedCats = [
        { id: 'all', name: '全部笔记' },
        { id: 'uncategorized', name: '未分类' }
      ];
      localStorage.setItem(CATS_KEY, JSON.stringify(savedCats));
    }
    categories = savedCats;

    try { noteCategoryMap = JSON.parse(localStorage.getItem(NOTE_MAP_KEY)) || {}; } catch (e) { noteCategoryMap = {}; }
    
    const currentNoteIds = items.map(i => i.id);
    let mapChanged = false;
    Object.keys(noteCategoryMap).forEach(id => {
      if (!currentNoteIds.includes(id)) {
        delete noteCategoryMap[id];
        mapChanged = true;
      }
    });
    if (mapChanged) localStorage.setItem(NOTE_MAP_KEY, JSON.stringify(noteCategoryMap));
  }

  function getNoteCategory(noteId) {
    return noteCategoryMap[noteId] || 'uncategorized';
  }

  function renderCategories() {
    const box = $('mn-cats');
    if (!box) return;

    box.innerHTML = categories.map(cat => {
      let count = 0;
      if (cat.id === 'all') {
        count = items.length;
      } else {
        count = items.filter(n => getNoteCategory(n.id) === cat.id).length;
      }

      const isCustom = cat.id !== 'all' && cat.id !== 'uncategorized';
      
      return `<div class="mn-cat-item ${currentCategory === cat.id ? 'active' : ''}" data-id="${cat.id}">
        <span class="mn-cat-name">${esc(cat.name)}</span>
        <span class="mn-cat-count">${count}</span>
        ${isCustom ? `
          <div class="mn-cat-actions" style="display:none; align-items:center; gap:2px; margin-left:4px;">
            <span class="mn-cat-edit" title="重命名" style="color: var(--primary); cursor: pointer; padding: 0 4px; font-size: 1.1em;">✎</span>
            <span class="mn-cat-del" title="删除分类" style="color: var(--danger); cursor: pointer; padding: 0 4px;">✕</span>
          </div>
        ` : ''}
      </div>`;
    }).join('');

    box.querySelectorAll('.mn-cat-item').forEach(el => {
      const id = el.dataset.id;
      const isCustom = id !== 'all' && id !== 'uncategorized';
      const cat = categories.find(c => c.id === id);

      el.onclick = (e) => {
        if (e.target.closest('.mn-cat-actions')) return; 
        currentCategory = id;
        
        const searchInput = $('mn-search');
        if (searchInput && searchInput.value) {
          searchInput.value = '';
          searchQuery = '';
        }
        
        renderCategories();
        renderList();
      };

      if (isCustom) {
        const actionsBox = el.querySelector('.mn-cat-actions');
        const editBtn = el.querySelector('.mn-cat-edit');
        const delBtn = el.querySelector('.mn-cat-del');
        
        el.onmouseenter = () => { 
          actionsBox.style.display = 'flex'; 
          const countSpan = el.querySelector('.mn-cat-count');
          if (countSpan) countSpan.style.display = 'none';
        };
        el.onmouseleave = () => { 
          actionsBox.style.display = 'none'; 
          const countSpan = el.querySelector('.mn-cat-count');
          if (countSpan) countSpan.style.display = 'inline-block';
        };

        delBtn.onclick = (e) => {
          e.stopPropagation();
          if (!confirm(`确定删除分类「${cat.name}」吗？\n该分类下的笔记将自动移入「未分类」。`)) return;
          categories = categories.filter(c => c.id !== id);
          localStorage.setItem(CATS_KEY, JSON.stringify(categories));
          
          Object.keys(noteCategoryMap).forEach(noteId => {
            if (noteCategoryMap[noteId] === id) noteCategoryMap[noteId] = 'uncategorized';
          });
          localStorage.setItem(NOTE_MAP_KEY, JSON.stringify(noteCategoryMap));

          if (currentCategory === id) currentCategory = 'all';
          renderCategories();
          renderList();
          if (currentId) updateCatSelect(getNoteCategory(currentId));
        };

        editBtn.onclick = (e) => {
          e.stopPropagation();
          const nameSpan = el.querySelector('.mn-cat-name');
          
          const input = document.createElement('input');
          input.type = 'text';
          input.value = cat.name;
          input.className = 'mn-cat-input';
          input.style.cssText = 'flex:1; width: 100%; background: var(--bg); border: 1px solid var(--primary); color: var(--text); font-size: 0.88em; padding: 2px 4px; border-radius: 4px; outline: none; font-family: inherit;';
          
          nameSpan.replaceWith(input);
          input.focus();
          input.select();

          let isFinished = false;

          const finishEdit = () => {
            if (isFinished) return;
            isFinished = true;
            
            const newName = input.value.trim();
            
            if (!newName || newName === cat.name) {
              renderCategories();
              return;
            }

            const isDuplicate = categories.some(c => c.id !== cat.id && c.name === newName);
            if (isDuplicate) {
              toast('该分类名称已存在，请换一个', true);
              renderCategories(); 
              return;
            }

            cat.name = newName;
            localStorage.setItem(CATS_KEY, JSON.stringify(categories));
            renderCategories();
            toast('重命名成功');
            
            if (catSelect && catSelect.value === cat.id) {
              updateCatSelect(cat.id);
            }
          };

          input.onblur = finishEdit;
          input.onkeydown = (evt) => {
            if (evt.key === 'Enter') {
              evt.preventDefault();
              input.blur(); 
            } else if (evt.key === 'Escape') {
              evt.preventDefault();
              isFinished = true; 
              renderCategories();
            }
          };
        };
      }
    });
  }

  if ($('mn-add-cat')) {
    $('mn-add-cat').onclick = () => {
      const name = prompt('请输入新分类名称：');
      if (name && name.trim()) {
        const trimmedName = name.trim();
        if (categories.some(c => c.name === trimmedName)) {
          toast('该分类名称已存在，请换一个', true);
          return;
        }

        const newCat = { id: 'cat_' + Date.now(), name: trimmedName };
        categories.push(newCat);
        localStorage.setItem(CATS_KEY, JSON.stringify(categories));
        renderCategories();
        toast('分类创建成功');
      }
    };
  }

  let catSelect = $('mn-cat-select');
  if (!catSelect) {
    const toolbar = document.querySelector('#mnotes-card .mn-toolbar');
    if (toolbar) {
      catSelect = document.createElement('select');
      catSelect.id = 'mn-cat-select';
      catSelect.className = 'cmd-btn';
      catSelect.style.cssText = 'margin-left: auto; padding: 4px 8px; border-radius: 4px; font-size: 0.85em; max-width: 150px;';
      toolbar.appendChild(catSelect);
      
      catSelect.onchange = () => {
        if (!currentId) return;
        const newCatId = catSelect.value;
        noteCategoryMap[currentId] = newCatId;
        localStorage.setItem(NOTE_MAP_KEY, JSON.stringify(noteCategoryMap));
        
        renderCategories(); 
        renderList();       
        toast('已移动至新分类');
      };
    }
  }

  function updateCatSelect(selectedCatId) {
    if (!catSelect) return;
    catSelect.innerHTML = categories
      .filter(c => c.id !== 'all')
      .map(c => `<option value="${c.id}" ${c.id === selectedCatId ? 'selected' : ''}>${esc(c.name)}</option>`)
      .join('');
  }

  // ================= 动态注入搜索框与排序控件 =================
  let searchInput = $('mn-search');
  if (!searchInput) {
    const listBox = $('mn-list');
    if (listBox) {
      const controlsBox = document.createElement('div');
      controlsBox.style.cssText = 'display: flex; gap: 6px; margin: 4px 0 8px 0;';

      searchInput = document.createElement('input');
      searchInput.id = 'mn-search';
      searchInput.type = 'text';
      searchInput.placeholder = '🔍 搜索 (Esc 清空)';
      searchInput.style.cssText = 'flex: 1; min-width: 0; padding: 6px 10px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 0.85em; outline: none; transition: border-color 0.2s;';
      
      searchInput.oninput = (e) => {
        searchQuery = e.target.value;
        renderList();
      };
      searchInput.onfocus = () => searchInput.style.borderColor = 'var(--primary)';
      searchInput.onblur = () => searchInput.style.borderColor = 'var(--border)';
      searchInput.onkeydown = (e) => {
        if (e.key === 'Escape') {
          searchInput.value = '';
          searchQuery = '';
          renderList();
        }
      };

      const sortSelect = document.createElement('select');
      sortSelect.id = 'mn-sort-select';
      sortSelect.title = '排序方式';
      sortSelect.style.cssText = 'padding: 0 6px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 0.85em; outline: none; cursor: pointer;';
      sortSelect.innerHTML = `
        <option value="time_desc">🕒 最新</option>
        <option value="title_asc">🔤 A-Z</option>
        <option value="title_desc">🔤 Z-A</option>
      `;
      
      sortSelect.onchange = (e) => {
        sortBy = e.target.value;
        renderList();
      };

      controlsBox.appendChild(searchInput);
      controlsBox.appendChild(sortSelect);
      listBox.parentNode.insertBefore(controlsBox, listBox);
    }
  }

  async function refresh() {
    try {
      const r = await api('GET', '/api/mnotes');
      items = r.mnotes || [];
    } catch (e) {
      items = [];
    }
    initCategories();
    renderCategories();
    renderList();
  }

  function renderList() {
    const box = $('mn-list');
    
    let displayItems = items;
    
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      displayItems = items.filter(n => {
        const titleMatch = (n.title || '').toLowerCase().includes(q);
        const contentMatch = (n.content || '').toLowerCase().includes(q);
        return titleMatch || contentMatch;
      });
    } else {
      if (currentCategory === 'uncategorized') {
        displayItems = items.filter(n => getNoteCategory(n.id) === 'uncategorized');
      } else if (currentCategory !== 'all') {
        displayItems = items.filter(n => getNoteCategory(n.id) === currentCategory);
      }
    }

    displayItems.sort((a, b) => {
      if (sortBy === 'title_asc') {
        return (a.title || '无标题').localeCompare(b.title || '无标题', 'zh-CN');
      } else if (sortBy === 'title_desc') {
        return (b.title || '无标题').localeCompare(a.title || '无标题', 'zh-CN');
      } else {
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
    });

    if (!displayItems.length) {
      box.innerHTML = `<div class="item-empty">${searchQuery ? '没有找到匹配的笔记' : '该分类下还没有笔记'}</div>`;
    } else {
      box.innerHTML = displayItems.map((it) =>
        '<div class="mn-item' + (it.id === currentId ? ' active' : '') + (selected.has(it.id) ? ' selected' : '') + '" data-id="' + it.id + '">' +
          '<label class="item-check"><input type="checkbox" ' + (selected.has(it.id) ? 'checked' : '') + '></label>' +
          '<div class="mn-item-info">' +
            '<div class="mn-item-title">' + esc(it.title || '无标题') + '</div>' +
            '<div class="mn-item-time">' + esc(it.updatedAt || it.createdAt || '') + '</div>' +
          '</div>' +
        '</div>'
      ).join('');
    }
    
    box.querySelectorAll('.mn-item').forEach((el) => {
      const id = el.dataset.id;
      el.querySelector('.item-check input').onchange = (e) => {
        if (e.target.checked) selected.add(id); else selected.delete(id);
        renderList();
      };
      el.onclick = (e) => {
        if (e.target.closest('.item-check')) return;
        loadNote(id);
      };
    });
    
    $('mn-del-sel').textContent = selected.size ? '删除选中(' + selected.size + ')' : '删除选中';
    $('mn-del-sel').disabled = !selected.size;
    $('mn-del-all').disabled = !items.length;
  }

  function loadNote(id) {
    const it = items.find((x) => x.id === id);
    if (!it) return;
    currentId = id;
    $('mn-title').value = it.title || '';
    $('mn-editor').value = it.content || '';
    
    updateCatSelect(getNoteCategory(currentId));

    $('mn-status').textContent = '已加载';
    renderPreview();
    renderList();
  }

  function newNote() {
    currentId = null;
    $('mn-title').value = '';
    $('mn-editor').value = '';
    
    const defaultCat = (currentCategory !== 'all' && currentCategory !== 'uncategorized') 
                       ? currentCategory : 'uncategorized';
    updateCatSelect(defaultCat);

    $('mn-status').textContent = '新笔记（未保存）';
    renderPreview();
    renderList();
    $('mn-title').focus();
  }

  // ==========================================
  // 【核心更新：引入 Mermaid 渲染支持】
  // ==========================================
  function renderPreview() {
    if (typeof marked === 'undefined') {
      $('mn-preview').innerHTML =
        '<p>Markdown 渲染库未加载。请检查网络或本地文件。</p>';
      return;
    }
    const src = $('mn-editor').value;
    const previewEl = $('mn-preview');
    
    // 1. 先解析 Markdown
    previewEl.innerHTML = marked.parse(src || '*空空如也，开始书写吧…*');

    // 2. 渲染 Mermaid 图表
    if (typeof mermaid !== 'undefined') {
      // 配置深色主题以匹配 UI
      mermaid.initialize({ 
        startOnLoad: false, 
        theme: 'dark',
        securityLevel: 'loose' 
      });

      // 查找所有 mermaid 代码块
      const mermaidBlocks = previewEl.querySelectorAll('pre code.language-mermaid');
      mermaidBlocks.forEach((block, index) => {
        const code = block.textContent;
        const pre = block.parentElement;
        
        // 创建一个新的容器用于放置渲染后的 SVG
        const wrapper = document.createElement('div');
        wrapper.className = 'mermaid-wrapper';
        wrapper.style.cssText = 'text-align: center; background: var(--surface); padding: 12px; border-radius: 8px; margin: 12px 0; overflow-x: auto;';
        
        // 使用随机 ID 避免冲突
        const id = 'mermaid-svg-' + Math.random().toString(36).substr(2, 9);
        
        // 替换原来的 pre 标签
        pre.parentNode.replaceChild(wrapper, pre);
        
        try {
          // Mermaid v10+ 使用异步渲染
          mermaid.render(id, code).then((result) => {
            wrapper.innerHTML = result.svg;
          }).catch((err) => {
            console.error('Mermaid 渲染失败:', err);
            wrapper.innerHTML = `<div style="color:var(--danger); font-size:0.85em; font-family:monospace; text-align:left;">Mermaid 语法错误: <br>${esc(err.message || err.str)}</div>`;
          });
        } catch (err) {
          wrapper.innerHTML = `<div style="color:var(--danger); font-size:0.85em;">Mermaid 渲染异常: ${esc(err.message)}</div>`;
        }
      });
    }

    // 3. 渲染 KaTeX 数学公式
    if (typeof renderMathInElement !== 'undefined') {
      try {
        renderMathInElement(previewEl, {
          delimiters: [
            {left: '$$', right: '$$', display: true},
            {left: '$', right: '$', display: false},
            {left: '\\(', right: '\\)', display: false},
            {left: '\\[', right: '\\]', display: true}
          ],
          throwOnError: false
        });
      } catch (e) {
        console.error('KaTeX 渲染失败:', e);
      }
    }
  }

  function scheduleSave() {
    $('mn-status').textContent = '未保存…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveCurrent, 800);
  }

  async function saveCurrent() {
    const title = $('mn-title').value.trim();
    const content = $('mn-editor').value;
    
    let catId = catSelect ? catSelect.value : 'uncategorized';

    if (!title && !content.trim()) {
      $('mn-status').textContent = '空笔记不会保存';
      return;
    }
    
    const body = { 
      title: title || '无标题', 
      content: content,
      categoryId: catId 
    };
    
    let r;
    if (currentId) {
      r = await api('PUT', '/api/mnotes/' + currentId, body);
    } else {
      r = await api('POST', '/api/mnotes', body);
      if (r.ok) currentId = r.mnote.id;
    }
    
    if (r.ok) {
      noteCategoryMap[currentId] = catId;
      localStorage.setItem(NOTE_MAP_KEY, JSON.stringify(noteCategoryMap));

      $('mn-status').textContent = '已保存 ' + new Date().toLocaleTimeString();
      await refresh(); 
    } else {
      $('mn-status').textContent = '保存失败';
      toast(r.error || '保存失败', true);
    }
  }

  document.querySelectorAll('#mnotes-card [data-view]').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('#mnotes-card [data-view]').forEach((x) => x.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.view;
      $('mn-areas').className = 'mn-areas view-' + mode;
      renderPreview();
    };
  });

  $('mn-editor').oninput = () => {
    renderPreview();
    scheduleSave();
  };
  $('mn-title').oninput = scheduleSave;

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' &&
        document.activeElement && $('mnotes-card').contains(document.activeElement)) {
      e.preventDefault();
      clearTimeout(saveTimer);
      saveCurrent();
    }
  });

  $('mn-new').onclick = newNote;

  $('mn-del-sel').onclick = async () => {
    if (!selected.size) return;
    if (!confirm('确定删除选中的 ' + selected.size + ' 篇笔记？')) return;
    await api('DELETE', '/api/mnotes?ids=' + Array.from(selected).join(','));
    if (selected.has(currentId)) newNote();
    selected.clear();
    refresh();
  };

  $('mn-del-all').onclick = async () => {
    if (!items.length) return;
    if (!confirm('确定删除全部 ' + items.length + ' 篇笔记？此操作不可恢复！')) return;
    await api('DELETE', '/api/mnotes?all=true');
    selected.clear();
    newNote();
    refresh();
  };

  refresh();
})();