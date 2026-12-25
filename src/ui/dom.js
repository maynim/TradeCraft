export const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
export const options = (o, v) =>
  Object.entries(o)
    .map(
      ([k, t]) =>
        '<option value="' + esc(k) + '" ' + (k === v ? 'selected' : '') + '>' + esc(t) + '</option>',
    )
    .join('');
