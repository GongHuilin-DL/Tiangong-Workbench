(function () {
  'use strict';
  const { esc, api, toast } = window.TG;
  const $ = (id) => document.getElementById(id);

  const STATUS = ['todo', 'doing', 'done'];
  const STATUS_LABEL = { todo: '待办', doing: '进行中', done: '已完成' };
  let notes = [];
  let view = 'today';
  let historyDate = '';
  let searchMode = false;

  // 【新增：记录三列独立的排序状态】
  let sortStates = {
    todo: 'default',
    doing: 'default',
    done: 'default'
  };

  // 修改为真实的笔记模块 ID
  const EDITOR_INPUT_ID = 'mn-editor'; 
  const PREVIEW_CONTAINER_ID = 'mn-preview';

  function today() { return new Date().toISOString().slice(0, 10); }

  async function refresh() {
    if (view === 'today') {
      const r = await api('GET', '/api/notes');
      notes = r.notes || [];
      renderBoard();
    }
  }

  // 【新增：动态注入排序下拉框】
  function initSortControls() {
    STATUS.forEach(s => {
      const head = document.querySelector(`.note-col-head.${s}`);
      if (head && !head.querySelector('.note-sort-sel')) {
        const sel = document.createElement('select');
        sel.className = 'note-sort-sel';
        // 样式尽量小巧，融入现有 UI
        sel.style.cssText = 'margin-left: auto; margin-right: 8px; padding: 2px 4px; border-radius: 4px; border: 1px solid var(--border); background: var(--surface); color: var(--textSecondary); font-size: 0.75em; outline: none; cursor: pointer;';
        sel.innerHTML = `
          <option value="default">默认</option>
          <option value="content_asc">A-Z</option>
          <option value="content_desc">Z-A</option>
        `;
        sel.value = sortStates[s];
        
        sel.onchange = (e) => {
          sortStates[s] = e.target.value;
          renderBoard(); // 切换后立刻重新渲染对应列
        };

        // 插入到数字统计的前面
        const countEl = head.querySelector(`.note-count`);
        if (countEl) {
          head.insertBefore(sel, countEl);
        } else {
          head.appendChild(sel);
        }
      }
    });
  }

  function renderBoard() {
    const cols = { todo: [], doing: [], done: [] };
    notes.forEach((n) => { (cols[n.status] || cols.todo).push(n); });
    
    STATUS.forEach((s) => {
      // 【核心修改：根据当前列的排序状态进行数据排序】
      if (sortStates[s] === 'content_asc') {
        cols[s].sort((a, b) => (a.content || '').localeCompare(b.content || '', 'zh-CN'));
      } else if (sortStates[s] === 'content_desc') {
        cols[s].sort((a, b) => (b.content || '').localeCompare(a.content || '', 'zh-CN'));
      }

      $(s + '-count').textContent = cols[s].length;
      const box = $(s + '-list');
      box.innerHTML = cols[s].length
        ? cols[s].map(noteRow).join('')
        : '<div class="note-empty">暂无事项</div>';
    });
    
    initSortControls(); // 确保控件存在
    bindBoard();
  }

  function noteRow(n) {
    return '<div class="note-item" data-id="' + n.id + '">' +
      '<div class="note-content" title="双击编辑">' + esc(n.content) + '</div>' +
      '<div class="note-ops">' +
        '<button class="note-nav" data-dir="-1" title="上一状态">◀</button>' +
        '<button class="note-nav" data-dir="1" title="下一状态">▶</button>' +
        '<button class="note-del" title="删除">✕</button>' +
      '</div></div>';
  }

  function bindBoard() {
    document.querySelectorAll('#note-today-view .note-item').forEach((el) => {
      const id = el.dataset.id;
      const n = notes.find((x) => x.id === id);
      el.querySelectorAll('.note-nav').forEach((b) => {
        b.onclick = async () => {
          const dir = parseInt(b.dataset.dir, 10);
          const idx = STATUS.indexOf(n.status);
          const next = STATUS[(idx + dir + STATUS.length) % STATUS.length];
          await api('PUT', '/api/notes/' + id, { status: next });
          refresh();
        };
      });
      el.querySelector('.note-del').onclick = async () => {
        if (!confirm('确定删除该事项？')) return;
        await api('DELETE', '/api/notes?ids=' + id);
        refresh();
      };
      el.querySelector('.note-content').ondblclick = function () {
        startEdit(this, n);
      };
    });
  }

  function startEdit(contentEl, n) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = n.content;
    input.className = 'note-edit-input';
    contentEl.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = async (save) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (save && v && v !== n.content) {
        await api('PUT', '/api/notes/' + n.id, { content: v });
      }
      refresh();
    };
    input.onblur = () => finish(true);
    input.onkeydown = (e) => {
      if (e.key === 'Enter') finish(true);
      if (e.key === 'Escape') finish(false);
    };
  }

  async function addNote() {
    const v = $('note-input').value.trim();
    if (!v) { toast('请输入事项内容', true); return; }
    const r = await api('POST', '/api/notes', { content: v });
    if (r.ok) {
      $('note-input').value = '';
      refresh();
    } else {
      toast(r.error || '添加失败', true);
    }
  }
  if($('note-add')) $('note-add').onclick = addNote;
  if($('note-input')) $('note-input').onkeydown = (e) => { if (e.key === 'Enter') addNote(); };

  document.querySelectorAll('.note-tab').forEach((t) => {
    // 防止污染 mnotes 的 tab 切换，这里只处理便签的 tab
    if (!t.closest('#page-notes')) return; 
    t.onclick = () => {
      document.querySelectorAll('.note-tab').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      view = t.dataset.view;
      $('note-today-view').hidden = view !== 'today';
      $('note-history-view').hidden = view !== 'history';
      if (view === 'history') loadDates();
      else refresh();
    };
  });

  async function loadDates() {
    const r = await api('GET', '/api/notes/dates');
    const dates = r.dates || [];
    const sel = $('note-date-sel');
    sel.innerHTML = dates.map((d) =>
      '<option value="' + d + '">' + d + (d === today() ? '（今天）' : '') + '</option>'
    ).join('');
    if (!dates.length) {
      $('note-history-list').innerHTML = '<div class="note-empty">还没有任何历史记录</div>';
      $('note-del-day').disabled = true;
      return;
    }
    if (!historyDate || !dates.includes(historyDate)) historyDate = dates[0];
    sel.value = historyDate;
    loadDay(historyDate);
  }

  async function loadDay(d) {
    historyDate = d;
    searchMode = false;
    const r = await api('GET', '/api/notes?date=' + d);
    renderHistoryList(r.notes || []);
    $('note-del-day').disabled = !(r.notes || []).length;
  }

  function renderHistoryList(items) {
    const box = $('note-history-list');
    if (!items.length) {
      box.innerHTML = '<div class="note-empty">' + (searchMode ? '没有匹配的事项' : '该日暂无事项') + '</div>';
      return;
    }
    box.innerHTML = items.map((n) =>
      '<div class="note-hist-item">' +
        '<span class="note-badge ' + n.status + '">' + STATUS_LABEL[n.status] + '</span>' +
        (searchMode ? '<span class="note-hist-date">' + n.date + '</span>' : '') +
        '<span class="note-hist-content">' + esc(n.content) + '</span>' +
        '<button class="note-del" data-id="' + n.id + '" title="删除">✕</button>' +
      '</div>'
    ).join('');
    box.querySelectorAll('.note-del').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('确定删除该事项？')) return;
        await api('DELETE', '/api/notes?ids=' + b.dataset.id);
        if (searchMode) { doSearch(); } else { loadDay(historyDate); }
        loadDates();
      };
    });
  }

  if($('note-date-sel')) $('note-date-sel').onchange = (e) => loadDay(e.target.value);

  async function doSearch() {
    const kw = $('note-search').value.trim();
    if (!kw) { toast('请输入关键词', true); return; }
    searchMode = true;
    const r = await api('GET', '/api/notes/search?keyword=' + encodeURIComponent(kw));
    renderHistoryList(r.notes || []);
    $('note-del-day').disabled = true;
  }
  if($('note-search-btn')) $('note-search-btn').onclick = doSearch;
  if($('note-search')) $('note-search').onkeydown = (e) => { if (e.key === 'Enter') doSearch(); };

  if($('note-del-day')) $('note-del-day').onclick = async () => {
    if (!historyDate || searchMode) return;
    if (!confirm('确定删除 ' + historyDate + ' 的全部事项？此操作不可恢复！')) return;
    await api('DELETE', '/api/notes?date=' + historyDate + '&all=true');
    toast('已删除该日全部事项');
    historyDate = '';
    loadDates();
  };

  // ==========================================
  // 核心：代码块高亮 & 复制功能
  // ==========================================
  function formatCodeBlocks(container) {
    if (!container) return;
    if (typeof hljs !== 'undefined') {
      const unhighlightedCodes = container.querySelectorAll('pre code:not(.hljs)');
      unhighlightedCodes.forEach((code) => { hljs.highlightElement(code); });
    }
    const pres = container.querySelectorAll('pre:not(.copy-processed)');
    pres.forEach((pre) => {
      pre.classList.add('copy-processed');
      if (pre.parentElement && pre.parentElement.classList.contains('code-block-wrapper')) return;
      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';
      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);
      const btn = document.createElement('button');
      btn.className = 'copy-code-btn';
      btn.textContent = '复制';
      btn.onclick = async (e) => {
        e.preventDefault(); e.stopPropagation();
        const codeEl = pre.querySelector('code');
        const text = codeEl ? (codeEl.textContent || codeEl.innerText) : pre.textContent;
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
          } else {
            const textarea = document.createElement('textarea');
            textarea.value = text; textarea.style.position = 'fixed'; textarea.style.opacity = '0';
            document.body.appendChild(textarea); textarea.select(); document.execCommand('copy');
            document.body.removeChild(textarea);
          }
          btn.textContent = '已复制!'; btn.classList.add('copied');
          setTimeout(() => { btn.textContent = '复制'; btn.classList.remove('copied'); }, 2000);
        } catch (err) { console.error(err); toast('复制失败', true); }
      };
      wrapper.appendChild(btn);
    });
  }

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE && (node.tagName === 'PRE' || node.querySelector('pre'))) {
            formatCodeBlocks(node.parentElement || document.body);
          }
        });
      }
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // ==========================================
  // 新增：导出 PDF 功能
  // ==========================================
  async function exportPDF() {
    const editor = $(EDITOR_INPUT_ID);
    const markdownText = editor ? editor.value.trim() : '';

    if (!markdownText) {
      toast('内容为空，无法导出 PDF', true);
      return;
    }

    const btn = $('mn-export-pdf');
    if (!btn) return;
    const originalBtnText = btn.textContent;
    btn.textContent = '生成中...';
    btn.disabled = true;

    // 解析 Markdown
    let renderedHtml = '';
    try {
      renderedHtml = (typeof marked !== 'undefined') ? marked.parse(markdownText) : window.TG.renderMarkdown(markdownText);
    } catch (e) {
      toast('Markdown 解析失败', true);
      btn.textContent = originalBtnText;
      btn.disabled = false;
      return;
    }

    // 1. 构建一个绝对隔离的容器
    const container = document.createElement('div');
    container.style.cssText = 'position:absolute;top:0;left:0;width:800px;background:#ffffff;color:#333333;padding:40px;box-sizing:border-box;z-index:2147483647;';
    container.innerHTML = `<div class="pdf-content">${renderedHtml}</div>`;

    // 2. 注入优先级最高的样式，强制白纸黑字
    const style = document.createElement('style');
    style.innerHTML = `
      .pdf-content { color: #333 !important; background: #fff !important; font-family: sans-serif; line-height: 1.6; }
      .pdf-content * { color: #333 !important; background-color: transparent !important; }
      .pdf-content pre { background: #f6f8fa !important; padding: 15px; border-radius: 5px; overflow-x: auto; border: 1px solid #eee !important; }
      .pdf-content pre code { color: #24292e !important; background: transparent !important; font-family: monospace; }
      .pdf-content h1, .pdf-content h2, .pdf-content h3 { color: #000 !important; }
      .pdf-content table { border-collapse: collapse; width: 100%; }
      .pdf-content th, .pdf-content td { border: 1px solid #ccc !important; padding: 8px; }
    `;
    container.appendChild(style);

    document.body.appendChild(container);

    // 处理高亮并移除复制按钮
    formatCodeBlocks(container);
    container.querySelectorAll('.copy-code-btn').forEach(b => b.remove());

    // 延迟等待渲染和字体加载
    await new Promise(r => setTimeout(r, 500));

    // 3. 使用 html2pdf
    const opt = {
      margin:       0,
      filename:     '天工台笔记_' + new Date().getTime() + '.pdf',
      image:        { type: 'jpeg', quality: 0.95 },
      html2canvas:  { 
        scale: 2,
        useCORS: true, 
        backgroundColor: '#ffffff',
        width: 800,
        height: container.offsetHeight
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    try {
      await html2pdf().set(opt).from(container).save();
      toast('PDF 导出成功');
    } catch (err) {
      console.error('PDF 导出失败:', err);
      alert('PDF 导出失败！\n可能是内容过长超出了浏览器 Canvas 限制，或者浏览器内存不足。\n详细错误请按 F12 查看控制台。');
      toast('PDF 导出失败', true);
    } finally {
      // 4. 清理现场
      document.body.removeChild(container);
      btn.textContent = originalBtnText;
      btn.disabled = false;
    }
  }
  
  // 绑定导出按钮
  if ($('mn-export-pdf')) {
    $('mn-export-pdf').onclick = exportPDF;
  }

  refresh();
})();