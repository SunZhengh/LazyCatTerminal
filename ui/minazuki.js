'use strict';

const Minazuki = (() => {
  const canvas = document.getElementById('minazukiBlood');
  const ctx = canvas.getContext('2d');
  const poolCanvas = document.getElementById('minazukiPool');
  const poolContext = poolCanvas.getContext('2d');
  const poolFloor = poolCanvas.parentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const floorFillMs = 6 * 60 * 1000, poolCapacityMs = 60 * 60 * 1000;
  // Positions and spans are fractions of the control's edge. Lower outlets are relative to their span.
  const profiles = [
    { selector: '#brandMark', origin: 'side', position: .26, edge: 'left', width: 4.7, period: 3650, delay: 0, fall: 22 },
    { selector: '#brandMark', origin: 'side', position: .68, edge: 'right', width: 2.5, period: 4820, delay: 420, fall: 14 },
    { selector: '#dropLink', origin: 'side', position: .36, edge: 'left', width: 2.8, period: 2460, delay: 170, fall: 12 },
    { selector: '#renewLink', origin: 'side', position: .69, edge: 'right', width: 1.9, period: 3900, delay: 560, fall: 16 },
    { selector: '#profilesBtn', origin: 'top', position: .34, faceDrift: -3.2, width: 2.9, period: 3520, delay: 300, fall: 13 },
    { selector: '#connect', origin: 'top', position: .68, faceDrift: 2.8, width: 3.3, period: 2920, delay: 120, fall: 17 },
    { selector: '#connect', origin: 'bottom', span: [.11, .46], outlets: [.28, .77], width: 2.1, period: 3320, delay: 510, fall: 10 },
    { selector: '#settings', origin: 'bottom', span: [.27, .78], outlets: [.69, .25], width: 2.3, period: 4350, delay: 690, fall: 9 },
    { selector: '#tabs .tab.active', origin: 'side', position: .49, edge: 'left', width: 3.1, period: 3120, delay: 80, fall: 8 },
    { selector: '#tabs .tab:not(.active)', origin: 'bottom', span: [.66, .87], outlets: [.58, .21], width: 1.8, period: 4280, delay: 500, fall: 6 },
    { selector: '#centerPane > main', origin: 'side', position: .09, edge: 'left', width: 4.2, period: 5450, delay: 150, fall: 14 },
    { selector: '#centerPane > main', origin: 'side', position: .33, edge: 'right', width: 3.1, period: 6240, delay: 440, fall: 11 },
    { selector: '#bars', origin: 'top', position: .81, edge: 'right', width: 1.8, period: 3860, delay: 450, fall: 8 },
    { selector: '#eol', origin: 'side', position: .57, edge: 'left', width: 2, period: 3080, delay: 350, fall: 10 },
    { selector: '#editBar', origin: 'side', position: .24, edge: 'right', width: 2.2, period: 3270, delay: 400, fall: 14 },
    { selector: '#command .prompt', origin: 'bottom', span: [.21, .69], outlets: [.43], width: 2.2, period: 3050, delay: 240, fall: 9 },
    { selector: '#send', origin: 'bottom', span: [.51, .91], outlets: [.66, .24], width: 3.3, period: 2390, delay: 210, fall: 14 },
    { selector: '#openLogs', origin: 'bottom', span: [.10, .37], outlets: [.31, .77], width: 1.8, period: 4040, delay: 600, fall: 7 },
  ];
  const shortcutOrigins = new Map([
    ['中断', { origin: 'side', position: .48, edge: 'left' }],
    ['回车', { origin: 'bottom', span: [.49, .81], outlets: [.72, .23] }],
    ['Tab', { origin: 'top', position: .34, faceDrift: -2.4 }],
    ['当前位置', { origin: 'top', position: .74, faceDrift: 4.2 }],
    ['列目录', { origin: 'side', position: .56, edge: 'right' }],
    ['当前时间', { origin: 'bottom', span: [.25, .68], outlets: [.42, .80] }],
  ]);
  const customShortcutOrigins = [
    { origin: 'top', position: .22, faceDrift: -2.7 },
    { origin: 'bottom', span: [.53, .82], outlets: [.65, .24] },
    { origin: 'side', position: .45, edge: 'right' },
    { origin: 'bottom', span: [.15, .46], outlets: [.34, .76] },
    { origin: 'top', position: .61, edge: 'right' },
    { origin: 'side', position: .61, edge: 'left' },
  ];

  let connectedAt = null, frame = 0, started = 0, lastPaint = 0, dirty = true;
  let poolWidth = 0, poolHeight = 0;
  let streams = [];
  const invalidate = () => { dirty = true; };
  const resize = new ResizeObserver(invalidate);
  const mutations = new MutationObserver(invalidate);

  function shortcutProfile(element, index) {
    const slot = index % customShortcutOrigins.length;
    const custom = customShortcutOrigins[slot];
    const offset = .012 * (Math.floor(index / customShortcutOrigins.length) % 11);
    const origin = shortcutOrigins.get(element.dataset.builtin) ?? (custom.span
      ? { ...custom, span: custom.span.map(position => position + offset) }
      : { ...custom, position: custom.position + offset });
    return {
      ...origin,
      width: 2 + (slot % 3) * .32, period: 2620 + slot * 169, delay: 190 + slot * 63, fall: 8 + slot % 4,
    };
  }

  function streamPath(rect, { edge, origin, position, faceDrift }) {
    const left = edge === 'left';
    const x = left ? rect.left + 1 : rect.right - 1;
    const inward = left ? 1 : -1;
    const top = rect.top + .7, bottom = rect.bottom - .7, height = bottom - top;
    const bend = Math.min(3, height * .16);
    const seamX = rect.left + 1 + (rect.width - 2) * position;
    const outlet = x + inward * bend;
    let coordinates;
    if (faceDrift !== undefined) {
      const drift = faceDrift * Math.min(1, rect.width / 42);
      coordinates = [
        [seamX, top],
        [seamX + drift * .14, top + height * .17],
        [seamX + drift * .45, top + height * .36],
        [seamX + drift * .27, top + height * .55],
        [seamX + drift * .77, top + height * .77],
        [seamX + drift, bottom],
      ];
    } else {
      const sideY = origin === 'side'
        ? Math.min(bottom - bend - .8, Math.max(top + bend, top + height * position))
        : top + bend;
      const descent = bottom - bend - sideY;
      const upper = origin === 'top' ? [
        [seamX, top],
        [outlet, top],
        [x + inward * bend * .34, top + bend * .23],
      ] : [];
      coordinates = [
        ...upper, [x, sideY],
        [x + inward * .32, sideY + descent * .28],
        [x - inward * .26, sideY + descent * .52],
        [x + inward * .48, sideY + descent * .75],
        [x, bottom - bend],
        [x + inward * bend * .32, bottom - bend * .3],
        [outlet, bottom],
      ];
    }
    let distance = 0;
    return coordinates.map(([px, py], index) => {
      if (index > 0) {
        const [previousX, previousY] = coordinates[index - 1];
        distance += Math.hypot(px - previousX, py - previousY);
      }
      return { x: px, y: py, distance };
    });
  }

  function measure() {
    dirty = false;
    const scale = Math.min(devicePixelRatio, 2);
    const width = Math.ceil(innerWidth * scale), height = Math.ceil(innerHeight * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    poolWidth = poolFloor.clientWidth;
    poolHeight = poolFloor.clientHeight;
    const poolPixelsWide = Math.ceil(poolWidth * scale), poolPixelsHigh = Math.ceil(poolHeight * scale);
    if (poolCanvas.width !== poolPixelsWide || poolCanvas.height !== poolPixelsHigh) {
      poolCanvas.width = poolPixelsWide;
      poolCanvas.height = poolPixelsHigh;
    }
    poolContext.setTransform(scale, 0, 0, scale, 0, 0);
    poolContext.lineJoin = poolContext.lineCap = 'round';

    const scrollBounds = new Map(['tabs', 'buttons'].map(id => {
      const element = document.getElementById(id);
      return [element, element.getBoundingClientRect()];
    }));
    function measureStream(element, profile, index) {
      const rect = element.getBoundingClientRect();
      const clip = scrollBounds.get(element.closest('#tabs, #buttons'));
      if (rect.width < 12 || rect.height < 12 || (clip && (rect.right <= clip.left || rect.left >= clip.right))) return null;
      const stream = {
        width: profile.width, fall: profile.fall, clip,
        delay: profile.delay + (index % 4) * 117,
        period: profile.period + (index % 5) * 153,
      };
      if (profile.origin === 'bottom') {
        const [left, right] = profile.span.map(position => rect.left + 1 + (rect.width - 2) * position);
        const fractions = right - left < 12 ? profile.outlets.slice(0, 1) : profile.outlets;
        const outlets = fractions.map(fraction => left + (right - left) * fraction);
        return { ...stream, lowerRim: { left, right, y: rect.bottom - .7, outlets } };
      }
      const path = streamPath(rect, profile);
      const pool = profile.origin === 'top' ? {
        fillTime: 650 + profile.width * 95,
        left: path[0].x - rect.left - 2,
        right: rect.right - path[0].x - 2,
        skew: (profile.faceDrift ?? (profile.edge === 'left' ? -1 : 1)) < 0 ? -.19 : .19,
      } : null;
      return {
        ...stream, path, pool,
        face: profile.faceDrift !== undefined,
      };
    }
    const controls = profiles.flatMap(profile => Array.from(document.querySelectorAll(profile.selector),
      (element, index) => measureStream(element, profile, index)));
    const shortcuts = Array.from(document.querySelectorAll('#buttons button'),
      (element, index) => measureStream(element, shortcutProfile(element, index), index));
    streams = controls.concat(shortcuts).filter(Boolean);
  }

  function pointAt(path, distance) {
    for (let i = 1; i < path.length; i++) {
      const to = path[i];
      if (to.distance < distance) continue;
      const from = path[i - 1];
      const t = (distance - from.distance) / (to.distance - from.distance);
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    }
    return path[path.length - 1];
  }

  function trace(path, start, end) {
    const from = pointAt(path, start), to = pointAt(path, end);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    for (const node of path) {
      if (node.distance > start && node.distance < end) ctx.lineTo(node.x, node.y);
    }
    ctx.lineTo(to.x, to.y);
    return to;
  }

  function stroke(color, width, alpha) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }

  function film(path, reach, width, phase, alpha) {
    if (reach < .25) return;
    const outer = [], inner = [];
    const count = Math.ceil(reach / 4);
    for (let i = 0; i <= count; i++) {
      const distance = reach * i / count;
      const point = pointAt(path, distance);
      const before = pointAt(path, Math.max(0, distance - 2));
      const after = pointAt(path, Math.min(reach, distance + 2));
      const dx = after.x - before.x, dy = after.y - before.y;
      const length = Math.hypot(dx, dy);
      const ripples = .66 + .16 * Math.sin(distance * .64) + .11 * Math.cos(distance * .29 - phase * 13);
      const thickening = .36 * Math.max(0, 1 - distance / 8) + .22 * Math.max(0, 1 - (reach - distance) / 5);
      const radius = width * (ripples + thickening) * .56;
      const x = dy / length * radius, y = -dx / length * radius;
      outer.push([point.x + x, point.y + y]);
      inner.push([point.x - x * .83, point.y - y * .83]);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#7b1122';
    ctx.beginPath();
    ctx.moveTo(...outer[0]);
    for (const point of outer.slice(1)) ctx.lineTo(...point);
    for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(...inner[i]);
    ctx.closePath();
    ctx.fill();
  }

  function drop(x, y, width, length, alpha) {
    // The neck tapers into a lower-heavy drop, with the reflection on its lit side.
    const liquid = ctx.createLinearGradient(x - width * .55, y, x + width * .66, y + length);
    liquid.addColorStop(0, '#36060c');
    liquid.addColorStop(.38, '#8c1726');
    liquid.addColorStop(.7, '#a32335');
    liquid.addColorStop(1, '#32060d');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = liquid;
    ctx.beginPath();
    ctx.moveTo(x - width * .16, y);
    ctx.bezierCurveTo(x - width * .18, y + length * .40, x - width * .63, y + length * .57, x - width * .59, y + length * .79);
    ctx.bezierCurveTo(x - width * .51, y + length * 1.11, x + width * .51, y + length * 1.07, x + width * .58, y + length * .79);
    ctx.bezierCurveTo(x + width * .60, y + length * .56, x + width * .21, y + length * .37, x + width * .15, y);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - width * .25, y + length * .58);
    ctx.quadraticCurveTo(x - width * .44, y + length * .72, x - width * .28, y + length * .85);
    stroke('#f29f9d', Math.max(.44, width * .14), alpha * .64);
  }

  function drawRimPool(stream, width, cycleTime, phase, returning) {
    const { x, y } = stream.path[0];
    const { fillTime, left, right, skew } = stream.pool;
    const residue = .13;
    const seed = returning ? residue : 0;
    const amount = phase < 0
      ? seed + (1 - seed) * cycleTime / fillTime
      : residue + (1 - residue) * Math.max(0, 1 - phase / .82) ** 1.55;
    if (amount < .015) return;

    // The wet rim widens before its meniscus sags over the lip.
    const spread = width * (.65 + 3.65 * Math.sqrt(amount));
    const a = Math.min(left, spread * (1 - skew));
    const b = Math.min(right, spread * (1 + skew));
    const rise = .3 + width * (.18 + amount * .47);
    const sag = Math.max(0, (amount - .68) / .32);
    const depth = width * (.1 + amount * .49 + sag * .48);
    const alpha = Math.min(.96, amount * 2.5 + .14);
    const liquid = ctx.createLinearGradient(0, y - rise, 0, y + depth);
    liquid.addColorStop(0, '#420a16');
    liquid.addColorStop(.37, '#9e293c');
    liquid.addColorStop(.7, '#791022');
    liquid.addColorStop(1, '#350711');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = liquid;
    ctx.beginPath();
    ctx.moveTo(x - a, y + .13);
    ctx.bezierCurveTo(x - a * .77, y - rise * .24, x - a * .42, y - rise, x - a * .11, y - rise * .88);
    ctx.bezierCurveTo(x + b * .28, y - rise * 1.24, x + b * .7, y - rise * .14, x + b, y + .13);
    ctx.bezierCurveTo(x + b * .79, y + depth * .24, x + b * .34, y + depth * .14, x + width * .37, y + depth * .73);
    ctx.bezierCurveTo(x + width * .17, y + depth * 1.21, x - width * .31, y + depth * 1.15, x - width * .51, y + depth * .62);
    ctx.bezierCurveTo(x - a * .43, y + depth * .17, x - a * .73, y + depth * .3, x - a, y + .13);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - a * .5, y - rise * .32);
    ctx.quadraticCurveTo(x - a * .17, y - rise * .87, x + b * .16, y - rise * .61);
    stroke('#e18b89', Math.max(.4, width * .15), alpha * .62);
  }

  function drawLowerOverflow(stream, phase, width, reduced, returning) {
    const { left, right, y, outlets } = stream.lowerRim;
    const residue = .16, fullAt = .28;
    const seed = returning ? residue : 0;
    const charge = phase < fullAt
      ? seed + (1 - seed) * phase / fullAt
      : residue + (1 - residue) * (1 - (phase - fullAt) / (1 - fullAt)) ** 1.3;
    if (charge < .018) return;

    // The whole seam fills in place. Beads hang from fixed spots as liquid clears the lip.
    const length = right - left;
    const level = width * (.13 + charge * .73);
    const depth = width * (.09 + charge * .39);
    const alpha = Math.min(.96, .12 + charge * 2.25);
    const liquid = ctx.createLinearGradient(0, y - level, 0, y + depth);
    liquid.addColorStop(0, '#490b17');
    liquid.addColorStop(.42, '#9d2840');
    liquid.addColorStop(.70, '#721023');
    liquid.addColorStop(1, '#300610');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = liquid;
    ctx.beginPath();
    ctx.moveTo(left, y + .08);
    ctx.bezierCurveTo(left + length * .16, y - level * .92, left + length * .27, y - level * .6,
      left + length * .49, y - level * .82);
    ctx.bezierCurveTo(left + length * .71, y - level * 1.13, right - length * .12, y - level * .52, right, y + .06);
    ctx.bezierCurveTo(right - length * .15, y + depth * .78, left + length * .62, y + depth * .60,
      left + length * .43, y + depth * .92);
    ctx.bezierCurveTo(left + length * .21, y + depth * .99, left + length * .09, y + depth * .32, left, y + .08);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(left + length * .13, y - level * .37);
    ctx.quadraticCurveTo(left + length * .29, y - level * .63, left + length * .43, y - level * .52);
    ctx.moveTo(left + length * .56, y - level * .59);
    ctx.quadraticCurveTo(left + length * .72, y - level * .88, left + length * .86, y - level * .35);
    stroke('#e38a93', Math.max(.36, width * .15), alpha * .56);

    outlets.forEach((x, index) => {
      const age = phase - fullAt - index * .16;
      if (age < 0) return;
      const hang = index === 0 ? .30 : .25;
      const beadWidth = width * (index === 0 ? 1.15 : .76);
      if (age < hang) {
        const growth = age / hang;
        drop(x, y - .3, beadWidth * (.36 + .64 * Math.sqrt(growth)),
          beadWidth * (.22 + 2.5 * growth ** .66), Math.min(.99, .53 + growth * .6));
      } else if (age < hang + .23) {
        const falling = (age - hang) / .23;
        const fall = stream.fall * (reduced ? .42 : 1);
        drop(x, y - .3 + fall * falling * falling, beadWidth * (1 - falling * .22),
          beadWidth * (2.72 - .96 * Math.sqrt(falling)), Math.min(.99, (1 - falling) * 2.25));
      }
    });
  }

  function drawRunoff(stream, phase, width, reduced) {
    const runoff = Math.min(phase / .62, 1);
    const bottom = stream.path[stream.path.length - 1];
    const reach = bottom.distance * (.4 * runoff + .6 * runoff * runoff);
    const wetness = (phase < .82 ? 1 : Math.max(.08, (1 - phase) / .18)) * (stream.face ? .86 : 1);
    // Keep a connected trail from the chosen seam to the moving front.
    const front = trace(stream.path, 0, reach);
    stroke('#2e050a', width + .9, wetness * .53);
    film(stream.path, reach, width, phase, wetness);
    if (reach > 2) {
      const glint = Math.min(reach, 3.5 + width * 1.6);
      trace(stream.path, reach - glint, reach);
      stroke('#cb5360', Math.max(.42, width * .22), wetness * .8);
    }

    const behind = pointAt(stream.path, Math.max(0, reach - 2));
    const descending = front.y - behind.y > Math.abs(front.x - behind.x);
    if (phase < .62 && reach > 8 && descending) {
      drop(front.x, front.y - width * .78, width * .71, width * 1.37, .92);
    } else if (phase >= .62 && phase < .79) {
      const swell = (phase - .62) / .17;
      drop(bottom.x, bottom.y - .6, width * (.61 + swell * .51), width * (1.05 + swell * 1.5), .98);
    } else if (phase >= .79 && phase < .97) {
      const falling = (phase - .79) / .18;
      const fall = stream.fall * (reduced ? .42 : 1);
      drop(bottom.x, bottom.y - .6 + fall * falling * falling, width * (1.12 - falling * .34),
        width * (2.55 - falling * .63), Math.min(1, (1 - falling) * 2.4));
    }
  }

  function draw(stream, elapsed, reduced) {
    const age = elapsed - stream.delay;
    if (age < 0) return;
    const fillTime = stream.pool?.fillTime ?? 0;
    const period = stream.period + fillTime;
    const cycleTime = age % period;
    const phase = (cycleTime - fillTime) / stream.period;
    const width = stream.width * (reduced ? .78 : 1);
    if (stream.clip) {
      const rise = stream.pool ? 3 : 0;
      ctx.save();
      ctx.beginPath();
      ctx.rect(stream.clip.left, stream.clip.top - rise, stream.clip.width, stream.clip.height + stream.fall + rise);
      ctx.clip();
    }
    if (stream.lowerRim) drawLowerOverflow(stream, phase, width, reduced, age >= period);
    else if (phase >= 0) drawRunoff(stream, phase, width, reduced);
    if (stream.pool) drawRimPool(stream, width, cycleTime, phase, age >= period);
    if (stream.clip) ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawBloodPool(now, reduced) {
    const ctx = poolContext, width = poolWidth, height = poolHeight;
    if (!width || !height) return;
    ctx.clearRect(0, 0, width + 1, height + 1);
    const elapsed = now - connectedAt;
    if (elapsed <= 0) return;
    // Keep the layer thin until it reaches both sides, then raise the level.
    const coverage = Math.min(1, elapsed / floorFillMs);
    const rise = Math.max(0, Math.min(1, (elapsed - floorFillMs) / (poolCapacityMs - floorFillMs)));
    const ceiling = .65, filmDepth = 2.5;
    const top = (height - filmDepth) * (1 - rise) + ceiling * rise;
    const depth = height - top;
    const basin = width * .38;
    const left = basin * (1 - coverage), right = basin + (width - basin) * coverage;
    const span = right - left;
    if (span < .35) return;
    const taper = Math.min(4.5, span * .25) * Math.min(1, (1 - coverage) * 15);
    const phase = reduced ? 0 : now;
    const swell = Math.min(.23, rise * 1.5, (top - ceiling) * .34);
    const surface = Array.from({ length: 65 }, (_, i) => {
      const t = i / 64;
      const x = left + taper + (span - taper * 2) * t;
      const ripple = .68 * Math.sin(x * .073 + phase * .00104) + .32 * Math.sin(x * .11 - phase * .00132);
      return { x, y: Math.max(ceiling, top + ripple * swell) };
    });
    const first = surface[0], last = surface[surface.length - 1];

    const blood = ctx.createLinearGradient(0, top, 0, height);
    blood.addColorStop(0, '#760d25');
    blood.addColorStop(.17, '#620a1e');
    blood.addColorStop(.51, '#490715');
    blood.addColorStop(1, '#31050e');
    ctx.beginPath();
    ctx.moveTo(left, height);
    ctx.quadraticCurveTo(left + taper * .45, first.y, first.x, first.y);
    for (const point of surface) ctx.lineTo(point.x, point.y);
    ctx.quadraticCurveTo(right - taper * .45, last.y, right, height);
    ctx.closePath();
    ctx.fillStyle = blood;
    ctx.fill();

    ctx.save();
    ctx.clip();
    const reflection = ctx.createLinearGradient(left, 0, right, 0);
    reflection.addColorStop(0, '#ce253900');
    reflection.addColorStop(.21, '#de334c32');
    reflection.addColorStop(.37, '#c5344c06');
    reflection.addColorStop(.68, '#dc455438');
    reflection.addColorStop(.85, '#bd233b11');
    reflection.addColorStop(1, '#b32a4000');
    ctx.fillStyle = reflection;
    ctx.fillRect(left, top - .25, span, depth);

    if (depth > 7 && !reduced) {
      for (const [position, interval] of [[.19, 2670], [.49, 3830], [.75, 3160]]) {
        const x = width * position;
        if (x < left + 12 || x > right - 12) continue;
        const y = top + Math.min(4, depth * .22);
        const pulse = ((phase + 530 * position) % interval) / interval;
        if (pulse > .55) continue;
        const amount = pulse / .55;
        ctx.beginPath();
        ctx.ellipse(x, y, 2 + amount * 17, .65 + amount * 1.9, 0, .10, Math.PI * 1.85);
        ctx.strokeStyle = 'rgba(229,100,122,' + (.23 * (1 - amount)) + ')';
        ctx.lineWidth = .66;
        ctx.stroke();
      }
    }

    const edgeLight = ctx.createLinearGradient(left, 0, right, 0);
    edgeLight.addColorStop(0, '#9f263953');
    edgeLight.addColorStop(.20, '#d04a5baf');
    edgeLight.addColorStop(.39, '#9c203548');
    edgeLight.addColorStop(.61, '#e76371a1');
    edgeLight.addColorStop(.84, '#ba344764');
    edgeLight.addColorStop(1, '#a4283b5b');
    ctx.beginPath();
    ctx.moveTo(first.x, first.y + .29);
    for (const point of surface) ctx.lineTo(point.x, point.y + .29);
    ctx.strokeStyle = edgeLight;
    ctx.lineWidth = .82;
    ctx.stroke();
    ctx.restore();
  }

  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (!dirty && now - lastPaint < 26) return;
    if (dirty) measure();
    lastPaint = now;
    ctx.clearRect(0, 0, innerWidth + 1, innerHeight + 1);
    const reduced = reducedMotion.matches;
    const elapsed = (now - started) * (reduced ? .56 : 1);
    drawBloodPool(now, reduced);
    for (const stream of streams) draw(stream, elapsed, reduced);
  }

  function start() {
    if (document.hidden || frame) return;
    dirty = true;
    started = performance.now();
    canvas.hidden = poolCanvas.hidden = false;
    for (const section of document.querySelectorAll('header, #tabs, main, #buttonbar, #command, footer')) resize.observe(section);
    for (const id of ['tabs', 'buttons', 'tabTransport']) {
      mutations.observe(document.getElementById(id), { attributes: true, childList: true, subtree: true });
    }
    frame = requestAnimationFrame(paint);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    resize.disconnect();
    mutations.disconnect();
    canvas.hidden = poolCanvas.hidden = true;
    canvas.width = 1;
    canvas.height = 1;
    poolCanvas.width = poolCanvas.height = 1;
    poolWidth = poolHeight = 0;
    streams = [];
  }

  function setConnection(since) {
    if (connectedAt !== since) {
      connectedAt = since;
      document.body.toggleAttribute('data-minazuki-live', since !== null);
      if (since === null) stop();
      else if (frame) drawBloodPool(performance.now(), reducedMotion.matches);
    }
    if (since !== null) {
      invalidate();
      start();
    }
  }

  window.addEventListener('resize', invalidate);
  for (const id of ['tabs', 'buttons']) document.getElementById(id).addEventListener('scroll', invalidate, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (connectedAt === null) return;
    if (document.hidden) stop(); else start();
  });
  reducedMotion.addEventListener('change', () => { started = performance.now(); });

  return { setConnection };
})();
