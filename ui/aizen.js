'use strict';

const Aizen = (() => {
  const canvas = document.getElementById('aizenEffects');
  const ctx = canvas.getContext('2d');
  const commandInput = document.getElementById('cmd');
  const backdrop = new Image();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  const crackHold = 500;
  const glassFade = 410;
  let enabled = false, live = false, frame = 0;
  let ripples = [], glass = null;

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });

  function anchor(target, event) {
    if (!target) return null;
    const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : target;
    if (!rect.width || !rect.height) return null;
    const pointer = event && (event.type === 'pointerdown' || event.detail > 0) &&
      event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    return {
      x: clamp(pointer ? event.clientX : rect.left + rect.width / 2, 2, innerWidth - 2),
      y: clamp(pointer ? event.clientY : rect.top + rect.height / 2, 2, innerHeight - 2),
    };
  }

  function queue() {
    canvas.hidden = false;
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    ripples = [];
    glass = null;
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
  }

  function sync(active, connected) {
    if (!active) {
      if (enabled) stop();
      enabled = live = false;
      return;
    }
    enabled = true;
    if (!backdrop.getAttribute('src')) backdrop.src = 'icons/aizen-background.jpg';
    live = connected;
    if (!live && ripples.length) {
      ripples = [];
      if (!glass) stop();
    }
  }

  function addRipple(point, typing) {
    if (!point) return;
    const at = performance.now(), gentle = reducedMotion.matches;
    const previous = ripples[ripples.length - 1];
    if (typing && (ripples.length >= 7 || (previous?.typing && at - previous.at < 355))) return;
    const ratio = .92;
    const corner = Math.hypot(Math.max(point.x, innerWidth - point.x),
      Math.max(point.y, innerHeight - point.y) / ratio);
    const extent = corner * 1.075 + 22;
    const rings = gentle ? 5 : 7, gap = gentle ? 132 : 116;
    const travel = clamp(extent / (gentle ? 288 : 270) * 1000, 2280, 4100);
    ripples.push({
      ...point, at, typing, gentle, ratio, extent, rings, gap, travel,
      duration: travel + (rings - 1) * gap,
    });
    if (ripples.length > 9) ripples.shift();
    queue();
  }

  function ripple(element, event) {
    if (!enabled || !live || document.hidden || !element || element.disabled) return;
    addRipple(anchor(element, event), false);
  }

  function inputRipple() {
    if (!enabled || !live || commandInput.disabled || document.hidden) return;
    const rect = commandInput.getBoundingClientRect();
    const style = getComputedStyle(commandInput);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const typed = commandInput.value.slice(0, commandInput.selectionEnd);
    const caret = rect.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth)
      + ctx.measureText(typed).width - commandInput.scrollLeft;
    addRipple({ x: clamp(caret, rect.left + 3, rect.right - 3), y: rect.top + rect.height * .58 }, true);
  }

  function rippleTarget(event) {
    return event.target.closest?.('#cmd, #send, #buttonbar button');
  }

  document.addEventListener('pointerdown', event => {
    if (enabled && event.button === 0) ripple(rippleTarget(event), event);
  }, true);
  document.addEventListener('click', event => {
    if (enabled && event.detail === 0) ripple(rippleTarget(event));
  }, true);
  commandInput.addEventListener('input', inputRipple);
  commandInput.addEventListener('keydown', event => {
    if (!event.isComposing && event.key === 'Enter') inputRipple();
  }, true);

  function waterLine(wave, radius, ratio, phase) {
    const steps = clamp(Math.ceil(radius * .14), 48, 112);
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const angle = i / steps * tau;
      const swell = 1 + .013 * Math.sin(angle * 3 + phase) + .008 * Math.sin(angle * 7 - phase);
      const x = wave.x + Math.cos(angle) * radius * swell;
      const y = wave.y + Math.sin(angle) * radius * ratio * swell;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawWater(now) {
    ctx.save();
    const overlap = 1 / Math.sqrt(ripples.length);
    for (const wave of ripples) {
      const age = now - wave.at, { ratio } = wave;
      for (let ring = 0; ring < wave.rings; ring++) {
        const progress = (age - ring * wave.gap) / wave.travel;
        if (progress < 0 || progress >= 1) continue;
        const radius = 4 + wave.extent * progress ** .91;
        const fade = 1 - clamp((progress - .80) / .20, 0, 1);
        const opacity = fade ** .62 * (1 - progress * .34) * (1 - ring * .088) * (wave.gentle ? .79 : 1) * overlap;
        waterLine(wave, radius, ratio, age * .0016 + ring * .34);
        ctx.globalAlpha = opacity * .40;
        ctx.lineWidth = 5.1;
        ctx.strokeStyle = '#6444a9';
        ctx.stroke();
        const light = ctx.createLinearGradient(wave.x - radius, wave.y - radius * ratio,
          wave.x + radius, wave.y + radius * ratio);
        light.addColorStop(0, '#b791ff9c');
        light.addColorStop(.24, '#f1e8ff');
        light.addColorStop(.54, '#ab86f984');
        light.addColorStop(.77, '#d8c4ff');
        light.addColorStop(1, '#9a72f599');
        ctx.globalAlpha = opacity * .88;
        ctx.lineWidth = ring === 0 ? 1.7 : 1.25;
        ctx.strokeStyle = light;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function cutCell(polygon, seed, neighbor) {
    if (!polygon.length) return polygon;
    const dx = neighbor.x - seed.x, dy = neighbor.y - seed.y;
    const limit = (dx * dx + dy * dy) / 2;
    const distance = point => (point.x - seed.x) * dx + (point.y - seed.y) * dy - limit;
    const clipped = [];
    let previous = polygon[polygon.length - 1];
    let before = distance(previous);
    for (const point of polygon) {
      const after = distance(point);
      if ((before <= 0) !== (after <= 0)) {
        clipped.push(blend(previous, point, before / (before - after)));
      }
      if (after <= 0) clipped.push(point);
      previous = point;
      before = after;
    }
    return clipped;
  }

  function splitPane(origin, width, height, gentle) {
    const across = clamp(Math.round(width / (gentle ? 158 : 122)), 4, 8);
    const down = clamp(Math.round(height / (gentle ? 150 : 110)), 3, 6);
    const seeds = [origin];
    for (let row = 0; row < down; row++) {
      for (let col = 0; col < across; col++) {
        seeds.push({
          x: (col + .15 + Math.random() * .7) * width / across,
          y: (row + .15 + Math.random() * .7) * height / down,
        });
      }
    }
    // Fragment sizes are smaller near the strike on the same sheet of glass.
    const rotation = Math.random() * tau;
    const radii = gentle ? [18, 48] : [10, 24, 48, 82];
    radii.forEach((radius, ring) => {
      const count = 4 + ring;
      for (let i = 0; i < count; i++) {
        const angle = rotation + (i + ring * .36 + Math.random() * .4) * tau / count;
        const distance = radius * (.78 + Math.random() * .45);
        const point = { x: origin.x + Math.cos(angle) * distance, y: origin.y + Math.sin(angle) * distance };
        if (point.x > 0 && point.x < width && point.y > 0 && point.y < height &&
            seeds.every(seed => Math.hypot(seed.x - point.x, seed.y - point.y) > 3)) seeds.push(point);
      }
    });
    const corners = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
    return seeds.flatMap((seed, index) => {
      let cell = corners;
      for (const neighbor of seeds) {
        if (seed !== neighbor) cell = cutCell(cell, seed, neighbor);
      }
      if (cell.length < 3) return [];
      if (!gentle && cell.length >= 5 && index % 3 === 1) {
        const cut = Math.floor(cell.length / 2);
        return [cell.slice(0, cut + 1), [cell[0], ...cell.slice(cut)]];
      }
      return [cell];
    });
  }

  function reflectPane(width, height) {
    const texture = document.createElement('canvas');
    texture.width = width;
    texture.height = height;
    const reflection = texture.getContext('2d');
    const light = reflection.createLinearGradient(0, height, width * .68, 0);
    light.addColorStop(0, '#4e2a7870');
    light.addColorStop(.31, '#af80f143');
    light.addColorStop(.51, '#ead7ff81');
    light.addColorStop(.60, '#3520509a');
    light.addColorStop(1, '#b18af043');
    reflection.fillStyle = light;
    reflection.fillRect(0, 0, width, height);
    if (backdrop.complete && backdrop.naturalWidth) {
      const bounds = document.querySelector('main').getBoundingClientRect();
      const span = Math.min(bounds.width * .78, bounds.height * 16 / 9);
      if (span > 0 && bounds.height > 0) {
        reflection.globalAlpha = .5;
        reflection.drawImage(backdrop, bounds.right - span, bounds.top, span, bounds.height);
      }
    }
    return texture;
  }

  function prepareShard(polygon, origin, height, gravity, gentle, maxDistance) {
    const center = polygon.reduce((p, point) => ({ x: p.x + point.x / polygon.length, y: p.y + point.y / polygon.length }),
      { x: 0, y: 0 });
    const points = polygon.map(point => ({ x: point.x - center.x, y: point.y - center.y }));
    const dx = center.x - origin.x, dy = center.y - origin.y;
    const distance = Math.hypot(dx, dy);
    const direction = distance >= 2 ? { x: dx / distance, y: dy / distance } : { x: .6, y: -.8 };
    const speed = (gentle ? .48 : 1) * (110 + Math.random() * 132);
    const vx = direction.x * speed + (Math.random() - .5) * (gentle ? 29 : 72);
    const vy = direction.y * speed * .82 - (gentle ? 56 : 102) + (Math.random() - .5) * 76;
    const restAngle = (Math.random() - .5) * .83, restScale = .20 + Math.random() * .18;
    const down = Math.max(...points.map(p => (p.x * Math.sin(restAngle) + p.y * Math.cos(restAngle)) * restScale));
    const floor = Math.max(center.y, height - 5 - down - Math.random() * 17);
    const flight = (-vy + Math.sqrt(vy * vy + 2 * gravity * (floor - center.y))) / gravity;
    const rebound = clamp((vy + gravity * flight) * (gentle ? .105 : .19), 0, gentle ? 73 : 148);
    const left = Math.min(...polygon.map(p => p.x)), top = Math.min(...polygon.map(p => p.y));
    const width = Math.max(...polygon.map(p => p.x)) - left, length = Math.max(...polygon.map(p => p.y)) - top;
    const spin = (Math.random() < .5 ? -1 : 1) * (1.5 + Math.random() * (gentle ? 1.6 : 4.7));
    return {
      ...center, points, left, top, width, length, down, floor, vx, vy, flight, restAngle, restScale, spin,
      bounce: 2 * rebound / gravity, tilt: 2.3 + Math.random() * (gentle ? 1.9 : 5),
      delay: distance / maxDistance * .12,
    };
  }

  function makeImpactCracks(origin, width, height, gentle) {
    const angle = Math.random() * tau;
    const reach = clamp(Math.min(width, height) * .17, 32, 84);
    function fissure(start, direction, length, delay, lineWidth) {
      const dx = Math.cos(direction), dy = Math.sin(direction);
      const points = [start];
      for (const part of [.21, .43, .71, 1]) {
        const offset = (Math.random() - .5) * length * .18;
        points.push({ x: start.x + dx * length * part - dy * offset, y: start.y + dy * length * part + dx * offset });
      }
      return { points, delay, lineWidth };
    }
    const main = fissure(origin, angle, reach, 0, 1.35);
    const reverse = fissure(origin, angle + Math.PI + .19, reach * .78, 0, 1.17);
    const cracks = [
      main, reverse,
      fissure(origin, angle + 1.01, reach * .57, 16, .91),
      fissure(origin, angle - .47, reach * .46, 23, .88),
      fissure(main.points[2], angle - 1.12, reach * .36, 72, .78),
    ];
    if (!gentle) {
      cracks.push(fissure(reverse.points[2], angle + 2.25, reach * .37, 67, .82),
        fissure(origin, angle - 1.83, reach * .49, 31, .90));
    }
    return cracks;
  }

  function makeGlass(origin) {
    const at = performance.now();
    const width = innerWidth, height = innerHeight, gentle = reducedMotion.matches;
    const gravity = Math.max(1360, height * 3.62);
    const maxDistance = Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y)) || 1;
    const shards = splitPane(origin, width, height, gentle)
      .map(polygon => prepareShard(polygon, origin, height, gravity, gentle, maxDistance))
      .sort((a, b) => a.floor - b.floor);
    const fadeAt = Math.max(1110, ...shards.map(shard => (shard.delay + shard.flight + shard.bounce + .28) * 1000));
    return { origin, shards, gravity, gentle, reflection: reflectPane(width, height),
      cracks: makeImpactCracks(origin, width, height, gentle), at, fadeAt, duration: crackHold + fadeAt + glassFade };
  }

  function shatter(target, event) {
    if (!enabled || document.hidden) return;
    const point = anchor(target, event);
    if (!point) return;
    ripples = [];
    glass = makeGlass(point);
    queue();
  }

  function drawShard(shard, elapsed, opacity) {
    const age = elapsed - shard.delay;
    if (age < 0 || shard.width < 1 || shard.length < 1) return;
    const { gravity, reflection, gentle } = glass;
    const airtime = Math.min(age, shard.flight), settledFor = Math.max(0, age - shard.flight);
    const bounce = Math.min(settledFor, shard.bounce);
    const settling = clamp(settledFor / (shard.bounce + .18), 0, 1);
    const smooth = settling * (2 - settling);
    const angleInAir = shard.spin * airtime;
    const restAngle = shard.restAngle + Math.round((angleInAir - shard.restAngle) / tau) * tau;
    const angle = mix(angleInAir, restAngle, smooth);
    const squeeze = mix(.46 + .54 * Math.abs(Math.cos(shard.tilt * airtime)), shard.restScale, smooth);
    const slide = .16 * (1 - Math.exp(-settledFor * 4));
    const x = shard.x + shard.vx * (airtime + slide);
    const y = settledFor > 0
      ? shard.floor - .5 * gravity * bounce * (shard.bounce - bounce)
      : shard.y + shard.vy * airtime + .5 * gravity * airtime * airtime;
    const alpha = opacity * Math.min(1, .3 + age * 35) * (gentle ? .78 : 1);

    if (settling > .2) {
      ctx.beginPath();
      ctx.ellipse(x, shard.floor + shard.down + 2, Math.max(1, shard.width * .41), 2.4, 0, 0, tau);
      ctx.globalAlpha = alpha * settling * .54;
      ctx.fillStyle = '#0e0618';
      ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squeeze);
    ctx.rotate(angle);
    ctx.beginPath();
    shard.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.globalAlpha = alpha * .78;
    ctx.strokeStyle = '#21102ea0';
    ctx.lineWidth = 2.45;
    ctx.stroke();

    ctx.save();
    ctx.clip();
    ctx.globalAlpha = alpha * .96;
    ctx.drawImage(reflection, shard.left, shard.top, shard.width, shard.length,
      shard.left - shard.x, shard.top - shard.y, shard.width, shard.length);
    const sheen = ctx.createLinearGradient(-shard.width * .46, -shard.length * .52, shard.width * .39, shard.length * .49);
    sheen.addColorStop(0, '#fbf2ffd1');
    sheen.addColorStop(.24, '#d4b4ff62');
    sheen.addColorStop(.53, '#2d164c4d');
    sheen.addColorStop(.82, '#a777eb30');
    sheen.addColorStop(1, '#fbebff95');
    ctx.globalAlpha = alpha * (.74 + .26 * Math.abs(Math.cos(angle * 2)));
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.restore();

    ctx.globalAlpha = alpha * (.91 - settling * .17);
    ctx.strokeStyle = '#e8d4ffbd';
    ctx.lineWidth = 1.24;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(shard.points[0].x, shard.points[0].y);
    ctx.lineTo(shard.points[1].x, shard.points[1].y);
    ctx.globalAlpha = alpha * (.52 + .29 * Math.abs(Math.sin(angle + .8)));
    ctx.strokeStyle = '#faf0ffdc';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.restore();
  }

  function impactLight(origin, radius, alpha) {
    const glow = ctx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, radius);
    glow.addColorStop(0, '#f8edff');
    glow.addColorStop(.08, '#dfc0ffe8');
    glow.addColorStop(.4, '#9c62ed5b');
    glow.addColorStop(1, '#8156e800');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glow;
    ctx.fillRect(origin.x - radius, origin.y - radius, radius * 2, radius * 2);
  }

  function drawImpactCracks(age, opacity) {
    const { origin, cracks, gentle } = glass;
    if (age < 160) impactLight(origin, 19 + age * .058, (1 - age / 160) * (gentle ? .32 : .59) * opacity);
    for (const { points, delay, lineWidth } of cracks) {
      const growth = clamp((age - delay + 30) / 186, 0, 1) * (points.length - 1);
      if (growth <= 0) continue;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const fraction = clamp(growth - i + 1, 0, 1);
        if (!fraction) break;
        const tip = blend(points[i - 1], points[i], fraction);
        ctx.lineTo(tip.x, tip.y);
      }
      ctx.globalAlpha = opacity * .8;
      ctx.strokeStyle = '#180b2b';
      ctx.lineWidth = lineWidth + 1.9;
      ctx.stroke();
      ctx.globalAlpha = opacity * (gentle ? .82 : .95);
      ctx.strokeStyle = '#e7d3ff';
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawGlass(now) {
    const { origin, shards, at, fadeAt, gentle } = glass;
    const age = Math.max(0, now - at);
    if (age < crackHold) {
      drawImpactCracks(age, 1);
      return;
    }
    const falling = age - crackHold;
    if (falling < 95) drawImpactCracks(crackHold, 1 - falling / 95);
    const opacity = 1 - clamp((falling - fadeAt) / glassFade, 0, 1);
    for (const shard of shards) drawShard(shard, falling / 1000, opacity);
    if (falling < 170) {
      impactLight(origin, 25 + falling * .18, (1 - falling / 170) * (gentle ? .40 : .71));
    }
  }

  function paint(now) {
    frame = 0;
    ripples = ripples.filter(wave => now - wave.at < wave.duration);
    if (glass && now - glass.at >= glass.duration) glass = null;
    if (!enabled || document.hidden || (!ripples.length && !glass)) {
      stop();
      return;
    }
    const scale = Math.min(devicePixelRatio, 2);
    const width = Math.ceil(innerWidth * scale), height = Math.ceil(innerHeight * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, innerWidth + 1, innerHeight + 1);
    ctx.globalAlpha = 1;
    ctx.lineJoin = ctx.lineCap = 'round';
    if (ripples.length) drawWater(now);
    if (glass) drawGlass(now);
    frame = requestAnimationFrame(paint);
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden && enabled) stop(); });
  window.addEventListener('resize', () => { if (frame) stop(); });

  return { sync, ripple, inputRipple, shatter };
})();
