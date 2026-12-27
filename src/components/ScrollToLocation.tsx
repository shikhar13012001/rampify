import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * React Router changes the page without moving the scroll position, so a link
 * near the bottom of one page opened the next page near its bottom, and
 * `/docs#captions` never reached its section. Back and forward are left to the
 * browser, which restores the old position.
 */
export function ScrollToLocation() {
  const { pathname, hash, key } = useLocation();
  const type = useNavigationType();

  useEffect(() => {
    if (type === 'POP') {
      // First load of a client-rendered page: the section did not exist when
      // the browser looked for it.
      if (key === 'default' && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash, key, type]);

  return null;
}
