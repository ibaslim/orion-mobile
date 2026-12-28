import { useState } from 'react';

import { asIocKind, iocKind, type IocKind } from '@/utils/ioc-builder';

/**
 * The open type tab (Domain, Username, IP...) over a stealer log search. It follows the text: each
 * change is detected again. A tab the user taps holds for the text it was tapped on, for values that
 * look like another type ("john.doe" is also a domain).
 */
export function useIocKind(text: string) {
  const [picked, setPicked] = useState<{ text: string; kind: IocKind } | null>(null);
  const current = text.trim();
  return {
    /** Null for a query built from several fields, which has no one type. */
    kind: picked?.text === current ? picked.kind : iocKind(current),
    pick: (kind: IocKind) => setPicked({ text: current, kind }),
    /** What to search for `query`: itself (its type is detected), or in the field of the tapped tab. */
    queryFor: (query: string) => (picked && query && picked.text === query ? asIocKind(query, picked.kind) : query),
  };
}
