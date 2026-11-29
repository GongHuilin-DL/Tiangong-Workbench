(function () {
    'use strict';
    const { esc, api, toast } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    let items = [];
    const selected = new Set();
    let currentId = null;
    let saveTimer = null;
  
    async function refresh() {
      try {
        const r = await api('GET', '/api/mnotes');
        items = r.mnotes || [];
      } catch (e) {
        items = [];
      }
      renderList();
    }
  
    function renderList() {
      const box = $('mn-list');
      if (!items.length) {
        box.innerHTML = '<div class="item-empty">还没有笔记，点「新建笔记」创建第一篇</div>';
      } else {
        box.innerHTML = items.map((it) =>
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
      $('mn-status').textContent = '已加载';
      renderPreview();
      renderList();
    }
  
    function newNote() {
      currentId = null;
      $('mn-title').value = '';
      $('mn-editor').value = '';
      $('mn-status').textContent = '新笔记（未保存）';
      renderPreview();
      renderList();
      $('mn-title').focus();
    }
  
    function renderPreview() {
      if (typeof marked === 'undefined') {
        $('mn-preview').innerHTML =
          '<p>Markdown 渲染库未加载。两种修复方法：<br>' +
          '<b>方法一</b>：重新运行 run.bat，将自动下载缺失文件。<br>' +
          '<b>方法二</b>：浏览器打开 <a href="https://cdn.jsdelivr.net/npm/marked/marked.min.js" target="_blank">这个链接</a>，' +
          '将全部内容保存为 <code>app\\static\\js\\vendor\\marked.min.js</code>，刷新页面。</p>';
        return;
      }
      const src = $('mn-editor').value;
      $('mn-preview').innerHTML = marked.parse(src || '*空空如也，开始书写吧…*');
    }
  
    function scheduleSave() {
      $('mn-status').textContent = '未保存…';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveCurrent, 800);
    }
  
    async function saveCurrent() {
      const title = $('mn-title').value.trim();
      const content = $('mn-editor').value;
      if (!title && !content.trim()) {
        $('mn-status').textContent = '空笔记不会保存';
        return;
      }
      const body = { title: title || '无标题', content: content };
      let r;
      if (currentId) {
        r = await api('PUT', '/api/mnotes/' + currentId, body);
      } else {
        r = await api('POST', '/api/mnotes', body);
        if (r.ok) currentId = r.mnote.id;
      }
      if (r.ok) {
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