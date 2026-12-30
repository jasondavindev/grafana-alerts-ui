const app = document.querySelector('#app');
let events = null;
let loadError = '';

function element(tag, className, content) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (content !== undefined && content !== null) item.textContent = String(content);
  return item;
}

function value(object, key) {
  return object && typeof object === 'object' ? object[key] : undefined;
}

function alertItems() {
  return (events || []).flatMap((event, eventIndex) => {
    if (!event || typeof event !== 'object' || Array.isArray(event)) return [];
    const alerts = value(event, 'alerts');
    if (Array.isArray(alerts) && alerts.length) {
      return alerts.flatMap((alert, alertIndex) =>
        alert && typeof alert === 'object' && !Array.isArray(alert)
          ? [{ event, alert, eventIndex, alertIndex }]
          : []
      );
    }
    return [{ event, alert: {}, eventIndex, alertIndex: 0 }];
  }).reverse();
}

function status(item) {
  return String(value(item.alert, 'status') || value(item.event, 'status') || 'unknown').toLowerCase();
}

function statusLabel(name) {
  if (name === 'firing') return 'Firing';
  if (name === 'resolved') return 'Resolved';
  return name === 'unknown' ? 'Unknown' : name;
}

function badge(name) {
  return element('span', `badge ${name === 'firing' || name === 'resolved' ? name : 'other'}`, statusLabel(name));
}

function title(item) {
  return value(value(item.alert, 'labels'), 'alertname')
    || value(value(item.event, 'commonLabels'), 'alertname')
    || value(item.event, 'title')
    || `Webhook #${item.eventIndex + 1}`;
}

function summary(item) {
  return value(value(item.alert, 'annotations'), 'summary')
    || value(value(item.alert, 'annotations'), 'description')
    || value(value(item.event, 'commonAnnotations'), 'summary')
    || 'No description provided by Grafana.';
}

function formatDate(date) {
  if (!date || String(date).startsWith('0001-')) return null;
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
}

function notice(heading, description) {
  const box = element('div', 'notice');
  box.append(element('strong', '', heading), element('span', '', description));
  return box;
}

function errorBanner() {
  return loadError ? element('div', 'error', loadError) : null;
}

function renderList() {
  const items = alertItems();
  const heading = element('div', 'heading-row');
  const headingText = element('div');
  headingText.append(element('p', 'eyebrow', 'Event dashboard'), element('h1', '', 'Received alerts'));
  headingText.append(element('p', 'subtitle', 'Track alerts sent by Grafana webhooks.'));
  const refresh = element('button', 'refresh', '↻ Refresh');
  refresh.type = 'button';
  refresh.addEventListener('click', () => loadEvents(true));
  heading.append(headingText, refresh);
  app.append(heading);

  if (loadError) app.append(errorBanner());

  const stats = element('div', 'stats');
  for (const [label, count, className] of [
    ['Alerts', items.length, ''],
    ['Firing', items.filter(item => status(item) === 'firing').length, 'firing'],
    ['Resolved', items.filter(item => status(item) === 'resolved').length, 'resolved'],
  ]) {
    const stat = element('div', 'stat');
    stat.append(element('span', 'stat-label', label), element('strong', `stat-value ${className}`, count));
    stats.append(stat);
  }
  app.append(stats);

  const listHeading = element('div', 'list-heading');
  const webhookCount = (events || []).length;
  listHeading.append(element('h2', '', 'All alerts'), element('span', '', `${webhookCount} webhook${webhookCount === 1 ? '' : 's'} received`));
  app.append(listHeading);

  if (events === null) {
    app.append(notice('Loading alerts', 'Fetching events received by the webhook.'));
    return;
  }
  if (!items.length) {
    app.append(notice('No alerts yet', 'Alerts will appear here when Grafana sends a webhook.'));
    return;
  }

  const list = element('div', 'alert-list');
  for (const item of items) {
    const card = element('a', 'alert-card');
    card.href = `#/alert/${item.eventIndex}/${item.alertIndex}`;
    const top = element('div', 'card-top');
    top.append(badge(status(item)), element('span', 'arrow', '→'));
    const meta = element('div', 'card-meta');
    meta.append(element('span', '', `Webhook #${item.eventIndex + 1}`));
    if (value(item.event, 'receiver')) meta.append(element('span', '', `Receiver: ${item.event.receiver}`));
    const started = formatDate(value(item.alert, 'startsAt'));
    if (started) meta.append(element('span', '', `Started: ${started}`));
    card.append(top, element('div', 'card-title', title(item)), element('p', 'card-summary', summary(item)), meta);
    list.append(card);
  }
  app.append(list);
}

function keyValues(object) {
  const entries = object && typeof object === 'object' && !Array.isArray(object) ? Object.entries(object) : [];
  if (!entries.length) return element('p', 'muted', 'No data available.');
  const list = element('dl', 'kv');
  for (const [key, entry] of entries) {
    list.append(element('dt', '', key), element('dd', '', typeof entry === 'object' ? JSON.stringify(entry) : entry));
  }
  return list;
}

function panel(heading, contents, full = false) {
  const section = element('section', `panel${full ? ' full' : ''}`);
  section.append(element('h2', '', heading), contents);
  return section;
}

function safeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function renderDetail(eventIndex, alertIndex) {
  const back = element('a', 'back', '← All alerts');
  back.href = '#/';
  app.append(back);
  if (events === null) {
    if (loadError) app.append(errorBanner());
    app.append(notice('Loading alert', 'Fetching events received by the webhook.'));
    return;
  }
  const event = events[eventIndex];
  const alerts = value(event, 'alerts');
  const alert = Array.isArray(alerts) && alerts.length ? alerts[alertIndex] : {};
  if (!event || typeof event !== 'object' || Array.isArray(event) || !alert || typeof alert !== 'object' || Array.isArray(alert)) {
    app.append(notice('Alert not found', 'The webhook has no valid alert, or the events were cleared after a restart.'));
    return;
  }

  const item = { event, alert, eventIndex, alertIndex };
  app.append(element('p', 'eyebrow', `Webhook #${eventIndex + 1} · Alert #${alertIndex + 1}`));
  app.append(badge(status(item)), element('h1', 'detail-title', title(item)), element('p', 'detail-summary', summary(item)));

  const meta = element('div', 'detail-meta');
  if (event.receiver) meta.append(element('span', '', `Receiver: ${event.receiver}`));
  if (alert.startsAt && formatDate(alert.startsAt)) meta.append(element('span', '', `Started: ${formatDate(alert.startsAt)}`));
  if (alert.endsAt && formatDate(alert.endsAt)) meta.append(element('span', '', `Ended: ${formatDate(alert.endsAt)}`));
  if (alert.fingerprint) meta.append(element('span', '', `Fingerprint: ${alert.fingerprint}`));
  app.append(meta);

  const grid = element('div', 'detail-grid');
  grid.append(panel('Labels', keyValues(alert.labels || event.commonLabels)));
  grid.append(panel('Annotations', keyValues(alert.annotations || event.commonAnnotations)));

  if (alert.values && typeof alert.values === 'object') grid.append(panel('Values', keyValues(alert.values)));
  if (alert.valueString) grid.append(panel('Value details', element('p', 'message', alert.valueString)));

  const info = {
    State: event.state,
    Organization: alert.orgId ?? event.orgId,
    Rule: alert.ruleUID,
    Group: event.groupKey,
    'Truncated alerts': event.truncatedAlerts,
  };
  for (const key of Object.keys(info)) if (info[key] === undefined || info[key] === null || info[key] === '') delete info[key];
  if (Object.keys(info).length) grid.append(panel('Webhook information', keyValues(info), true));

  const links = element('div', 'links');
  for (const [label, url] of [
    ['Open in Grafana ↗', alert.generatorURL],
    ['Dashboard ↗', alert.dashboardURL],
    ['Panel ↗', alert.panelURL],
    ['Silence alert ↗', alert.silenceURL],
  ]) {
    const href = safeUrl(url);
    if (!href) continue;
    const link = element('a', '', label);
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    links.append(link);
  }
  if (links.childElementCount) grid.append(panel('Links', links, true));
  if (event.message) grid.append(panel('Grafana message', element('pre', 'message', event.message), true));

  const raw = element('details', 'raw');
  raw.append(element('summary', '', 'View full webhook JSON'), element('pre', '', JSON.stringify(event, null, 2)));
  grid.append(panel('Original payload', raw, true));
  app.append(grid);
}

function render() {
  app.replaceChildren();
  const match = location.hash.match(/^#\/alert\/(\d+)\/(\d+)$/);
  if (match) renderDetail(Number(match[1]), Number(match[2]));
  else renderList();
}

async function loadEvents(forceRender = false) {
  try {
    const response = await fetch('/alerts/grafana/webhooks', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const incoming = await response.json();
    if (!Array.isArray(incoming)) throw new Error('Invalid response');
    const changed = events === null || JSON.stringify(incoming) !== JSON.stringify(events);
    events = incoming;
    loadError = '';
    if (changed || forceRender) render();
  } catch {
    loadError = 'Could not load alerts. We will try again in a few seconds.';
    render();
  }
}

window.addEventListener('hashchange', render);
render();
loadEvents();
setInterval(loadEvents, 5000);
