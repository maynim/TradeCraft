import { familyDefences, isTotal } from '../catalog/equipment';
import type { Category, Property } from '../catalog/model';
import type { State } from '../engine/model';
import { icon } from '../gems';
import { $, esc } from './dom';

function rangeFields(id: string, p: Property, s: State) {
  const total = isTotal(p);
  const fields = (['min', 'max'] as const).map((key) => {
    const hint = key === 'min' ? 'от' : 'до';
    const value = esc(s.properties?.[id]?.[key] ?? '');
    return `<input aria-label="${esc(p.label)} ${hint}" placeholder="${hint}" autocomplete="off"
      inputmode="${total && !p.decimal ? 'numeric' : 'decimal'}" data-property="${esc(id)}" data-bound="${key}" value="${value}">`;
  });
  const key = p.section === 'stats' ? id : p.key;
  return `<div class="propertyRange" data-key="${esc(key)}">
    <span>${total ? icon(key) : ''}${esc(p.label)}</span>${fields.join('')}</div>`;
}

export function renderProperties(c: Category, s: State) {
  const entries = Object.entries(c.properties ?? {});
  const extra = entries.filter(([, p]) => !isTotal(p));
  const allowed = familyDefences(c, s);
  // Imported searches may contain additional totals. Never hide an active filter.
  const totals = entries.filter(
    ([id, p]) => isTotal(p) && (!allowed || allowed.includes(id) || s.properties?.[id]),
  );
  ($('more') as HTMLDetailsElement).open = !!(
    s.rarity !== c.defaultRarity ||
    s.corrupt ||
    s.status !== 'available' ||
    extra.some(([id]) => s.properties?.[id])
  );
  $('properties')!.hidden = !extra.length;
  $('properties')!.innerHTML = extra.map(([id, p]) => rangeFields(id, p, s)).join('');
  $('totals')!.hidden = !totals.length;
  $('totalFields')!.innerHTML = totals.map(([id, p]) => rangeFields(id, p, s)).join('');
  setTotalsOpen(true);
}

export function setTotalsOpen(open: boolean) {
  $('toggleTotals')!.setAttribute('aria-expanded', String(open));
  $('totalFields')!.hidden = !open;
  $('totalSummary')!.hidden = open;
}

export function updateTotals(c: Category, s: State, invalid: Set<string>) {
  const summary: string[] = [];
  for (const [id, p] of Object.entries(c.properties ?? {})) {
    if (!isTotal(p)) continue;
    const { min, max } = s.properties?.[id] ?? {};
    const lo = min != null && min !== '',
      hi = max != null && max !== '';
    if (!lo && !hi) continue;
    const value = lo && hi ? min + '–' + max : lo ? '≥ ' + min : '≤ ' + max;
    const key = p.section === 'stats' ? id : p.key;
    summary.push(`<span data-key="${esc(key)}">${icon(key)}${esc(p.label)} ${esc(value)}</span>`);
  }
  for (const field of document.querySelectorAll<HTMLInputElement>('[data-property]')) {
    field.setAttribute('aria-invalid', String(invalid.has(field.dataset.property!)));
  }
  ($('clearTotals') as HTMLButtonElement).disabled = !summary.length;
  $('totalCount')!.hidden = !summary.length;
  $('totalCount')!.textContent = String(summary.length);
  $('totalSummary')!.innerHTML = summary.join('');
  return summary.length;
}
