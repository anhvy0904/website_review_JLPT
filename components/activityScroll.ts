/** Include the activity switcher when it fits. Long activities start at their heading. */
export function revealActivity(target: string | HTMLElement, inset = 0) {
  const frame = requestAnimationFrame(() => {
    const el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el?.isConnected) return;
    const bounds = el.getBoundingClientRect();
    const top = inset + 16;
    const room = window.innerHeight - top - 16;
    const controls = el.previousElementSibling;
    const controlsTop = controls?.hasAttribute('data-activity-controls')
      ? controls.getBoundingClientRect().top : bounds.top;
    const start = bounds.bottom - controlsTop <= room ? controlsTop : bounds.top;
    const space = Math.max(0, room - (bounds.bottom - start));
    const destination = Math.max(0, window.scrollY + start - top - space / 2);
    // Keep a nearby lesson header intact if the whole exercise still fits.
    const fitsAtTop = window.scrollY + bounds.bottom <= window.innerHeight - 16;
    window.scrollTo({
      top: destination < 72 && fitsAtTop ? 0 : destination,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });
  return () => cancelAnimationFrame(frame);
}
