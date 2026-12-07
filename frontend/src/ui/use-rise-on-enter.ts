import { useEffect, useRef } from 'react';

/**
 * An element rises as it first enters the screen (GUEST_INVITATION §10, design PD-142, PD-218).
 * Nothing starts hidden and no state changes: only the class `section-rise`, on an element that was
 * below the screen when the page opened, whose CSS moves it and does nothing under
 * `prefers-reduced-motion`. Without an observer, it simply stands. The invitation's sections and
 * the front page's bands use it.
 */
export function useRiseOnEnter<T extends HTMLElement>() {
  const element = useRef<T>(null);
  useEffect(() => {
    const target = element.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    let isFirst = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        if (!isFirst) target.classList.add('section-rise');
        observer.disconnect();
      }
      isFirst = false;
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return element;
}
