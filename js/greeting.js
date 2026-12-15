/**
 * Trang Chúc Giáng Sinh — Scroll-Reveal Controller
 * Observes images (.reveal-media) and text blocks (.reveal-text) individually
 * so each image and wish unfolds slowly, clearly, and smoothly as the user scrolls.
 */
(function () {
  function initScrollReveal() {
    const revealTargets = document.querySelectorAll('.reveal-media, .reveal-text');
    if (!revealTargets.length || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('reveal-pending');
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.18,
        rootMargin: '0px 0px -70px 0px',
      }
    );

    revealTargets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.88) {
        el.classList.add('reveal-pending');
        observer.observe(el);
      } else {
        el.classList.add('is-visible');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollReveal);
  } else {
    initScrollReveal();
  }
})();
