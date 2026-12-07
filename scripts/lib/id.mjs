/**
 * A short, stable id for a restaurant: a slug of its name and region.
 * The id goes into links (?restoran=…) and into saved "visited" marks,
 * so it must not change from one data build to the next.
 */
export function idOf(r) {
  return slug(`${r.name} ${r.region}`);
}

export function slug(s) {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' ve ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
