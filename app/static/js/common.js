window.TG = (function () {
    'use strict';
  
    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
  
    async function api(method, url, body) {
      const opt = { method, headers: {} };
      if (body !== undefined) {
        opt.headers['Content-Type'] = 'application/json';
        opt.body = JSON.stringify(body);
      }
      let token = '';
      try { token = localStorage.getItem('tg_token') || ''; } catch (e) {}
      if (token) opt.headers['Authorization'] = 'Bearer ' + token;
      const r = await fetch(url, opt);
      if (r.status === 401) {
        window.dispatchEvent(new CustomEvent('tg-need-login'));
        throw new Error('unauthorized');
      }
      return r.json();
    }
  
    let toastTimer = null;
  
    function toast(text, isErr) {
      let t = document.getElementById('tg-toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'tg-toast';
        t.className = 'cmd-toast';
        document.body.appendChild(t);
      }
      t.textContent = text;
      t.className = 'cmd-toast show' + (isErr ? ' err' : '');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { t.className = 'cmd-toast'; }, 2600);
    }
  
    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(text);
        toast('已复制到剪贴板');
      } catch (e) {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          toast('已复制到剪贴板');
        } catch (e2) {
          toast('复制失败，请手动复制', true);
        }
      }
    }
  
    return { esc, api, toast, copyText };
  })();