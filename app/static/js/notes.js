(function () {
  'use strict';
  const { esc, api, toast } = window.TG;
  const $ = (id) => document.getElementById(id);

  // ===== 基础常量定义 =====
  const EDITOR_INPUT_ID = 'mn-editor'; 
  const PREVIEW_CONTAINER_ID = 'mn-preview';

  const STATUS = ['todo', 'doing', 'done'];
  const STATUS_LABEL = { todo: '待办', doing: '进行中', done: '已完成' };
  
  let notes = [];
  let view = 'today';
  let historyDate = '';
  let searchMode = false;

  // 记录三列独立的排序状态
  let sortStates = {
    todo: 'default',
    doing: 'default',
    done: 'default'
  };

  function today() { return new Date().toISOString().slice(0, 10); }

  // ==========================================
  // 1. 便签模块逻辑
  // ==========================================
  async function refresh() {
    if (view === 'today') {
      const r = await api('GET', '/api/notes');
      notes = r.notes || [];
      renderBoard();
    }
  }

  function initSortControls() {
    STATUS.forEach(s => {
      const head = document.querySelector(`.note-col-head.${s}`);
      if (head && !head.querySelector('.note-sort-sel')) {
        const sel = document.createElement('select');
        sel.className = 'note-sort-sel';
        sel.style.cssText = 'margin-left: auto; margin-right: 8px; padding: 2px 4px; border-radius: 4px; border: 1px solid var(--border); background: var(--surface); color: var(--textSecondary); font-size: 0.75em; outline: none; cursor: pointer;';
        sel.innerHTML = `
          <option value="default">默认</option>
          <option value="content_asc">A-Z</option>
          <option value="content_desc">Z-A</option>
        `;
        sel.value = sortStates[s];
        
        sel.onchange = (e) => {
          sortStates[s] = e.target.value;
          renderBoard();
        };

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
    
    initSortControls(); 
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
  // 2. 代码块高亮 & 复制功能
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


  // =====================================================================
  // 3. PDF 导出模块 V2 (深度修复样式版)
  // =====================================================================
  const PDF_CDN = {
    html2canvas: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js'
  };

  const pdfScriptPromises = new Map();

  function pdfSleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
  function pdfNextFrame() { return new Promise(resolve => { requestAnimationFrame(() => resolve()); }); }

  function pdfResolveJsPDF() {
    if (window.jspdf && typeof window.jspdf.jsPDF === 'function') return window.jspdf.jsPDF;
    if (typeof window.jsPDF === 'function') return window.jsPDF;
    if (typeof window.jspdf === 'function') return window.jspdf;
    return null;
  }

  async function pdfLoadScriptOnce(url, isLoaded) {
    if (isLoaded()) return;
    if (pdfScriptPromises.has(url)) return pdfScriptPromises.get(url);

    const task = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = () => { if (isLoaded()) resolve(); else reject(new Error('脚本已加载，但没有找到预期组件：' + url)); };
      script.onerror = () => { script.remove(); reject(new Error('组件加载失败：' + url)); };
      document.head.appendChild(script);
    });

    pdfScriptPromises.set(url, task);
    try { await task; } catch (err) { pdfScriptPromises.delete(url); throw err; }
  }

  function pdfGetPreviewSnapshot() {
    const preview = $(PREVIEW_CONTAINER_ID);
    if (!preview) return null;

    const source = preview.querySelector('.markdown-body, .markdown-content, .markdown-preview-content, .prose') || preview;
    const clone = source.cloneNode(true);

    clone.querySelectorAll('.copy-code-btn, button, .preview-toolbar, .markdown-toolbar, [data-html2canvas-ignore]').forEach(el => el.remove());

    const html = clone.innerHTML.trim();
    const text = (clone.innerText || clone.textContent || '').trim();
    const hasVisualContent = !!clone.querySelector('img, svg, table, pre, video, canvas');

    if (!html || (!text && !hasVisualContent)) return null;

    return { html, classes: Array.from(source.classList || []) };
  }

  async function pdfParseMarkdown(markdownText) {
    if (window.TG && typeof window.TG.renderMarkdown === 'function') {
      try {
        const result = await window.TG.renderMarkdown(markdownText);
        if (typeof result === 'string') return result;
        if (result && result.nodeType) {
          const wrapper = document.createElement('div');
          wrapper.appendChild(result.cloneNode(true));
          return wrapper.innerHTML;
        }
      } catch (err) {
        console.warn('[PDF] TG.renderMarkdown 执行失败，尝试 marked：', err);
      }
    }

    const parser = window.marked || (typeof marked !== 'undefined' ? marked : null);
    if (parser) {
      let result;
      if (typeof parser.parse === 'function') result = parser.parse(markdownText);
      else if (typeof parser === 'function') result = parser(markdownText);
      result = await result;
      if (typeof result === 'string') return result;
    }

    throw new Error('未找到可用的 Markdown 渲染器');
  }

  // 【修复核心：剥离 wrapper 和强制覆盖样式】
  function pdfBuildContainer(renderedHtml, extraClasses) {
    const container = document.createElement('div');
    container.className = 'pdf-export-root';
    container.setAttribute('aria-hidden', 'true');

    container.style.cssText = [
      'position:absolute', 'left:-10000px', 'top:0', 'width:800px',
      'height:auto', 'overflow:hidden', 'background:#ffffff',
      'color:#24292f', 'pointer-events:none', 'z-index:-1'
    ].join(';');

    const style = document.createElement('style');
    style.textContent = [
      '.pdf-export-root{position:absolute!important;left:-10000px!important;top:0!important;width:800px!important;background:#ffffff!important;color:#24292f!important;overflow:hidden!important;}',
      '.pdf-export-root .pdf-page-inner{width:800px!important;display:flow-root;overflow:visible;background:#ffffff!important;}',
      '.pdf-export-root .pdf-content{display:flow-root;width:800px!important;margin:0;padding:0;box-sizing:border-box;background:#ffffff!important;color:#24292f!important;font-family:"Segoe UI","Microsoft YaHei","PingFang SC","Hiragino Sans GB",Arial,sans-serif!important;font-size:14px;line-height:1.7;word-wrap:break-word;overflow-wrap:break-word;}',
      '.pdf-export-root .pdf-content *{box-sizing:border-box;text-shadow:none!important;box-shadow:none!important;}',
      
      // 恢复超链接
      '.pdf-export-root .pdf-content a{color:#0969da!important;text-decoration:underline!important;background:transparent!important;}',
      '.pdf-export-root .pdf-content a *{color:#0969da!important;}',
      
      // 标题
      '.pdf-export-root .pdf-content h1,.pdf-export-root .pdf-content h2,.pdf-export-root .pdf-content h3,.pdf-export-root .pdf-content h4,.pdf-export-root .pdf-content h5,.pdf-export-root .pdf-content h6{color:#1f2328!important;font-family:"Segoe UI","Microsoft YaHei",sans-serif!important;font-weight:700;line-height:1.35;margin:18px 0 10px;background:transparent!important;}',
      '.pdf-export-root .pdf-content h1{font-size:24px;border-bottom:1px solid #d8dee4;padding-bottom:8px;}',
      '.pdf-export-root .pdf-content h2{font-size:20px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;}',
      '.pdf-export-root .pdf-content h3{font-size:17px;}',
      '.pdf-export-root .pdf-content h4{font-size:15px;}',
      
      // 段落与列表
      '.pdf-export-root .pdf-content p,.pdf-export-root .pdf-content li{color:#24292f!important;margin:8px 0;line-height:1.75;background:transparent!important;}',
      '.pdf-export-root .pdf-content ul,.pdf-export-root .pdf-content ol{padding-left:26px;margin:8px 0;}',
      
      // 引用
      '.pdf-export-root .pdf-content blockquote{margin:12px 0;padding:8px 14px;border-left:4px solid #9ca3af;background:#f6f8fa!important;color:#57606a!important;}',
      '.pdf-export-root .pdf-content blockquote *{color:#57606a!important;}',
      
      // 图片与 SVG
      '.pdf-export-root .pdf-content img{display:block;max-width:100%!important;height:auto!important;margin:12px auto;background:transparent!important;}',
      '.pdf-export-root .pdf-content svg{max-width:100%!important;height:auto;}',
      '.pdf-export-root .pdf-content .mermaid{max-width:100%;margin:14px auto;text-align:center;background:transparent!important;}',
      '.pdf-export-root .pdf-content .mermaid svg{display:block;max-width:100%!important;height:auto!important;margin:0 auto;}',
      
      // KaTeX 公式
      '.pdf-export-root .pdf-content .katex{color:#24292f!important;}',
      '.pdf-export-root .pdf-content .katex-display{overflow-x:auto;overflow-y:hidden;text-align:center;margin:12px 0;background:transparent!important;}',
      
      // 【重点修复：消除 wrapper 影响，大幅收紧代码块上下边距】
      '.pdf-export-root .pdf-content .code-block-wrapper{padding:0!important;margin:0!important;background:transparent!important;border:none!important;}',
      '.pdf-export-root .pdf-content pre{background:#f6f8fa!important;color:#24292f!important;padding:6px 10px!important;border:1px solid #d8dee4;border-radius:5px;margin:6px 0!important;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;font-family:Consolas,"Courier New",monospace;font-size:12.5px;line-height:1.5!important;}',
      '.pdf-export-root .pdf-content pre code{display:block;background:transparent!important;padding:0!important;margin:0!important;font-family:Consolas,"Courier New",monospace!important;font-size:inherit;white-space:inherit;border:none!important;}',
      
      // 代码高亮配色 (GitHub Light)
      '.pdf-export-root .pdf-content pre code *{background:transparent!important;}',
      '.pdf-export-root .pdf-content .hljs{color:#24292e!important;}',
      '.pdf-export-root .pdf-content .hljs-comment,.pdf-export-root .pdf-content .hljs-quote{color:#6a737d!important;}',
      '.pdf-export-root .pdf-content .hljs-keyword,.pdf-export-root .pdf-content .hljs-selector-tag,.pdf-export-root .pdf-content .hljs-literal,.pdf-export-root .pdf-content .hljs-doctag,.pdf-export-root .pdf-content .hljs-formula{color:#d73a49!important;}',
      '.pdf-export-root .pdf-content .hljs-string,.pdf-export-root .pdf-content .hljs-regexp,.pdf-export-root .pdf-content .hljs-addition,.pdf-export-root .pdf-content .hljs-attribute,.pdf-export-root .pdf-content .hljs-meta .hljs-string{color:#032f62!important;}',
      '.pdf-export-root .pdf-content .hljs-number,.pdf-export-root .pdf-content .hljs-type,.pdf-export-root .pdf-content .hljs-selector-class,.pdf-export-root .pdf-content .hljs-selector-id,.pdf-export-root .pdf-content .hljs-selector-attr,.pdf-export-root .pdf-content .hljs-selector-pseudo,.pdf-export-root .pdf-content .hljs-template-variable,.pdf-export-root .pdf-content .hljs-variable{color:#005cc5!important;}',
      '.pdf-export-root .pdf-content .hljs-title,.pdf-export-root .pdf-content .hljs-section,.pdf-export-root .pdf-content .hljs-name,.pdf-export-root .pdf-content .hljs-built_in{color:#6f42c1!important;}',
      
      // 行内代码
      '.pdf-export-root .pdf-content :not(pre)>code{background:#f0f2f5!important;color:#24292f!important;padding:2px 5px;border-radius:3px;font-family:Consolas,"Courier New",monospace;font-size:0.9em;}',
      
      // 表格
      '.pdf-export-root .pdf-content table{border-collapse:collapse;width:100%!important;margin:12px 0;table-layout:auto;}',
      '.pdf-export-root .pdf-content th,.pdf-export-root .pdf-content td{border:1px solid #c9d1d9!important;padding:7px 9px;word-break:break-word;color:#24292f!important;background:transparent!important;}',
      '.pdf-export-root .pdf-content th{background:#f2f4f7!important;font-weight:700;}',
      
      // 分割线
      '.pdf-export-root .pdf-content hr{border:0;border-top:1px solid #d8dee4!important;margin:16px 0;}',
      '.pdf-export-root .pdf-content img,.pdf-export-root .pdf-content figure,.pdf-export-root .pdf-content table,.pdf-export-root .pdf-content tr,.pdf-export-root .pdf-content blockquote{break-inside:avoid;page-break-inside:avoid;}',
      '.pdf-export-root .copy-code-btn,.pdf-export-root [data-html2canvas-ignore]{display:none!important;}'
    ].join('\n');

    container.appendChild(style);

    const inner = document.createElement('div');
    inner.className = 'pdf-page-inner';

    const content = document.createElement('div');
    content.className = 'pdf-content';

    (extraClasses || []).forEach(className => {
      if (className && typeof className === 'string') {
        content.classList.add(className);
      }
    });

    content.innerHTML = renderedHtml;
    
    // 在插入 DOM 前，直接将 .code-block-wrapper 剥离，防止外层样式干扰
    content.querySelectorAll('.code-block-wrapper').forEach(wrapper => {
      const pre = wrapper.querySelector('pre');
      if (pre) wrapper.parentNode.replaceChild(pre, wrapper);
      else wrapper.remove();
    });

    inner.appendChild(content);
    container.appendChild(inner);
    return container;
  }

  async function pdfRenderMermaid(root) {
    const preBlocks = Array.from(root.querySelectorAll('pre'));
    preBlocks.forEach(pre => {
      const code = pre.querySelector('code');
      if (!code) return;
      const classNames = (pre.className || '') + ' ' + (code.className || '');
      if (!/\b(language|lang)-mermaid\b/.test(classNames)) return;

      const node = document.createElement('div');
      node.className = 'mermaid';
      node.textContent = code.textContent || pre.textContent || '';
      pre.replaceWith(node);
    });

    const nodes = Array.from(root.querySelectorAll('.mermaid')).filter(node => !node.querySelector('svg'));
    if (!nodes.length) return;

    const mermaid = window.mermaid;
    if (!mermaid) throw new Error('检测到 Mermaid 图表源码，但页面未加载 Mermaid 渲染器。');

    if (typeof mermaid.run === 'function') {
      await mermaid.run({ nodes });
    } else if (typeof mermaid.init === 'function') {
      await Promise.resolve(mermaid.init(undefined, nodes));
    } else {
      throw new Error('当前 Mermaid 版本不支持 DOM 图表渲染');
    }

    const start = Date.now();
    while (nodes.some(node => !node.querySelector('svg')) && Date.now() - start < 5000) {
      await pdfSleep(50);
    }
    if (nodes.some(node => !node.querySelector('svg'))) {
      throw new Error('Mermaid 图表渲染未完成，请检查 Mermaid 语法和控制台错误');
    }
  }

  function pdfHasRawMath(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const parts = [];
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (parent && parent.closest('pre, code, script, style, svg, .katex')) continue;
      parts.push(node.nodeValue || '');
    }
    const text = parts.join('\n');
    return (
      /\$\$[\s\S]+?\$\$/.test(text) ||
      /\\\[[\s\S]+?\\\]/.test(text) ||
      /\\\([\s\S]+?\\\)/.test(text) ||
      /(^|[^\\])\$[^$\r\n]+\$/.test(text)
    );
  }

  function pdfRenderMath(root) {
    if (root.querySelector('.katex')) {
      if (pdfHasRawMath(root)) throw new Error('预览 DOM 中同时存在已渲染公式和未渲染公式，请检查预览渲染流程');
      return;
    }
    if (!pdfHasRawMath(root)) return;

    if (typeof window.renderMathInElement !== 'function') {
      throw new Error('检测到 LaTeX 公式源码，但没有找到 KaTeX Auto-render。请先加载 KaTeX auto-render 组件。');
    }

    window.renderMathInElement(root, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false,
      strict: 'ignore'
    });

    if (pdfHasRawMath(root)) throw new Error('部分 LaTeX 公式没有成功渲染，请检查公式语法');
  }

  async function pdfRenderEnhancements(root) {
    await pdfRenderMermaid(root);
    pdfRenderMath(root);
  }

  async function pdfInlineImages(root) {
    const imgs = Array.from(root.querySelectorAll('img'));
    await Promise.all(imgs.map(async img => {
      img.loading = 'eager';
      img.decoding = 'sync';
      const src = img.currentSrc || img.getAttribute('src') || img.getAttribute('data-src');
      if (!src || src.startsWith('data:')) return;

      try {
        const absoluteURL = new URL(src, document.baseURI).href;
        const response = await fetch(absoluteURL, { mode: 'cors', credentials: 'same-origin' });
        if (!response.ok) return;

        const blob = await response.blob();
        const dataURL = await new Promise(resolve => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        });

        if (dataURL) {
          img.removeAttribute('srcset');
          img.removeAttribute('sizes');
          img.src = dataURL;
        }
      } catch (err) {
        console.warn('[PDF] 图片无法转换为 DataURL：', src);
      }
    }));
  }

  async function pdfWaitForImages(root, timeoutMs = 12000) {
    const imgs = Array.from(root.querySelectorAll('img'));
    if (!imgs.length) return;

    const waitTask = Promise.all(imgs.map(img => {
      if (img.complete) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().catch(() => {});
      return new Promise(resolve => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    }));

    await Promise.race([waitTask, pdfSleep(timeoutMs)]);
    const failed = imgs.filter(img => img.complete && img.naturalWidth === 0);
    if (failed.length) console.warn('[PDF] 有 ' + failed.length + ' 张图片未成功加载');
  }

  async function pdfWaitForLayout() {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready.catch(() => {}), pdfSleep(5000)]);
    }
    await pdfNextFrame();
    await pdfNextFrame();
  }

  function pdfCollectBlocks(content, inner, pageHeight) {
    const innerRect = inner.getBoundingClientRect();
    const blocks = [];
    const atomicTags = new Set(['P', 'PRE', 'CODE', 'IMG', 'SVG', 'VIDEO', 'IFRAME', 'TR', 'CANVAS']);

    function walk(parent) {
      Array.from(parent.children).forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.height <= 0) return;
        const top = rect.top - innerRect.top;
        const bottom = rect.bottom - innerRect.top;
        const display = window.getComputedStyle(el).display;
        const canDescend = rect.height > pageHeight && el.children.length > 0 && !atomicTags.has(el.tagName) && display !== 'inline' && display !== 'inline-block';

        if (canDescend) walk(el);
        else blocks.push({ top, bottom });
      });
    }

    walk(content);
    blocks.sort((a, b) => a.top - b.top || a.bottom - b.bottom);
    return blocks;
  }

  function pdfPaginate(totalHeight, pageHeight, blocks) {
    const slices = [];
    let start = 0;

    while (start < totalHeight - 1) {
      const hardEnd = Math.min(start + pageHeight, totalHeight);
      let end = hardEnd;

      if (hardEnd < totalHeight - 1) {
        let bestCut = -1;
        for (let i = 0; i < blocks.length; i++) {
          const block = blocks[i];
          if (block.top >= start - 1 && block.bottom <= hardEnd + 1 && block.bottom > start + 1) {
            bestCut = Math.max(bestCut, block.bottom);
          }
        }
        if (bestCut > start + 1) end = Math.min(bestCut, hardEnd);
      }
      if (end <= start + 1) end = hardEnd;
      slices.push([start, end]);
      start = end;
    }
    return slices.length ? slices : [[0, totalHeight]];
  }

  async function exportPDF() {
    const editor = $(EDITOR_INPUT_ID);
    const markdownText = editor ? String(editor.value || '').trim() : '';

    if (!markdownText) {
      toast('内容为空，无法导出 PDF', true);
      return;
    }

    const btn = $('mn-export-pdf');
    if (!btn) return;

    const originalBtnText = btn.textContent;
    const originalDisabled = btn.disabled;
    let container = null;

    try {
      btn.disabled = true;
      btn.textContent = '加载 PDF 组件...';

      await pdfLoadScriptOnce(PDF_CDN.html2canvas, () => typeof window.html2canvas === 'function');
      await pdfLoadScriptOnce(PDF_CDN.jspdf, () => !!pdfResolveJsPDF());
      
      const JsPDF = pdfResolveJsPDF();
      if (typeof window.html2canvas !== 'function' || !JsPDF) {
        throw new Error('PDF 依赖加载不完整');
      }

      btn.textContent = '准备 Markdown 内容...';
      let source = pdfGetPreviewSnapshot();

      if (source) {
        console.info('[PDF] 使用已渲染的 Markdown 预览 DOM');
      } else {
        console.info('[PDF] 预览内容不可用，使用备用解析流程');
        const renderedHtml = await pdfParseMarkdown(markdownText);
        source = { html: renderedHtml, classes: [] };
      }

      btn.textContent = '构建 PDF 页面...';
      container = pdfBuildContainer(source.html, source.classes);
      document.body.appendChild(container);

      const inner = container.querySelector('.pdf-page-inner');
      const content = container.querySelector('.pdf-content');

      if (!inner || !content) throw new Error('PDF 渲染容器构建失败');

      btn.textContent = '渲染公式与图表...';
      await pdfRenderEnhancements(content);

      content.querySelectorAll('.copy-code-btn, [data-html2canvas-ignore]').forEach(el => el.remove());

      btn.textContent = '加载图片与字体...';
      await pdfInlineImages(content);
      await pdfWaitForImages(content, 12000);
      await pdfWaitForLayout();

      const PAGE_W_PX = 800;
      const A4_W_MM = 210;
      const A4_H_MM = 297;
      const MARGIN_MM = 10;
      const CONTENT_W_MM = A4_W_MM - MARGIN_MM * 2;
      const CONTENT_H_MM = A4_H_MM - MARGIN_MM * 2;
      const PX_PER_MM = PAGE_W_PX / CONTENT_W_MM;
      const PAGE_H_PX = Math.floor(CONTENT_H_MM * PX_PER_MM);

      const totalH = Math.ceil(Math.max(inner.scrollHeight, content.scrollHeight, content.getBoundingClientRect().height));
      if (totalH < 10) throw new Error('渲染后的内容为空');

      btn.textContent = '计算页面布局...';
      const blocks = pdfCollectBlocks(content, inner, PAGE_H_PX);
      const slices = pdfPaginate(totalH, PAGE_H_PX, blocks);

      const pdf = new JsPDF({
        unit: 'mm', format: 'a4', orientation: 'portrait', compress: true
      });

      pdf.setProperties({
        title: '天工台笔记', subject: 'Markdown 笔记导出', creator: '天工台'
      });

      const scale = slices.length > 50 ? 1.5 : 2;

      for (let i = 0; i < slices.length; i++) {
        const start = slices[i][0];
        const end = slices[i][1];
        const pageHeight = Math.ceil(end - start);

        btn.textContent = '生成 PDF ' + (i + 1) + '/' + slices.length;
        container.style.height = pageHeight + 'px';
        inner.style.transform = 'translateY(' + (-start) + 'px)';
        inner.style.transformOrigin = 'top left';

        await pdfNextFrame();

        const canvas = await window.html2canvas(container, {
          scale, backgroundColor: '#ffffff', useCORS: true, allowTaint: false, logging: false,
          width: PAGE_W_PX, height: pageHeight, windowWidth: 1280,
          windowHeight: Math.max(1600, pageHeight + 200), scrollX: 0, scrollY: 0
        });

        if (!canvas.width || !canvas.height) throw new Error('第 ' + (i + 1) + ' 页截图为空');

        const imgData = canvas.toDataURL('image/png');
        if (!imgData || imgData === 'data:,') throw new Error('第 ' + (i + 1) + ' 页图片编码失败');

        if (i > 0) pdf.addPage('a4', 'portrait');

        const outputHeight = pageHeight / PX_PER_MM;
        pdf.addImage(imgData, 'PNG', MARGIN_MM, MARGIN_MM, CONTENT_W_MM, outputHeight);

        canvas.width = 0;
        canvas.height = 0;
        await pdfSleep(30);
      }

      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const filename = '天工台笔记_' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()) + '.pdf';

      pdf.save(filename);
      toast('PDF 导出成功');

    } catch (err) {
      console.error('[exportPDF] 导出失败：', err);
      toast('PDF 导出失败：' + (err && err.message ? err.message : '未知错误'), true);
    } finally {
      if (container && container.parentNode) {
        container.parentNode.removeChild(container);
      }
      btn.textContent = originalBtnText;
      btn.disabled = originalDisabled;
    }
  }

  // 绑定导出按钮
  if ($('mn-export-pdf')) {
    $('mn-export-pdf').onclick = exportPDF;
  }

  // 启动便签加载
  refresh();
})();