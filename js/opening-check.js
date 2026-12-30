/**
 * Decide se mostrare l'animazione di apertura. Sta fuori dai moduli perché deve girare
 * prima che la pagina si disegni: altrimenti si vedrebbe per un attimo la Home.
 */
(function () {
  const [navigation] = performance.getEntriesByType('navigation');
  // Se la pagina viene solo ricaricata l'animazione non si ripete.
  const isOpening = !navigation || navigation.type === 'navigate';
  const isPhoneShaped = matchMedia('(max-aspect-ratio: 3/4)').matches;
  const wantsMotion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isOpening && isPhoneShaped && wantsMotion) {
    document.documentElement.classList.add('is-opening');
    // La prima immagine serve subito; senza animazione non si scarica.
    const poster = document.createElement('link');
    poster.rel = 'preload';
    poster.as = 'image';
    poster.href = 'intro/poster.jpg';
    document.head.appendChild(poster);
  }
})();
