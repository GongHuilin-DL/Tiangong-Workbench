(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
  
    const PAGES = {
      dashboard: '总览',
      commands: '命令管理',
      snippets: '文本片段',
      paths: '路径管理',
      notes: '便签',
      bookmarks: '网址导航',
      texttools: '文本工具',
      codetools: '代码工具',
      translate: '在线翻译',
      mnotes: '笔记',
      vault: '加密保险箱',
      systools: '系统工具'
    };
  
    function switchPage(key) {
      if (!PAGES[key]) key = 'dashboard';
      document.querySelectorAll('.page').forEach((p) => {
        p.classList.toggle('active', p.id === 'page-' + key);
      });
      document.querySelectorAll('[data-page]').forEach((a) => {
        a.classList.toggle('active', a.dataset.page === key);
      });
      const title = $('page-title');
      if (title) title.textContent = PAGES[key];
      try { localStorage.setItem('tg_page', key); } catch (e) {}
      window.scrollTo(0, 0);
    }
  
    document.querySelectorAll('[data-page]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        switchPage(a.dataset.page);
      });
    });
  
    let saved = 'dashboard';
    try { saved = localStorage.getItem('tg_page') || 'dashboard'; } catch (e) {}
    switchPage(saved);
  })();