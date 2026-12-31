/** How a list of tags and bookmarks is ordered (the browser UI and the exports share this). */
export type SortKey = 'alpha' | 'created' | 'modified' | 'native';

export interface SortOptions {
  sort: SortKey;
  reverse: boolean;
  tagsFirst: boolean;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/**
 * Order tags and bookmarks. `value` is the number sorted on for the non-alphabetical keys
 * (dates, native index); `alpha` compares names.
 */
export function orderEntries<T>(
  tags: T[],
  items: T[],
  o: SortOptions,
  get: { name: (x: T) => string; value: (x: T, isTag: boolean) => number },
): T[] {
  const mark = new Set(tags);
  const cmp = (a: T, b: T) => {
    const r = o.sort === 'alpha' ? collator.compare(get.name(a), get.name(b)) : get.value(a, mark.has(a)) - get.value(b, mark.has(b));
    return o.reverse ? -r : r;
  };
  if (o.tagsFirst) return [...[...tags].sort(cmp), ...[...items].sort(cmp)];
  return [...tags, ...items].sort(cmp);
}
