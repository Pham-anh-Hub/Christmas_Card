/**
 * Noel An Lành — Soft Winter Snow & Warm Gold Bokeh Dust
 * 3-layer depth snowfall rendered on a single fixed <canvas> at 60fps.
 * Automatically scales density for mobile/desktop and pauses when tab is hidden.
 */
(function () {
  function initSnowfall() {
    const canvas = document.getElementById('snow-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let rafId = null;
    let lastTime = 0;
    let elapsed = 0;

    function createSprite(isGold) {
      const size = 64;
      const half = size / 2;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d');
      const grad = octx.createRadialGradient(half, half, 0, half, half, half);
      if (isGold) {
        grad.addColorStop(0, 'rgba(254, 243, 199, 1)');
        grad.addColorStop(0.45, 'rgba(252, 211, 77, 0.65)');
        grad.addColorStop(1, 'rgba(252, 211, 77, 0)');
      } else {
        grad.addColorStop(0, 'rgba(255, 248, 244, 1)');
        grad.addColorStop(0.55, 'rgba(255, 232, 227, 0.55)');
        grad.addColorStop(1, 'rgba(255, 232, 227, 0)');
      }
      octx.fillStyle = grad;
      octx.fillRect(0, 0, size, size);
      return off;
    }

    const snowSprite = createSprite(false);
    const goldSprite = createSprite(true);

    function randomRange(min, max) {
      return min + Math.random() * (max - min);
    }

    function createParticle(layer, randomY) {
      const base = {
        layer,
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -randomRange(8, 36),
        phase: Math.random() * Math.PI * 2,
      };

      if (layer === 'far') {
        return {
          ...base,
          radius: randomRange(1.2, 2.2),
          speedY: randomRange(0.28, 0.52),
          driftX: randomRange(-0.1, 0.15),
          swayAmp: randomRange(0.18, 0.4),
          swaySpeed: randomRange(0.0005, 0.001),
          alpha: randomRange(0.22, 0.4),
          twinkleSpeed: 0,
          isGold: false,
        };
      }

      if (layer === 'mid') {
        return {
          ...base,
          radius: randomRange(2.6, 4.4),
          speedY: randomRange(0.52, 0.88),
          driftX: randomRange(-0.15, 0.22),
          swayAmp: randomRange(0.32, 0.65),
          swaySpeed: randomRange(0.0007, 0.0013),
          alpha: randomRange(0.42, 0.68),
          twinkleSpeed: 0,
          isGold: false,
        };
      }

      // Near warm gold bokeh dust
      return {
        ...base,
        radius: randomRange(5.0, 9.0),
        speedY: randomRange(0.32, 0.62),
        driftX: randomRange(-0.12, 0.18),
        swayAmp: randomRange(0.28, 0.55),
        swaySpeed: randomRange(0.0006, 0.0011),
        alpha: randomRange(0.2, 0.42),
        twinkleSpeed: randomRange(0.0014, 0.0026),
        isGold: true,
      };
    }

    function populateParticles() {
      const isMobile = width < 768;
      const total = isMobile ? 200 : 300;
      const farCount = Math.round(total * 0.45);
      const midCount = Math.round(total * 0.39);
      const goldCount = Math.max(16, total - farCount - midCount);

      particles = [];
      for (let i = 0; i < farCount; i++) particles.push(createParticle('far', true));
      for (let i = 0; i < midCount; i++) particles.push(createParticle('mid', true));
      for (let i = 0; i < goldCount; i++) particles.push(createParticle('gold', true));
    }

    function resize() {
      const prevMobile = width > 0 && width < 768;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nowMobile = width < 768;
      if (!particles.length || prevMobile !== nowMobile) {
        populateParticles();
      }
    }

    function drawParticle(p) {
      // Soft fade near bottom 12% of screen
      let edgeFade = 1;
      const fadeZone = height * 0.12;
      if (p.y > height - fadeZone) {
        edgeFade = Math.max(0, (height - p.y) / fadeZone);
      }

      let alpha = p.alpha * edgeFade;
      if (p.isGold && p.twinkleSpeed) {
        const twinkle = 0.68 + 0.32 * Math.sin(elapsed * p.twinkleSpeed + p.phase);
        alpha *= twinkle;
      }
      if (alpha <= 0.01) return;

      const sprite = p.isGold ? goldSprite : snowSprite;
      const diameter = p.radius * 2;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, p.x - p.radius, p.y - p.radius, diameter, diameter);
    }

    function tick(now) {
      if (!lastTime) lastTime = now;
      const dtMs = Math.min(now - lastTime, 50);
      lastTime = now;
      elapsed += dtMs;

      // Normalize speed to 60fps so 120Hz displays don't run twice as fast
      const step = dtMs / 16.6667;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.speedY * step;
        p.x += (p.driftX + Math.sin(elapsed * p.swaySpeed + p.phase) * p.swayAmp) * step;

        if (p.y - p.radius > height) {
          particles[i] = createParticle(p.layer, false);
          continue;
        }
        if (p.x < -p.radius * 2) p.x = width + p.radius;
        if (p.x > width + p.radius * 2) p.x = -p.radius;

        drawParticle(p);
      }

      rafId = window.requestAnimationFrame(tick);
    }

    function start() {
      if (rafId !== null) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });

    resize();
    start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSnowfall);
  } else {
    initSnowfall();
  }
})();
