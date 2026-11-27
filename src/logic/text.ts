/** Text for searching: lower case, no accents, apostrophes or dots, so "loreal" finds L'Oréal. */
export const searchable = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f’'.]/g, '');
