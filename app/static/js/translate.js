(function () {
    'use strict';
    const { esc, api, toast, copyText } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    let providers = [];
    let langs = {};
    let config = {};
  
    const KEY_LABELS = { appid: 'APP ID', key: '密钥 / Key' };
  
    async function init() {
      try {
        const r = await api('GET', '/api/translate/providers');
        providers = r.providers || [];
        langs = r.langs || {};
        const c = await api('GET', '/api/translate/config');
        config = c.config || {};
      } catch (e) {
        toast('翻译模块加载失败', true);
        return;
      }
      renderProviderSel();
      renderLangs();
    }
  
    function renderProviderSel() {
      $('tr-provider').innerHTML = providers.map((p) =>
        '<option value="' + p.id + '">' + esc(p.display) + '</option>'
      ).join('');
      $('tr-provider').value = config.provider || 'mymemory';
    }
  
    function renderLangs() {
      const opts = Object.keys(langs).map((k) =>
        '<option value="' + k + '">' + langs[k] + '</option>'
      ).join('');
      $('tr-from').innerHTML = opts;
      $('tr-to').innerHTML = opts;
      $('tr-from').value = 'auto';
      $('tr-to').value = 'zh';
    }
  
    $('tr-provider').onchange = async () => {
      config.provider = $('tr-provider').value;
      const r = await api('PUT', '/api/translate/config', { config: config });
      if (r.ok) {
        toast('已切换为：' + $('tr-provider').selectedOptions[0].textContent);
      } else {
        toast(r.error || '保存失败', true);
      }
    };
  
    function renderKeyBox(pid) {
      const p = providers.find((x) => x.id === pid);
      const keys = (p && p.keys) || [];
      if (!keys.length) {
        $('tr-key-box').innerHTML = '<div class="tr-nokey">该提供商免费使用，无需配置 Key</div>';
        return;
      }
      $('tr-key-box').innerHTML = keys.map((k) =>
        '<label>' + (KEY_LABELS[k] || k) + '</label>' +
        '<input type="text" id="tr-key-' + k + '" value="' + esc((config[pid] || {})[k] || '') + '">'
      ).join('');
    }
  
    $('tr-settings').onclick = () => {
      $('tr-set-provider').innerHTML = providers.map((p) =>
        '<option value="' + p.id + '">' + esc(p.display) + '</option>'
      ).join('');
      $('tr-set-provider').value = config.provider || 'mymemory';
      renderKeyBox($('tr-set-provider').value);
      $('tr-form-mask').hidden = false;
    };
  
    $('tr-set-provider').onchange = () => renderKeyBox($('tr-set-provider').value);
  
    $('tr-form-cancel').onclick = () => { $('tr-form-mask').hidden = true; };
    $('tr-form-mask').addEventListener('click', (e) => {
      if (e.target === $('tr-form-mask')) $('tr-form-mask').hidden = true;
    });
  
    $('tr-form-save').onclick = async () => {
      const pid = $('tr-set-provider').value;
      const p = providers.find((x) => x.id === pid);
      config.provider = pid;
      (p.keys || []).forEach((k) => {
        config[pid] = config[pid] || {};
        const input = $('tr-key-' + k);
        config[pid][k] = input ? input.value : '';
      });
      const r = await api('PUT', '/api/translate/config', { config: config });
      if (r.ok) {
        config = r.config;
        renderProviderSel();
        $('tr-form-mask').hidden = true;
        toast('API 设置已保存');
      } else {
        toast(r.error || '保存失败', true);
      }
    };
  
    $('tr-swap').onclick = () => {
      const f = $('tr-from').value;
      $('tr-from').value = $('tr-to').value;
      $('tr-to').value = f;
    };
  
    async function doTranslate() {
      const text = $('tr-input').value.trim();
      if (!text) { toast('请输入要翻译的内容', true); return; }
      $('tr-go').disabled = true;
      $('tr-go').textContent = '翻译中…';
      try {
        const r = await api('POST', '/api/translate', {
          text: text,
          from: $('tr-from').value,
          to: $('tr-to').value,
        });
        if (!r.ok) { toast(r.error || '翻译失败', true); return; }
        $('tr-result').textContent = r.result;
        $('tr-result').hidden = false;
        $('tr-copy').hidden = false;
      } catch (e) {
        toast('请求失败，请确认服务正在运行', true);
      } finally {
        $('tr-go').disabled = false;
        $('tr-go').textContent = '翻译';
      }
    }
  
    $('tr-go').onclick = doTranslate;
    $('tr-input').onkeydown = (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) doTranslate();
    };
  
    $('tr-copy').onclick = async () => {
      const v = $('tr-result').textContent;
      if (v) copyText(v);
    };
  
    init();
  })();