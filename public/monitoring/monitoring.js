// Démo de monitoring : mesures inventées, une par seconde, comparées à des seuils comme le ferait
// Prometheus. Une alerte attend que le seuil soit dépassé assez longtemps avant de se déclencher.
(() => {
  const $ = (id) => document.getElementById(id);
  const WINDOW = 90;
  const SERVICES = [
    { id: 'site', name: 'Site web', color: 'var(--s1)', cpu: 34, lat: 120 },
    { id: 'api', name: 'API', color: 'var(--s2)', cpu: 48, lat: 210 },
    { id: 'base', name: 'Base de données', color: 'var(--s3)', cpu: 22, lat: 45 },
  ];
  const FAULTS = [
    { id: 'charge', label: "Surcharger l'API", service: 'api' },
    { id: 'lenteur', label: 'Ralentir le site web', service: 'site' },
    { id: 'arret', label: 'Arrêter la base de données', service: 'base' },
  ];
  const RULES = [
    { id: 'arret', name: 'Service arrêté', text: 'Aucune réponse pendant 5 s', level: 'critique', hold: 5, test: (m) => !m.up },
    { id: 'cpu', name: 'Processeur surchargé', text: 'Plus de 80 % pendant 8 s', level: 'attention', hold: 8, test: (m) => m.up && m.cpu > 80 },
    { id: 'lat', name: 'Réponses trop lentes', text: 'Plus de 500 ms pendant 8 s', level: 'attention', hold: 8, test: (m) => m.up && m.lat > 500 },
  ];
  const CHARTS = [
    { id: 'cpu', max: 100, ticks: [0, 50, 100], limit: 80, unit: ' %' },
    { id: 'lat', max: 900, ticks: [0, 300, 600, 900], limit: 500, unit: ' ms' },
  ];
  const ICONS = { ok: '✓', attention: '!', critique: '✕' };

  const active = new Set();
  const live = Object.fromEntries(SERVICES.map((s) => [s.id, { cpu: s.cpu, lat: s.lat, up: true }]));
  const history = [];
  const alerts = new Map(); // « règle/service » → { since, firing }
  const notifications = [];
  const hover = {};
  let tick = 0;

  const noise = (size) => (Math.random() - 0.5) * size;
  const icon = (level) => `<span class="ico" data-e="${level}" aria-hidden="true">${ICONS[level]}</span>`;
  const value = (m, key, unit) => (m.up ? `${Math.round(m[key])}${unit}` : '–');

  function measure() {
    for (const s of SERVICES) {
      const m = live[s.id];
      const overloaded = active.has('charge') && s.id === 'api';
      const slow = active.has('lenteur') && s.id === 'site';
      const cpu = overloaded ? 93 : s.cpu;
      const lat = slow ? 720 : overloaded ? 330 : s.lat;
      const wasUp = m.up;
      m.up = !(active.has('arret') && s.id === 'base');
      if (m.up && !wasUp) Object.assign(m, { cpu: s.cpu, lat: s.lat });
      m.cpu = Math.max(2, Math.min(99, m.cpu + (cpu - m.cpu) * 0.35 + noise(5)));
      m.lat = Math.max(10, m.lat + (lat - m.lat) * 0.35 + noise(s.lat * 0.16));
    }
    history.push(Object.fromEntries(SERVICES.map((s) => [s.id, { ...live[s.id] }])));
    if (history.length > WINDOW) history.shift();
  }

  function evaluate() {
    for (const rule of RULES) {
      for (const s of SERVICES) {
        const key = `${rule.id}/${s.id}`;
        const alert = alerts.get(key);
        if (rule.test(live[s.id])) {
          if (!alert) alerts.set(key, { rule, service: s, since: tick, firing: false });
          else if (!alert.firing && tick - alert.since >= rule.hold) {
            alert.firing = true;
            notify(rule.level, `${rule.name} : ${s.name}`, 'Alerte déclenchée');
          }
        } else if (alert) {
          alerts.delete(key);
          if (alert.firing) notify('ok', `${rule.name} : ${s.name}`, 'Alerte résolue');
        }
      }
    }
  }

  function notify(level, title, text) {
    notifications.unshift({ level, title, text, time: new Date().toLocaleTimeString('fr-FR') });
    notifications.length = Math.min(notifications.length, 4);
    $('notifs').innerHTML = notifications
      .map((n) => `<li>${icon(n.level)}<span>${n.title}<small>${n.text}</small></span><span>${n.time}</span></li>`)
      .join('');
  }

  const levelOf = (list) => (list.some((a) => a.rule.level === 'critique') ? 'critique' : list.length ? 'attention' : 'ok');

  // Le bilan est annoncé aux lecteurs d'écran : on ne le réécrit que s'il change.
  let lastSummary = '';
  function renderSummary() {
    const firing = [...alerts.values()].filter((a) => a.firing);
    const level = levelOf(firing);
    const text = firing.length
      ? `${firing.length} alerte${firing.length > 1 ? 's' : ''} en cours : ${firing.map((a) => `${a.rule.name.toLowerCase()} (${a.service.name})`).join(', ')}`
      : 'Tous les services fonctionnent normalement';
    if (text === lastSummary) return;
    lastSummary = text;
    $('bilan').dataset.niveau = level;
    $('bilan').innerHTML = `${icon(level)}<span>${text}</span>`;
  }

  function renderServices() {
    $('services').innerHTML = SERVICES.map((s) => {
      const m = live[s.id];
      const own = [...alerts.values()].filter((a) => a.service === s);
      const level = levelOf(own);
      const label = !m.up ? 'Arrêté' : own.length ? 'À surveiller' : 'En ligne';
      return `<li><h3><i class="cle" style="--c:${s.color}"></i>${s.name}<span class="etat">${icon(level)}${label}</span></h3>
        <dl><div><dt>Processeur</dt><dd>${value(m, 'cpu', ' %')}</dd></div><div><dt>Réponse</dt><dd>${value(m, 'lat', ' ms')}</dd></div></dl></li>`;
    }).join('');
  }

  function renderRules() {
    $('regles').innerHTML = RULES.map((rule) => {
      const own = [...alerts.values()].filter((a) => a.rule === rule);
      const firing = own.some((a) => a.firing);
      const pending = own.find((a) => !a.firing);
      const status = firing ? 'Déclenchée' : pending ? `Seuil dépassé, ${tick - pending.since} s sur ${rule.hold}` : 'Rien à signaler';
      return `<li>${icon(firing ? rule.level : pending ? 'attention' : 'ok')}<span>${rule.name}<small>${rule.text}</small></span><span>${status}</span></li>`;
    }).join('');
  }

  const PAD = { left: 34, right: 8, top: 14, bottom: 22 };

  function renderChart(chart) {
    const box = $(chart.id);
    const w = box.clientWidth;
    const h = box.clientHeight;
    const x = (i) => PAD.left + ((i + WINDOW - history.length) / (WINDOW - 1)) * (w - PAD.left - PAD.right);
    const y = (v) => h - PAD.bottom - (Math.min(v, chart.max) / chart.max) * (h - PAD.top - PAD.bottom);
    const line = (v, name) => `<line class="${name}" x1="${PAD.left}" x2="${w - PAD.right}" y1="${y(v)}" y2="${y(v)}"/>`;

    let svg = chart.ticks.map((t) => `${line(t, 'grid')}<text x="${PAD.left - 7}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('');
    svg += `${line(chart.limit, 'seuil')}<text x="${PAD.left + 5}" y="${y(chart.limit) - 5}">Seuil d'alerte</text>`;
    svg += `<text x="${PAD.left}" y="${h - 4}">Il y a ${WINDOW} s</text><text x="${w - PAD.right}" y="${h - 4}" text-anchor="end">Maintenant</text>`;
    for (const s of SERVICES) {
      let path = '';
      let pen = false;
      history.forEach((row, i) => {
        const m = row[s.id];
        if (m.up) path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(m[chart.id]).toFixed(1)}`;
        pen = m.up; // un service arrêté laisse un trou dans la courbe
      });
      svg += `<path class="serie" style="stroke:${s.color}" d="${path}"/>`;
    }

    let tip = '';
    if (hover[chart.id] != null) {
      const ratio = (hover[chart.id] - PAD.left) / (w - PAD.left - PAD.right);
      const i = Math.max(0, Math.min(history.length - 1, Math.round(ratio * (WINDOW - 1)) - WINDOW + history.length));
      const ago = history.length - 1 - i;
      const side = x(i) > w / 2 ? `right:${w - x(i) + 10}px` : `left:${x(i) + 10}px`;
      svg += `<line class="croix" x1="${x(i)}" x2="${x(i)}" y1="${PAD.top}" y2="${h - PAD.bottom}"/>`;
      tip = `<div class="bulle" style="${side}">${ago ? `Il y a ${ago} s` : 'Maintenant'}${SERVICES.map(
        (s) => `<p><i class="cle" style="--c:${s.color}"></i>${s.name}<b>${value(history[i][s.id], chart.id, chart.unit)}</b></p>`,
      ).join('')}</div>`;
    }
    box.innerHTML = `<svg role="img" aria-label="Évolution sur ${WINDOW} secondes, valeurs actuelles dans la liste des services">${svg}</svg>${tip}`;
  }

  function render() {
    renderSummary();
    renderServices();
    renderRules();
    CHARTS.forEach(renderChart);
  }

  function step() {
    tick += 1;
    measure();
    evaluate();
    render();
  }

  $('pannes').innerHTML = FAULTS.map((f) => `<button type="button" class="btn" data-panne="${f.id}" aria-pressed="false">${f.label}</button>`).join('');
  $('pannes').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { panne } = button.dataset;
    if (!active.delete(panne)) active.add(panne);
    const on = active.has(panne);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? `Réparer : ${SERVICES.find((s) => s.id === FAULTS.find((f) => f.id === panne).service).name}` : FAULTS.find((f) => f.id === panne).label;
  });

  for (const chart of CHARTS) {
    const box = $(chart.id);
    const move = (event) => {
      hover[chart.id] = event.clientX - box.getBoundingClientRect().left;
      renderChart(chart);
    };
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerdown', move);
    box.addEventListener('pointerleave', () => {
      hover[chart.id] = null;
      renderChart(chart);
    });
  }

  $('notifs').innerHTML = '<li class="vide">Aucune notification pour le moment.</li>';
  for (let i = 0; i < WINDOW; i += 1) measure();
  render();
  setInterval(step, 1000);
  addEventListener('resize', render);
})();
