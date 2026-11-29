(function () {
    'use strict';
    const { toast, copyText } = window.TG;
    const $ = (id) => document.getElementById(id);
  
    async function run(action, extra) {
      const text = $('tt-input').value;
      if (!text.trim() && action !== 'to_multiline') {
        toast('请先输入文本', true);
        return;
      }
      try {
        const body = Object.assign({ text: text, action: action }, extra || {});
        const r = await (await fetch('/api/texttools/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })).json();
        if (!r.ok) {
          toast(r.error || '处理失败', true);
          return;
        }
        $('tt-output').value = r.result;
        if (r.note) toast(r.note);
      } catch (e) {
        toast('请求失败，请确认服务正在运行', true);
      }
    }
  
    document.querySelectorAll('#texttools-card [data-action]').forEach((btn) => {
      btn.onclick = () => {
        const action = btn.dataset.action;
        if (action === 'remove_substring') {
          run('remove_substring', {
            substring: $('tt-substr').value,
            caseSensitive: $('tt-case').checked,
          });
        } else if (action === 'to_multiline') {
          run('to_multiline', { target: $('tt-target').value });
        } else {
          run(action);
        }
      };
    });
  
    $('tt-copy').onclick = async () => {
      const v = $('tt-output').value;
      if (!v) { toast('没有可复制的结果', true); return; }
      copyText(v);
    };
  
    $('tt-replace').onclick = () => {
      const v = $('tt-output').value;
      if (!v) { toast('没有结果可替换', true); return; }
      $('tt-input').value = v;
      $('tt-output').value = '';
      toast('已将结果替换到输入区，可继续处理');
    };
  
    $('tt-clear').onclick = () => {
      $('tt-input').value = '';
      $('tt-output').value = '';
      $('tt-substr').value = '';
    };
  })();