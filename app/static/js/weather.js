'use strict';

const $ = (id) => document.getElementById(id);

/* ---------------- 天气图标（简洁线条 SVG，随主题配色） ---------------- */

const CLOUD = 'M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242';

const ICONS = {
  'sun': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  'sun-cloud': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5V5M3.2 5.2l1.1 1.1M1.5 9h1.6"/><circle cx="7" cy="9" r="2.4"/><path d="M10.5 20H17a4 4 0 0 0 .58-7.96A4.5 4.5 0 0 0 9 10.2a4.5 4.5 0 0 0-4.42 5.42A4 4 0 0 0 6.5 20h4Z"/></svg>`,
  'cloud': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
  'fog': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CLOUD}"/><path d="M5 18.5h14M7 21.5h10"/></svg>`,
  'drizzle': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CLOUD}"/><path d="M8 18.5v2M12 18.5v2"/></svg>`,
  'rain': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CLOUD}"/><path d="M8 17v5M12 17v5M16 17v5"/></svg>`,
  'showers': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CLOUD}"/><path d="M9 17v4M15 17v4"/></svg>`,
  'snow': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CLOUD}"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 21h.01M14 17h.01"/></svg>`,
  'storm': `<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${CLOUD}"/><path d="M13 12l-2.5 4.5h3L11 21"/></svg>`,
};

function iconSvg(key, size) {
  return (ICONS[key] || ICONS.cloud).replace(/\{s\}/g, String(size || 28));
}

/* ---------------- 工具函数 ---------------- */

function fmtTemp(v) { return v == null ? '--' : Math.round(v); }

function hexMix(a, b, r) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * r));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const TEMP_STOPS = [
  [-15, '#7aa7ff'], [0, '#6db8f2'], [8, '#59c3b8'],
  [16, '#f0c34e'], [24, '#ef9a4e'], [32, '#e05d5d'],
];

function tempColor(t) {
  if (t == null) return '#9aa3b5';
  if (t <= TEMP_STOPS[0][0]) return TEMP_STOPS[0][1];
  if (t >= TEMP_STOPS[TEMP_STOPS.length - 1][0]) return TEMP_STOPS[TEMP_STOPS.length - 1][1];
  for (let i = 0; i < TEMP_STOPS.length - 1; i++) {
    const [t1, c1] = TEMP_STOPS[i], [t2, c2] = TEMP_STOPS[i + 1];
    if (t >= t1 && t <= t2) return hexMix(c1, c2, (t - t1) / (t2 - t1));
  }
  return '#9aa3b5';
}

function weekday(dateStr, today) {
  if (dateStr === today) return '今天';
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return names[new Date(dateStr + 'T00:00:00').getDay()];
}

const FLAG_LABEL = { wind: '大风', frost: '霜冻', ice: '结冰' };
function flagBadges(flags) {
  return (flags || []).map((f) => `<span class="wc-flag ${f}">${FLAG_LABEL[f] || f}</span>`).join('');
}

/* ---------------- 主题应用 ---------------- */

async function applyTheme() {
  try {
    const c = await (await fetch('/api/settings')).json();
    const t = (c && c.theme) || {};
    const s = document.documentElement.style;
    Object.entries(t.colors || {}).forEach(([k, v]) => s.setProperty('--' + k, v));
    if (t.font && t.font.baseSize) s.setProperty('--font-size', t.font.baseSize + 'px');
    if (t.font && t.font.family) s.setProperty('--font-family', t.font.family);
    if (t.radius) s.setProperty('--radius', t.radius);
    if (t.shadow) s.setProperty('--shadow', t.shadow);
    if (c.ui && c.ui.clockSize) s.setProperty('--clock-size', c.ui.clockSize + 'px');
  } catch (e) { /* 使用 CSS 内置默认主题 */ }
}

/* ---------------- 天气模块 ---------------- */

const state = { city: null, days: 7 };

function loadCity() {
  try { return JSON.parse(localStorage.getItem('tg_city')); } catch (e) { return null; }
}
function saveCity(c) { try { localStorage.setItem('tg_city', JSON.stringify(c)); } catch (e) {} }

function showMsg(type, text, retry) {
  const m = $('wc-msg');
  m.className = 'wc-msg ' + type;
  m.innerHTML = text + (retry ? ' <a id="wc-retry">重试</a>' : '');
  m.hidden = false;
  if (retry) {
    const a = $('wc-retry');
    if (a) a.onclick = (e) => { e.preventDefault(); loadWeather(); };
  }
}

async function loadWeather() {
  const q = new URLSearchParams();
  if (state.city) {
    if (state.city.id) q.set('city_id', state.city.id);
    else {
      q.set('lat', state.city.lat);
      q.set('lon', state.city.lon);
      q.set('name', state.city.name);
    }
  }
  q.set('days', state.days);

  $('wc-msg').hidden = true;
  $('wc-current').innerHTML = '<div class="wc-loading">正在获取天气…</div>';
  $('wc-daily').innerHTML = '';
  
  // 加载时先隐藏并清空图表
  const chartContainer = $('wc-chart-container');
  if (chartContainer) chartContainer.style.display = 'none';

  try {
    const data = await (await fetch('/api/weather/forecast?' + q)).json();
    if (!data.ok) {
      $('wc-current').innerHTML = '';
      showMsg('error', data.error || '获取天气失败', true);
      return;
    }
    if (data.stale) {
      showMsg('warn', '网络不可用，当前显示缓存数据（' + (data.fetchedAt || '') + ' 获取）', false);
    }
    renderCurrent(data);
    renderDaily(data);
  } catch (e) {
    $('wc-current').innerHTML = '';
    showMsg('error', '服务不可用，请确认天工台服务正在运行', true);
  }
}

function renderCurrent(d) {
  const c = d.current || {};
  $('city-name').textContent = d.city.name;
  $('wc-current').innerHTML = `
    <div class="wc-cur-icon">${iconSvg(c.icon, 64)}</div>
    <div class="wc-cur-main">
      <div class="wc-temp">${fmtTemp(c.temp)}<span class="unit">°C</span></div>
      <div class="wc-desc">${c.desc || ''}</div>
    </div>
    <div class="wc-cur-meta">
      <div>体感 ${fmtTemp(c.feels)}°C</div>
      <div>湿度 ${c.humidity != null ? c.humidity + '%' : '--'}</div>
      <div>风速 ${c.wind != null ? c.wind + ' km/h' : '--'}</div>
    </div>`;
}

function renderDaily(d) {
  const rows = d.daily || [];
  if (!rows.length) { 
    $('wc-daily').innerHTML = ''; 
    const chartContainer = $('wc-chart-container');
    if (chartContainer) chartContainer.style.display = 'none';
    return; 
  }
  const mins = rows.map((r) => r.tempMin).filter((v) => v != null);
  const maxs = rows.map((r) => r.tempMax).filter((v) => v != null);
  const gMin = Math.min(...mins), gMax = Math.max(...maxs);
  const span = Math.max(1, gMax - gMin);
  const today = new Date().toISOString().slice(0, 10);

  $('wc-daily').innerHTML = rows.map((r) => {
    const left = ((r.tempMin - gMin) / span) * 100;
    const width = Math.max(6, ((r.tempMax - r.tempMin) / span) * 100);
    const c1 = tempColor(r.tempMin), c2 = tempColor(r.tempMax);
    return `
    <div class="wc-row">
      <div class="wc-date"><b>${weekday(r.date, today)}</b><span>${r.date.slice(5)}</span></div>
      <div class="wc-ic" title="${r.desc}">${iconSvg(r.icon, 26)}</div>
      <div class="wc-desc-cell">${r.desc}${flagBadges(r.flags)}</div>
      <div class="wc-min">${fmtTemp(r.tempMin)}°</div>
      <div class="wc-bar-wrap"><div class="wc-bar" style="left:${left}%;width:${width}%;background:linear-gradient(90deg,${c1},${c2})"></div></div>
      <div class="wc-max">${fmtTemp(r.tempMax)}°</div>
      <div class="wc-rain">${r.rainProb != null ? r.rainProb + '%' : '--'}</div>
    </div>`;
  }).join('');

  // 渲染下方折线图
  renderTemperatureChart(rows, gMin, gMax);
}

/* ---------------- 华丽折线图渲染 ---------------- */

function renderTemperatureChart(rows, gMin, gMax) {
  let container = $('wc-chart-container');
  
  // 如果没有容器，则动态创建并插入到 wc-daily 后面
  if (!container) {
    container = document.createElement('div');
    container.id = 'wc-chart-container';
    container.style.cssText = 'margin-top: 24px; width: 100%; height: 180px; position: relative;';
    $('wc-daily').parentNode.appendChild(container);
  }
  
  if (!rows || rows.length === 0) {
    container.style.display = 'none';
    return;
  }
  container.style.display = 'block';

  const width = container.clientWidth || 800;
  const height = 180;
  const paddingX = 40;
  const paddingY = 40;
  
  const validMaxs = rows.map(r => r.tempMax).filter(v => v != null);
  const validMins = rows.map(r => r.tempMin).filter(v => v != null);
  if (!validMaxs.length || !validMins.length) {
    container.style.display = 'none';
    return;
  }

  const localGMax = Math.max(...validMaxs);
  const localGMin = Math.min(...validMins);
  const span = Math.max(1, localGMax - localGMin);
  
  // 计算每个点的坐标
  const pointsMax = [];
  const pointsMin = [];
  const stepX = rows.length > 1 ? (width - paddingX * 2) / (rows.length - 1) : 0;

  rows.forEach((r, i) => {
    const x = paddingX + i * stepX;
    // Y轴反转，0在顶部
    const yMax = height - paddingY - ((r.tempMax - localGMin) / span) * (height - paddingY * 2);
    const yMin = height - paddingY - ((r.tempMin - localGMin) / span) * (height - paddingY * 2);
    pointsMax.push({ x, y: yMax, val: r.tempMax, date: r.date });
    pointsMin.push({ x, y: yMin, val: r.tempMin, date: r.date });
  });

  // 生成平滑曲线路径 (使用三次贝塞尔曲线)
  function getCurvePath(points) {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midX = (p0.x + p1.x) / 2;
      d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }

  // 生成面积填充路径（闭合到下方）
  function getAreaPath(points) {
    if (points.length === 0) return '';
    const curve = getCurvePath(points);
    return `${curve} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;
  }

  const pathMax = getCurvePath(pointsMax);
  const pathMin = getCurvePath(pointsMin);
  const areaMax = getAreaPath(pointsMax);
  const areaMin = getAreaPath(pointsMin);

  // 颜色配置
  const colorMax = '#e05d5d'; // 最高温红色
  const colorMin = '#6db8f2'; // 最低温蓝色

  // 构建 SVG
  let svg = `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" style="overflow: visible;">
    <defs>
      <linearGradient id="gradMax" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${colorMax}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${colorMax}" stop-opacity="0.0"/>
      </linearGradient>
      <linearGradient id="gradMin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${colorMin}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${colorMin}" stop-opacity="0.0"/>
      </linearGradient>
    </defs>
  `;

  // 绘制背景横向辅助线
  for (let i = 0; i <= 4; i++) {
    const y = paddingY + ((height - paddingY * 2) / 4) * i;
    svg += `<line x1="${paddingX}" y1="${y}" x2="${width - paddingX}" y2="${y}" stroke="var(--border)" stroke-dasharray="4 4" stroke-opacity="0.5" />`;
  }

  // 绘制面积
  svg += `<path d="${areaMax}" fill="url(#gradMax)" />`;
  svg += `<path d="${areaMin}" fill="url(#gradMin)" />`;

  // 绘制平滑曲线
  svg += `<path d="${pathMax}" fill="none" stroke="${colorMax}" stroke-width="2.5" stroke-linecap="round" />`;
  svg += `<path d="${pathMin}" fill="none" stroke="${colorMin}" stroke-width="2.5" stroke-linecap="round" />`;

  // 绘制数据点和温度文字
  rows.forEach((r, i) => {
    const pMax = pointsMax[i];
    const pMin = pointsMin[i];
    
    // 最高温点
    svg += `
      <g class="chart-point">
        <circle cx="${pMax.x}" cy="${pMax.y}" r="4" fill="var(--surface)" stroke="${colorMax}" stroke-width="2" />
        <text x="${pMax.x}" y="${pMax.y - 10}" text-anchor="middle" fill="${colorMax}" font-size="11" font-weight="bold">${r.tempMax}°</text>
        <title>${r.date}: 最高 ${r.tempMax}°C</title>
      </g>
    `;
    
    // 最低温点
    svg += `
      <g class="chart-point">
        <circle cx="${pMin.x}" cy="${pMin.y}" r="4" fill="var(--surface)" stroke="${colorMin}" stroke-width="2" />
        <text x="${pMin.x}" y="${pMin.y + 18}" text-anchor="middle" fill="${colorMin}" font-size="11" font-weight="bold">${r.tempMin}°</text>
        <title>${r.date}: 最低 ${r.tempMin}°C</title>
      </g>
    `;

    // X轴日期标签
    const dateObj = new Date(r.date + 'T00:00:00');
    const label = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;
    svg += `<text x="${pMax.x}" y="${height - 10}" text-anchor="middle" fill="var(--textSecondary)" font-size="11">${label}</text>`;
  });

  svg += `</svg>`;
  container.innerHTML = svg;
}

/* ---------------- 城市选择面板 ---------------- */

let panelOpen = false;

function togglePanel(open) {
  panelOpen = open;
  $('city-panel').hidden = !open;
  if (open) {
    $('city-input').value = '';
    searchLocal('');
    $('city-input').focus();
  }
}

$('city-btn').onclick = (e) => { e.stopPropagation(); togglePanel(!panelOpen); };

document.addEventListener('click', (e) => {
  if (panelOpen && !$('city-panel').contains(e.target) && !$('city-btn').contains(e.target)) {
    togglePanel(false);
  }
});

let debounceTimer = null;
$('city-input').oninput = () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => searchLocal($('city-input').value.trim()), 250);
};

async function searchLocal(kw) {
  try {
    const r = await (await fetch('/api/weather/cities?keyword=' + encodeURIComponent(kw))).json();
    const list = r.cities || [];
    $('city-list').innerHTML = list.map((c) =>
      `<div class="city-item" data-id="${c.id}" data-name="${c.name}">
         <span>${c.name}</span><span class="prov">${c.province} · ${c.region}</span>
       </div>`).join('') ||
      '<div class="city-empty">未找到，试试点「全球」联网搜索</div>';
    $('city-list').querySelectorAll('.city-item').forEach((el) => {
      el.onclick = () => selectCity({ id: el.dataset.id, name: el.dataset.name });
    });
  } catch (e) {
    $('city-list').innerHTML = '<div class="city-empty">城市库加载失败</div>';
  }
}

$('city-search-btn').onclick = async () => {
  const kw = $('city-input').value.trim();
  if (!kw) { $('city-input').focus(); return; }
  $('city-list').innerHTML = '<div class="city-empty">联网搜索中…</div>';
  try {
    const r = await (await fetch('/api/weather/geo?name=' + encodeURIComponent(kw))).json();
    if (!r.ok) {
      $('city-list').innerHTML = `<div class="city-empty">${r.error || '在线搜索失败'}</div>`;
      return;
    }
    $('city-list').innerHTML = (r.cities || []).map((c) =>
      `<div class="city-item" data-lat="${c.lat}" data-lon="${c.lon}" data-name="${c.name}">
         <span>${c.name}</span><span class="prov">${c.detail || ''}</span>
       </div>`).join('') ||
      '<div class="city-empty">全球搜索无结果</div>';
    $('city-list').querySelectorAll('.city-item').forEach((el) => {
      el.onclick = () => selectCity({
        id: '',
        name: el.dataset.name,
        lat: parseFloat(el.dataset.lat),
        lon: parseFloat(el.dataset.lon),
      });
    });
  } catch (e) {
    $('city-list').innerHTML = '<div class="city-empty">在线搜索失败，请检查网络</div>';
  }
};

function selectCity(c) {
  state.city = c;
  saveCity(c);
  togglePanel(false);
  $('city-name').textContent = c.name;
  loadWeather();
}

/* ---------------- 天数切换 ---------------- */

$('wc-days').querySelectorAll('button').forEach((btn) => {
  btn.onclick = () => {
    $('wc-days').querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.days = parseInt(btn.dataset.days, 10);
    loadWeather();
  };
});

/* ---------------- 窗口大小变化重新渲染图表 ---------------- */
window.addEventListener('resize', () => {
  const container = $('wc-chart-container');
  if (container && container.style.display !== 'none' && window.lastWeatherRows) {
    renderTemperatureChart(window.lastWeatherRows, window.lastGMin, window.lastGMax);
  }
});

/* ---------------- 启动 ---------------- */

(async function init() {
  applyTheme();

  try {
    const h = await (await fetch('/api/health')).json();
    const b = $('health-badge');
    b.textContent = '服务正常';
    b.className = 'badge ok';
  } catch (e) {
    const b = $('health-badge');
    b.textContent = '服务异常';
    b.className = 'badge err';
  }

  const saved = loadCity();
  if (saved && saved.name) {
    state.city = saved;
    $('city-name').textContent = saved.name;
  } else {
    try {
      const r = await (await fetch('/api/weather/cities')).json();
      const def = (r.cities || []).find((c) => c.id === r.defaultCityId) || (r.cities || [])[0];
      if (def) {
        state.city = { id: def.id, name: def.name };
        $('city-name').textContent = def.name;
      }
    } catch (e) { /* loadWeather 会给出错误提示 */ }
  }
  loadWeather();
})();