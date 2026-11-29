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

  function today() { return new Date().toISOString().slice(0, 10); }

  async function refresh() {
    if (view === 'today') {
      const r = await api('GET', '/api/notes');
      notes = r.notes || [];
      renderBoard();
    }
  }

  function renderBoard() {
    const cols = { todo: [], doing: [], done: [] };
    notes.forEach((n) => { (cols[n.status] || cols.todo).push(n); });
    STATUS.forEach((s) => {
      $(s + '-count').textContent = cols[s].length;
      const box = $(s + '-list');
      box.innerHTML = cols[s].length
        ? cols[s].map(noteRow).join('')
        : '<div class="note-empty">暂无事项</div>';
    });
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
  $('note-add').onclick = addNote;
  $('note-input').onkeydown = (e) => { if (e.key === 'Enter') addNote(); };

  document.querySelectorAll('.note-tab').forEach((t) => {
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

  $('note-date-sel').onchange = (e) => loadDay(e.target.value);

  async function doSearch() {
    const kw = $('note-search').value.trim();
    if (!kw) { toast('请输入关键词', true); return; }
    searchMode = true;
    const r = await api('GET', '/api/notes/search?keyword=' + encodeURIComponent(kw));
    renderHistoryList(r.notes || []);
    $('note-del-day').disabled = true;
  }
  $('note-search-btn').onclick = doSearch;
  $('note-search').onkeydown = (e) => { if (e.key === 'Enter') doSearch(); };

  $('note-del-day').onclick = async () => {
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

  /**
   * 格式化代码块 (语法高亮 + 复制按钮)
   * @param {HTMLElement} container 
   */
  function formatCodeBlocks(container) {
    if (!container) return;
    
    // 1. 先执行语法高亮 (查找所有未被高亮的 code 标签)
    if (typeof hljs !== 'undefined') {
      const unhighlightedCodes = container.querySelectorAll('pre code:not(.hljs)');
      unhighlightedCodes.forEach((code) => {
        hljs.highlightElement(code);
      });
    }

    // 2. 再添加复制按钮 (查找所有未被包裹的 pre 标签)
    const pres = container.querySelectorAll('pre:not(.copy-processed)');
    
    pres.forEach((pre) => {
      pre.classList.add('copy-processed'); // 打上标记防止重复处理
      
      if (pre.parentElement && pre.parentElement.classList.contains('code-block-wrapper')) return;

      const wrapper = document.createElement('div');
      wrapper.className = 'code-block-wrapper';
      
      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);
      
      const btn = document.createElement('button');
      btn.className = 'copy-code-btn';
      btn.textContent = '复制';
      
      btn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const codeEl = pre.querySelector('code');
        // textContent 会自动忽略高亮生成的 span 标签，获取纯文本
        const text = codeEl ? (codeEl.textContent || codeEl.innerText) : pre.textContent;
        
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
          } else {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
          }
          
          btn.textContent = '已复制!';
          btn.classList.add('copied');
          setTimeout(() => {
            btn.textContent = '复制';
            btn.classList.remove('copied');
          }, 2000);
        } catch (err) {
          console.error('复制失败:', err);
          toast('复制失败，请手动选择复制', true);
        }
      };
      
      wrapper.appendChild(btn);
    });
  }

  // 使用 MutationObserver 监听 DOM 树变化
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            // 如果新增节点包含 pre 标签，则处理
            if (node.tagName === 'PRE' || node.querySelector('pre')) {
              formatCodeBlocks(node.parentElement || document.body);
            }
          }
        });
      }
    });
  });

  // 开始观察
  observer.observe(document.body, { childList: true, subtree: true });

  // 初始化时执行一次
  formatCodeBlocks(document.body);

  // ==========================================

  refresh();
})();