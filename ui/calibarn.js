'use strict';

const CalibarnEffects = (() => {
  const sky = document.getElementById('calibarnSpace');
  const skyContext = sky.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const prism = ['#e85a7e', '#edac46', '#79c95a', '#24c4ae', '#419cde', '#9a6fe0', '#e278c2'];
  const starlight = ['#a7c8f7', '#ddeaff', '#eee2bf', '#b8e2ee'];
  const edges = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const layers = new Map();
  const sources = new Map();
  let stars, starGlows, particleGlows;
  let enabled = false;
  let frame = 0;
  let lastPaint = 0;
  let nextScan = 0;

  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const source = sources.get(entry.target);
      if (source) source.visible = entry.intersectionRatio > 0;
    }
  }, {threshold: [0, .01]});

  function glow(color) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 32;
    const ctx = sprite.getContext('2d');
    const light = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    light.addColorStop(0, '#fafbff');
    light.addColorStop(.21, color);
    light.addColorStop(.46, color + 'aa');
    light.addColorStop(1, color + '00');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 32, 32);
    return sprite;
  }

  function createStars() {
    return Array.from({length: 235}, (_, index) => {
      const clustered = index >= 145;
      const prominent = index < 7;
      const x = clustered || prominent ? .40 + Math.random() * .60 : Math.random();
      const y = clustered ? .96 - .72 * x + (Math.random() + Math.random() - 1) * .42 : Math.random();
      const bright = index < 31;
      return {
        x, y, bright,
        shade: index % starlight.length,
        size: prominent ? 8 + Math.random() * 5 : bright ? 3.8 + Math.random() * 5.3 : .5 + Math.random() * .85,
        intensity: (.28 + Math.random() * .46) * (.48 + .52 * x),
        phase: Math.random() * 2 * Math.PI,
        frequency: (.8 + Math.random() * 1.2) / 1000,
      };
    });
  }

  function sizeCanvas(canvas, ctx, width, height) {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const pixelsWide = Math.round(width * scale), pixelsHigh = Math.round(height * scale);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    ctx.setTransform(pixelsWide / width, 0, 0, pixelsHigh / height, 0, 0);
  }

  function paintSpace(now, gentle) {
    const width = sky.clientWidth, height = sky.clientHeight;
    if (!width || !height) return;
    sizeCanvas(sky, skyContext, width, height);
    skyContext.clearRect(0, 0, width, height);
    for (const star of stars) {
      const x = star.x * width, y = star.y * height;
      if (star.bright) {
        const twinkle = Math.sin(star.phase + now * star.frequency * (gentle ? .55 : 1));
        skyContext.globalAlpha = star.intensity * (.69 + twinkle * (gentle ? .12 : .30));
        skyContext.drawImage(starGlows[star.shade], x - star.size / 2, y - star.size / 2, star.size, star.size);
      } else {
        skyContext.globalAlpha = star.intensity * .55;
        skyContext.fillStyle = starlight[star.shade];
        skyContext.fillRect(x, y, star.size, star.size);
      }
    }
    skyContext.globalAlpha = 1;
  }

  function refreshSources(now) {
    // Each open dialog has its own top-layer canvas so its buttons can emit over the modal.
    const roots = new Set([document.body, ...document.querySelectorAll('dialog[open]')]);
    for (const [root, layer] of layers) {
      if (roots.has(root)) continue;
      layer.canvas.remove();
      layers.delete(root);
    }
    for (const root of roots) {
      if (layers.has(root)) continue;
      const canvas = document.createElement('canvas');
      canvas.className = 'calibarn-particles';
      canvas.setAttribute('aria-hidden', 'true');
      root.append(canvas);
      layers.set(root, {canvas, ctx: canvas.getContext('2d'), particles: []});
    }

    const present = new Set();
    for (const button of document.querySelectorAll('button')) {
      const layer = layers.get(button.closest('dialog') || document.body);
      if (!layer) continue;
      const bounds = button.getBoundingClientRect();
      if (!bounds.width || !bounds.height || getComputedStyle(button).visibility !== 'visible') continue;
      present.add(button);
      if (!sources.has(button)) {
        sources.set(button, {
          visible: false,
          direction: Math.floor(Math.random() * edges.length),
          shade: Math.floor(Math.random() * prism.length),
          next: now + Math.random() * 150,
        });
        visibility.observe(button);
      }
      const source = sources.get(button);
      source.bounds = bounds;
      source.layer = layer;
      source.strength = button.disabled ? .58 : 1;
    }
    for (const button of sources.keys()) {
      if (present.has(button)) continue;
      visibility.unobserve(button);
      sources.delete(button);
    }
  }

  function emit(source, now, gentle) {
    const {left, top, width, height} = source.bounds;
    const [dx, dy] = edges[source.direction++ % edges.length];
    const offset = (Math.random() - .5) * .75;
    const distance = gentle ? 6 + Math.random() * 6 : 10 + Math.random() * 16;
    const drift = (Math.random() - .5) * distance * .55;
    source.layer.particles.push({
      x: left + width / 2 + dx * (width / 2 + 2) - dy * offset * width,
      y: top + height / 2 + dy * (height / 2 + 2) + dx * offset * height,
      dx: dx * distance - dy * drift,
      dy: dy * distance + dx * drift,
      start: now,
      life: 650 + Math.random() * 420,
      size: 5 + Math.random() * 5,
      strength: source.strength,
      sprite: particleGlows[source.shade++ % prism.length],
    });
    source.next = now + (gentle ? 230 : 125) + Math.random() * 100;
  }

  function paintParticles(now, gentle) {
    const width = window.innerWidth, height = window.innerHeight;
    for (const layer of layers.values()) {
      sizeCanvas(layer.canvas, layer.ctx, width, height);
      layer.ctx.clearRect(0, 0, width, height);
      layer.mask = new Path2D();
      layer.mask.rect(0, 0, width, height);
    }
    for (const source of sources.values()) {
      if (!source.visible) continue;
      const {left, top, width, height} = source.bounds;
      // Leave icons and button labels clear even when particles drift toward a nearby button.
      source.layer.mask.rect(left, top, width, height);
      if (now >= source.next) emit(source, now, gentle);
    }
    for (const {ctx, mask, particles} of layers.values()) {
      ctx.save();
      ctx.clip(mask, 'evenodd');
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const age = (now - p.start) / p.life;
        if (age >= 1) {
          particles.splice(i, 1);
          continue;
        }
        const travel = 1 - (1 - age) ** 1.5;
        const x = p.x + p.dx * travel, y = p.y + p.dy * travel;
        ctx.globalAlpha = Math.min(1, age * 7, (1 - age) * 1.8) * p.strength;
        ctx.drawImage(p.sprite, x - p.size / 2, y - p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now - lastPaint < 30) return;
    lastPaint = now;
    if (now >= nextScan) {
      refreshSources(now);
      nextScan = now + 140;
    }
    const gentle = reducedMotion.matches;
    if (!sky.hidden) paintSpace(now, gentle);
    paintParticles(now, gentle);
  }

  function syncFrame() {
    if (enabled && !document.hidden) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      frame = lastPaint = nextScan = 0;
    }
  }

  function enable(active, showSpace) {
    sky.hidden = !active || !showSpace;
    if (enabled === active) return;
    enabled = active;
    if (enabled) {
      if (!stars) {
        stars = createStars();
        starGlows = starlight.map(glow);
        particleGlows = prism.map(glow);
      }
    } else {
      visibility.disconnect();
      sources.clear();
      for (const {canvas} of layers.values()) canvas.remove();
      layers.clear();
    }
    syncFrame();
  }

  document.addEventListener('visibilitychange', syncFrame);
  return {enable};
})();
