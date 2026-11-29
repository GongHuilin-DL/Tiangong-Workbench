(function () {
    'use strict';
    const { api, toast } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    const LIGHT = {
      bg: '#f4f6fb', surface: '#ffffff', surfaceAlt: '#eef2f9',
      primary: '#2f6fed', onPrimary: '#ffffff',
      text: '#1c2333', textSecondary: '#4a5468', border: '#dde3ee',
      accent: '#7c5cff', success: '#1fa35c', warning: '#b26a00',
      danger: '#d92d3f', info: '#0e7fd6'
    };
    const DARK = {
      bg: '#151a23', surface: '#1d2430', surfaceAlt: '#232c3a',
      primary: '#4f8cff', onPrimary: '#ffffff',
      text: '#e8ecf2', textSecondary: '#9aa5b5', border: '#323d4f',
      accent: '#8b6cff', success: '#34c98e', warning: '#f0a840',
      danger: '#f2606a', info: '#48aef0'
    };
  
    let authStatus = { initialized: false, requireLogin: false, loggedIn: false, mode: 'local' };
    let themeConf = null;
  
    /* ---------------- 主题应用（含跟随系统） ---------------- */
  
    function applyThemeFull(conf) {
      const t = (conf && conf.theme) || {};
      const s = document.documentElement.style;
      let colors = t.colors || DARK;
      if (t.mode === 'auto') {
        const dark = window.matchMedia
          && window.matchMedia('(prefers-color-scheme: dark)').matches;
        colors = dark ? DARK : LIGHT;
      }
      Object.entries(colors).forEach(([k, v]) => s.setProperty('--' + k, v));
      if (t.font && t.font.baseSize) s.setProperty('--font-size', t.font.baseSize + 'px');
      if (t.font && t.font.family) s.setProperty('--font-family', t.font.family);
      if (t.radius) s.setProperty('--radius', t.radius);
      if (t.shadow) s.setProperty('--shadow', t.shadow);
    }
  
    async function loadTheme() {
      try {
        themeConf = await api('GET', '/api/settings');
        applyThemeFull(themeConf);
      } catch (e) { /* 保持默认 */ }
    }
  
    /* ---------------- 登录页控制 ---------------- */
  
    function showLoginPage(mode) {
      $('login-page').hidden = false;
      $('app-layout').style.display = 'none';
      $('login-form').hidden = mode !== 'login';
      $('login-init-form').hidden = mode !== 'init';
      if (mode === 'login') $('login-username').focus();
      else $('login-init-username').focus();
    }
  
    function hideLoginPage() {
      $('login-page').hidden = true;
      $('app-layout').style.display = '';
    }
  
    async function refreshAuth() {
      try {
        authStatus = await api('GET', '/api/auth/status');
      } catch (e) {
        return;
      }
      if (authStatus.requireLogin && !authStatus.loggedIn) {
        showLoginPage(authStatus.initialized ? 'login' : 'init');
      } else {
        hideLoginPage();
        renderAuthBox();
      }
    }
  
    function renderAuthBox() {
      const box = $('auth-box');
      if (!authStatus.initialized) {
        box.innerHTML = '<button class="cmd-btn primary" id="auth-init-btn">创建管理员</button>';
        $('auth-init-btn').onclick = () => openAccountForm('init');
      } else if (authStatus.requireLogin) {
        box.innerHTML = '<span class="badge ok">已登录</span>';
      } else {
        box.innerHTML = '<span class="badge ok" title="本机访问免登录；局域网访问需先创建管理员并登录">本机模式</span>';
      }
    }
  
    /* ---------------- 登录页表单 ---------------- */
  
    async function doLogin() {
      const username = $('login-username').value.trim();
      const password = $('login-password').value;
      if (!username || !password) { toast('请输入用户名和密码', true); return; }
      try {
        const r = await api('POST', '/api/auth/login', { username: username, password: password });
        if (r.ok) {
          try { localStorage.setItem('tg_token', r.token); } catch (e) {}
          toast('登录成功');
          setTimeout(() => location.reload(), 400);
        } else {
          toast(r.error || '登录失败', true);
        }
      } catch (e) {
        toast('请求失败', true);
      }
    }
  
    async function doInit() {
      const username = $('login-init-username').value.trim();
      const p1 = $('login-init-pass1').value;
      const p2 = $('login-init-pass2').value;
      if (!username) { toast('请输入用户名', true); return; }
      if (!p1 || p1.length < 6) { toast('密码至少 6 位', true); return; }
      if (p1 !== p2) { toast('两次输入的密码不一致', true); return; }
      try {
        const r = await api('POST', '/api/auth/init', { username: username, password: p1 });
        if (r.ok) {
          try { localStorage.setItem('tg_token', r.token); } catch (e) {}
          toast('管理员已创建');
          setTimeout(() => location.reload(), 400);
        } else {
          toast(r.error || '创建失败', true);
        }
      } catch (e) {
        toast('请求失败', true);
      }
    }
  
    $('login-btn').onclick = doLogin;
    $('login-password').onkeydown = (e) => { if (e.key === 'Enter') doLogin(); };
    $('login-init-btn').onclick = doInit;
    $('login-init-pass2').onkeydown = (e) => { if (e.key === 'Enter') doInit(); };
    $('login-to-init').onclick = (e) => {
      e.preventDefault();
      $('login-form').hidden = true;
      $('login-init-form').hidden = false;
      $('login-init-username').focus();
    };
    $('login-to-login').onclick = (e) => {
      e.preventDefault();
      $('login-init-form').hidden = true;
      $('login-form').hidden = false;
      $('login-username').focus();
    };
  
    /* ---------------- 顶栏创建管理员弹层（本机模式） ---------------- */
  
    function openAccountForm(kind) {
      $('acc-form-title').textContent = kind === 'init' ? '创建管理员' : '登录';
      $('acc-pass2-row').style.display = kind === 'init' ? '' : 'none';
      $('acc-username').value = '';
      $('acc-pass1').value = '';
      $('acc-pass2').value = '';
      $('acc-form-mask').dataset.kind = kind;
      $('acc-form-mask').hidden = false;
      $('acc-username').focus();
    }
  
    $('acc-form-save').onclick = async () => {
      const kind = $('acc-form-mask').dataset.kind;
      const username = $('acc-username').value.trim();
      const p1 = $('acc-pass1').value;
      const p2 = $('acc-pass2').value;
      if (!username) { toast('请输入用户名', true); return; }
      if (!p1 || p1.length < 6) { toast('密码至少 6 位', true); return; }
      if (kind === 'init' && p1 !== p2) { toast('两次输入的密码不一致', true); return; }
      try {
        const url = kind === 'init' ? '/api/auth/init' : '/api/auth/login';
        const r = await api('POST', url, { username: username, password: p1 });
        if (r.ok) {
          try { localStorage.setItem('tg_token', r.token); } catch (e) {}
          $('acc-form-mask').hidden = true;
          toast(kind === 'init' ? '管理员已创建' : '登录成功');
          setTimeout(() => location.reload(), 400);
        } else {
          toast(r.error || '操作失败', true);
        }
      } catch (e) {
        toast('请求失败', true);
      }
    };
  
    $('acc-form-cancel').onclick = () => { $('acc-form-mask').hidden = true; };
    $('acc-form-mask').addEventListener('click', (e) => {
      if (e.target === $('acc-form-mask')) $('acc-form-mask').hidden = true;
    });
  
    window.addEventListener('tg-need-login', () => {
      if (authStatus.initialized) showLoginPage('login');
    });
  
    /* ---------------- 主题设置 ---------------- */
  
    $('theme-btn').onclick = async () => {
      if (!themeConf) {
        try { themeConf = await api('GET', '/api/settings'); } catch (e) { return; }
      }
      const t = themeConf.theme || {};
      $('theme-mode').value = t.mode || 'dark';
      $('theme-primary').value = (t.colors && t.colors.primary) || DARK.primary;
      const fs = (t.font && t.font.baseSize) || 16;
      $('theme-fontsize').value = fs;
      $('theme-fs-label').textContent = fs + 'px';
      $('theme-mask').hidden = false;
    };
  
    $('theme-fontsize').oninput = () => {
      $('theme-fs-label').textContent = $('theme-fontsize').value + 'px';
    };
  
    $('theme-cancel').onclick = () => { $('theme-mask').hidden = true; };
    $('theme-mask').addEventListener('click', (e) => {
      if (e.target === $('theme-mask')) $('theme-mask').hidden = true;
    });
  
    $('theme-save').onclick = async () => {
      const mode = $('theme-mode').value;
      const primary = $('theme-primary').value;
      const fs = parseInt($('theme-fontsize').value, 10) || 16;
      const base = mode === 'light' ? LIGHT : DARK;
      const colors = Object.assign({}, base, { primary: primary });
      themeConf.theme = themeConf.theme || {};
      themeConf.theme.mode = mode;
      themeConf.theme.colors = colors;
      themeConf.theme.font = themeConf.theme.font || {};
      themeConf.theme.font.baseSize = fs;
      try {
        const r = await api('PUT', '/api/settings', themeConf);
        if (r.ok) {
          themeConf = r.config;
          applyThemeFull(themeConf);
          $('theme-mask').hidden = true;
          toast('主题已保存并应用');
        } else {
          toast(r.error || '保存失败', true);
        }
      } catch (e) {
        toast('请求失败', true);
      }
    };
  
    refreshAuth();
    loadTheme();
  })();