import {
  formatLogEntry,
  getLogEntries,
  subscribeToLogs,
  type LogEntry,
  type LogLevelName,
} from '../core/logging/logger';

export function setupLogViewer(): void {
  const openButton = required<HTMLButtonElement>('#showLogsButton');
  const countBadge = required<HTMLElement>('#logCountBadge');
  const dialog = required<HTMLDialogElement>('#logsDialog');
  const closeButton = required<HTMLButtonElement>('#closeLogsButton');
  const copyButton = required<HTMLButtonElement>('#copyAllLogsButton');
  const copyStatus = required<HTMLElement>('#logsCopyStatus');
  const searchInput = required<HTMLInputElement>('#logsSearch');
  const levelSelect = required<HTMLSelectElement>('#logsLevelFilter');
  const countLabel = required<HTMLElement>('#logsVisibleCount');
  const entriesContainer = required<HTMLElement>('#logsEntries');
  const showMoreButton = required<HTMLButtonElement>('#showMoreLogsButton');
  const pageSize = 100;
  let currentEntries: readonly LogEntry[] = [];
  let visibleLimit = pageSize;
  let renderTimer = 0;
  let updateTimer = 0;

  const render = (): void => {
    if (!dialog.open) return;
    const query = searchInput.value.trim().toLowerCase();
    const selectedLevel = levelSelect.value as 'all' | LogLevelName;
    const visible: LogEntry[] = [];
    for (let index = currentEntries.length - 1; index >= 0; index--) {
      const entry = currentEntries[index]!;
      if (selectedLevel !== 'all' && entry.level !== selectedLevel) continue;
      if (query && !JSON.stringify(entry).toLowerCase().includes(query)) continue;
      visible.push(entry);
    }

    countLabel.textContent = `${visible.length} / ${currentEntries.length} ENTRIES`;
    entriesContainer.replaceChildren();
    showMoreButton.hidden = visible.length <= visibleLimit;
    showMoreButton.textContent = `SHOW ${Math.min(pageSize, visible.length - visibleLimit)} MORE LOGS`;
    if (visible.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'logs-empty';
      empty.textContent =
        currentEntries.length === 0 ? 'No log entries yet.' : 'No log entries match these filters.';
      entriesContainer.append(empty);
      return;
    }
    visible.slice(0, visibleLimit).forEach((entry) => entriesContainer.append(createLogRow(entry)));
  };

  const scheduleRender = (): void => {
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, 120);
  };

  const scheduleLogUpdate = (): void => {
    if (updateTimer !== 0) return;
    updateTimer = window.setTimeout(() => {
      updateTimer = 0;
      countBadge.textContent = String(currentEntries.length);
      countBadge.hidden = currentEntries.length === 0;
      if (dialog.open) render();
    }, 120);
  };

  openButton.addEventListener('click', () => {
    visibleLimit = pageSize;
    dialog.showModal();
    render();
  });
  closeButton.addEventListener('click', () => dialog.close());
  showMoreButton.addEventListener('click', () => {
    visibleLimit += pageSize;
    render();
  });
  searchInput.addEventListener('input', () => {
    visibleLimit = pageSize;
    scheduleRender();
  });
  levelSelect.addEventListener('change', () => {
    visibleLimit = pageSize;
    render();
  });
  copyButton.addEventListener('click', async () => {
    const text = getLogEntries().map(formatLogEntry).join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copyUsingTemporaryField(text);
    }
    copyStatus.textContent = `COPIED ${getLogEntries().length} LOG ENTRIES`;
    window.setTimeout(() => (copyStatus.textContent = ''), 2400);
  });

  subscribeToLogs((entries) => {
    currentEntries = entries;
    scheduleLogUpdate();
  });
  dialog.addEventListener('close', () => window.clearTimeout(renderTimer));
}

function createLogRow(entry: LogEntry): HTMLElement {
  const row = document.createElement('article');
  row.className = `log-entry log-entry-${entry.level}`;
  const header = document.createElement('header');
  header.className = 'log-entry-header';
  const level = document.createElement('span');
  level.className = `log-level-badge log-level-${entry.level}`;
  level.textContent = entry.level.toUpperCase();
  const timestamp = document.createElement('time');
  timestamp.dateTime = entry.time;
  timestamp.textContent = entry.time;
  const scope = document.createElement('span');
  scope.className = 'log-entry-scope';
  scope.textContent =
    firstString(entry.fields.builderId, entry.fields.namespace, entry.fields.application) ?? 'WorldGen';
  header.append(level, timestamp, scope);

  const message = document.createElement('p');
  message.className = 'log-entry-message';
  message.textContent = entry.message;
  row.append(header, message);

  if (Object.keys(entry.fields).length > 0) {
    const details = document.createElement('details');
    details.className = 'log-entry-details';
    const summary = document.createElement('summary');
    summary.textContent = 'STRUCTURED DATA';
    let rendered = false;
    details.addEventListener('toggle', () => {
      if (rendered || !details.open) return;
      const pre = document.createElement('pre');
      pre.textContent = JSON.stringify(entry.fields, null, 2);
      details.append(pre);
      rendered = true;
    });
    details.append(summary);
    row.append(details);
  }
  return row;
}

function firstString(...values: unknown[]): string | undefined {
  return values.find((value): value is string => typeof value === 'string' && value.length > 0);
}

function copyUsingTemporaryField(text: string): void {
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  document.execCommand('copy');
  field.remove();
}

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required log viewer element was not found: ${selector}`);
  return element;
}
