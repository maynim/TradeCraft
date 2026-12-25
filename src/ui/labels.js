export const standard = (m) => m.id.startsWith('explicit.');
export const desecrated = (m) => m.id.startsWith('desecrated.');
export const groupName = (m) => (m.nodeType === 1 ? 'Малые · ' : m.nodeType === 2 ? 'Значимые · ' : '');
export const special = (m) =>
  desecrated(m)
    ? 'Desecrated · '
    : m.slot === 'E'
      ? 'Corrupted · '
      : m.slot === 'I'
        ? 'Implicit · '
        : m.slot === 'R'
          ? 'Руна · '
          : '';
export const badge = (m) =>
  '<span class="badge ' +
  (desecrated(m) ? 'D' : m.slot) +
  '" title="' +
  (desecrated(m) ? 'Desecrated · ' : '') +
  {
    P: 'Префикс',
    S: 'Суффикс',
    PS: 'Префикс или суффикс',
    E: 'Осквернение',
    I: 'Собственное свойство базы',
    R: 'Вставленная руна',
  }[m.slot] +
  '">' +
  (m.slot === 'E' ? '✧' : m.slot) +
  '</span>';
