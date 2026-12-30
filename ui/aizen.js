'use strict';

const Aizen = (() => {
  const canvas = document.getElementById('aizenEffects');
  const ctx = canvas.getContext('2d');
  const commandInput = document.getElementById('cmd');
  const commandBar = document.getElementById('command');
  const buttonBar = document.getElementById('buttonbar');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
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
    if (typing && previous?.typing && at - previous.at < 42) return;
    ripples.push({
      ...point, at, typing,
      duration: gentle ? 460 : 680,
      extent: gentle ? (typing ? 45 : 64) : (typing ? 87 : 138),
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
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const angle = i / 48 * tau;
      const swell = 1 + .021 * Math.sin(angle * 3 + phase) + .013 * Math.sin(angle * 7 - phase);
      const x = wave.x + Math.cos(angle) * radius * swell;
      const y = wave.y + Math.sin(angle) * radius * ratio * swell;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawWater(now) {
    const top = Math.min(buttonBar.getBoundingClientRect().top, commandBar.getBoundingClientRect().top);
    const bottom = commandBar.getBoundingClientRect().bottom;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, innerWidth, bottom - top);
    ctx.clip();
    for (const wave of ripples) {
      const age = now - wave.at, ratio = wave.typing ? .52 : .62;
      for (let ring = 0; ring < 3; ring++) {
        const delay = ring * 62;
        if (age < delay) continue;
        const progress = clamp((age - delay) / (wave.duration - delay), 0, 1);
        const radius = 4 + wave.extent * progress ** .73 * (1 - ring * .14);
        const opacity = (1 - progress) ** 1.25 * (1 - ring * .21);
        waterLine(wave, radius, ratio, age * .007 + ring);
        ctx.globalAlpha = opacity * .55;
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = '#7955e8';
        ctx.stroke();
        const light = ctx.createLinearGradient(wave.x - radius, wave.y - radius * ratio,
          wave.x + radius, wave.y + radius * ratio);
        light.addColorStop(0, '#b791ff30');
        light.addColorStop(.24, '#f1e8ff');
        light.addColorStop(.54, '#ab86f984');
        light.addColorStop(.77, '#d8c4ff');
        light.addColorStop(1, '#9a72f530');
        ctx.globalAlpha = opacity * .88;
        ctx.lineWidth = ring === 0 ? 1.45 : 1;
        ctx.strokeStyle = light;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function rayEdge(origin, dx, dy) {
    const x = dx < 0 ? (-16 - origin.x) / dx : (innerWidth + 16 - origin.x) / dx;
    const y = dy < 0 ? (-16 - origin.y) / dy : (innerHeight + 16 - origin.y) / dy;
    return Math.min(x, y);
  }

  function rayAt(ray, distance) {
    for (let i = 1; i < ray.points.length; i++) {
      const next = ray.points[i];
      if (distance <= next.distance) {
        const previous = ray.points[i - 1];
        return blend(previous, next, (distance - previous.distance) / (next.distance - previous.distance));
      }
    }
    return ray.points[ray.points.length - 1];
  }

  function crack(points, delay, width) {
    let length = 0;
    const ends = points.map((point, index) => {
      if (index) length += Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y);
      return length;
    });
    return { points, ends, length, delay, width };
  }

  function makeGlass(origin) {
    const rotation = Math.random() * tau;
    const rays = Array.from({ length: 16 }, (_, index) => {
      const angle = rotation + (index + (Math.random() - .5) * .53) * tau / 16;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const reach = rayEdge(origin, dx, dy) * (index % 3 === 0 ? 1.1 : .55 + Math.random() * .43);
      const points = [{ ...origin, distance: 0 }];
      for (const part of [.07, .16, .30, .48, .70, 1]) {
        const distance = reach * part;
        const bend = Math.min(12, distance * .13) * (Math.random() * 2 - 1);
        points.push({ x: origin.x + dx * distance - dy * bend, y: origin.y + dy * distance + dx * bend, distance });
      }
      return { points, reach, angle };
    });
    const lines = rays.map((ray, index) => crack(ray.points, (index % 4) * .021, index % 3 === 0 ? 1.35 : .95));
    const shards = [];
    let previous = rays.map(() => origin);
    for (const [band, radius] of [19, 44, 86, 151, 246].entries()) {
      const ring = rays.map(ray => {
        const distance = radius * (.75 + Math.random() * .47);
        return distance < ray.reach ? rayAt(ray, distance) : null;
      });
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, a = ring[i], b = ring[j];
        if (!a || !b || (band >= 2 && Math.random() < .21)) continue;
        const joint = blend(blend(a, b, .42 + Math.random() * .18), origin, .05 + Math.random() * .13);
        lines.push(crack([a, joint, b], .10 + band * .13, band < 2 ? 1.02 : .77));
        if (band > 0 && previous[i] && previous[j] && (i + band) % 2 === 0) {
          const points = [previous[i], a, joint, b, previous[j]];
          const center = blend(blend(a, b, .5), blend(previous[i], previous[j], .5), .44);
          const r = Math.hypot(center.x - origin.x, center.y - origin.y) || 1;
          shards.push({
            points, center, dx: (center.x - origin.x) / r, dy: (center.y - origin.y) / r,
            tilt: (Math.random() - .5) * .13, delay: .12 + band * .059,
          });
        }
      }
      previous = ring;
    }
    for (const [i, ray] of rays.entries()) {
      if (i % 2 || ray.reach < 58) continue;
      const start = rayAt(ray, ray.reach * (.32 + Math.random() * .29));
      const angle = ray.angle + (i % 4 === 0 ? .67 : -.73);
      const length = Math.min(150, ray.reach * (.15 + Math.random() * .23));
      const kink = { x: start.x + Math.cos(angle) * length * .47, y: start.y + Math.sin(angle) * length * .47 };
      const tip = { x: kink.x + Math.cos(angle + .21) * length * .53, y: kink.y + Math.sin(angle + .21) * length * .53 };
      lines.push(crack([start, kink, tip], .37, .74));
    }
    const gentle = reducedMotion.matches;
    return { origin, lines, shards, at: performance.now(), duration: gentle ? 550 : 900, gentle };
  }

  function shatter(target, event) {
    if (!enabled || document.hidden) return;
    const point = anchor(target, event);
    if (!point) return;
    ripples = [];
    glass = makeGlass(point);
    queue();
  }

  function drawShard(shard, progress, opacity) {
    const t = clamp((progress - shard.delay) / .72, 0, 1);
    if (!t) return;
    ctx.save();
    ctx.translate(shard.center.x + shard.dx * t * 21, shard.center.y + shard.dy * t * 21 + t * t * 31);
    ctx.rotate(shard.tilt * t);
    ctx.beginPath();
    for (const [i, point] of shard.points.entries()) {
      const x = point.x - shard.center.x, y = point.y - shard.center.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const sheen = ctx.createLinearGradient(-42, -50, 52, 59);
    sheen.addColorStop(0, '#f1e7ff72');
    sheen.addColorStop(.40, '#c9a2ff29');
    sheen.addColorStop(.72, '#4527790c');
    sheen.addColorStop(1, '#a183e539');
    ctx.globalAlpha = opacity * Math.min(1, t * 5);
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.strokeStyle = '#e0c7ff9b';
    ctx.lineWidth = .84;
    ctx.stroke();
    ctx.restore();
  }

  function drawGlass(now) {
    const { origin, lines, shards, at, duration, gentle } = glass;
    const age = now - at, progress = age / duration;
    const reveal = clamp(age / (gentle ? 175 : 245), 0, 1);
    const opacity = 1 - clamp((progress - .31) / .69, 0, 1);
    if (!gentle) {
      for (const shard of shards) drawShard(shard, progress, opacity);
    }
    if (age < 235) {
      const spread = 34 + reveal * 39;
      const glow = ctx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, spread);
      glow.addColorStop(0, '#f5e9ffe5');
      glow.addColorStop(.09, '#dac0ffad');
      glow.addColorStop(.43, '#9c62ed52');
      glow.addColorStop(1, '#8156e800');
      ctx.globalAlpha = (1 - age / 235) * (gentle ? .35 : .75);
      ctx.fillStyle = glow;
      ctx.fillRect(origin.x - spread, origin.y - spread, spread * 2, spread * 2);
    }
    for (const line of lines) {
      if (reveal <= line.delay) continue;
      const length = line.length * (reveal - line.delay) / (1 - line.delay);
      ctx.beginPath();
      ctx.moveTo(line.points[0].x, line.points[0].y);
      for (let i = 1; i < line.points.length; i++) {
        const point = line.points[i];
        if (line.ends[i] <= length) {
          ctx.lineTo(point.x, point.y);
        } else {
          const t = (length - line.ends[i - 1]) / (line.ends[i] - line.ends[i - 1]);
          const tip = blend(line.points[i - 1], point, t);
          ctx.lineTo(tip.x, tip.y);
          break;
        }
      }
      ctx.globalAlpha = opacity * .72;
      ctx.strokeStyle = '#120b218a';
      ctx.lineWidth = line.width + 2;
      ctx.stroke();
      ctx.globalAlpha = opacity * (gentle ? .67 : .92);
      ctx.strokeStyle = line.width > 1.2 ? '#f1e4ff' : '#d4b5fb';
      ctx.lineWidth = line.width;
      ctx.stroke();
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

  return { sync, ripple, inputRipple, shatter };
})();
