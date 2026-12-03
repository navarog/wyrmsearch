import { useEffect, useRef, useState } from "react";
import { fromSearchParams, sameButText, toSearchParams } from "./address.mjs";

const readView = () => fromSearchParams(window.location.search);

// The view (search text, filters, sorting, "Has rulings") kept in the address
// bar, so that a link shows the same list, a reload keeps it and Back undoes
// the last change. Every change of a filter, the sorting or the switch is a
// step of its own. Typing is one step: the first letter adds an entry and the
// following letters replace it, so Back after a search goes back to the list
// before it, not one letter at a time. The first run only tidies the address
// that was opened (unknown or default parameters are dropped).
export default function useViewInAddress() {
  const [query, setQuery] = useState(readView);
  const previous = useRef(null);
  const typing = useRef(false);

  useEffect(() => {
    const before = previous.current;
    previous.current = query;
    const search = toSearchParams(query);
    if (search === window.location.search.replace(/^\?/, "")) return;
    const { pathname, hash } = window.location;
    const url = `${pathname}${search ? `?${search}` : ""}${hash}`;
    const textOnly = before !== null && sameButText(before, query);
    if (before === null || (textOnly && typing.current))
      window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    typing.current = textOnly;
  }, [query]);

  useEffect(() => {
    const onPopState = () => {
      typing.current = false;
      setQuery(readView());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return [query, setQuery];
}
