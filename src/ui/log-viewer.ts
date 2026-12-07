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
  let currentEntries: readonly LogEntry[] = [];

  const render = (): void => {
    const query = searchInput.value.trim().toLowerCase();
    const selectedLevel = levelSelect.value as 'all' | LogLevelName;
    const visible = currentEntries
      .filter((entry) => selectedLevel === 'all' || entry.level === selectedLevel)
      .filter((entry) => query.length === 0 || JSON.stringify(entry).toLowerCase().includes(query))
      .slice()
      .reverse();

    countLabel.textContent = `${visible.length} / ${currentEntries.length} ENTRIES`;
    entriesContainer.replaceChildren();
    if (visible.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'logs-empty';
      empty.textContent =
        currentEntries.length === 0 ? 'No log entries yet.' : 'No log entries match these filters.';
      entriesContainer.append(empty);
      return;
    }
    visible.forEach((entry) => entriesContainer.append(createLogRow(entry)));
  };

  openButton.addEventListener('click', () => dialog.showModal());
  closeButton.addEventListener('click', () => dialog.close());
  searchInput.addEventListener('input', render);
  levelSelect.addEventListener('change', render);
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
    countBadge.textContent = String(entries.length);
    countBadge.hidden = entries.length === 0;
    render();
  });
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
    const pre = document.createElement('pre');
    pre.textContent = JSON.stringify(entry.fields, null, 2);
    details.append(summary, pre);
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
