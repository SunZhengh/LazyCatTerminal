'use strict';

// GN-0000 theme artwork and current-session instrumentation.
const Gundam00 = (() => {
  const enamel = {
    white: '#faffff', pearl: '#c8dbf3', edge: '#759dce', blue: '#2465bf', blueDeep: '#174986',
    line: '#254c7a', gn: '#1acfb1', gnDeep: '#08796f', gnLight: '#b1fff2',
    antenna: '#ffde75', crest: '#db5b5c',
  };

  function pen(ctx) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    function armor(path, color, outline = true) {
      const plate = new Path2D(path);
      ctx.fillStyle = color;
      ctx.fill(plate);
      if (outline) {
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = enamel.line;
        ctx.stroke(plate);
      }
    }

    function seam(path, color, width = 1.65) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke(new Path2D(path));
    }

    function lens(x, y, radiusX, radiusY, color, outline = true) {
      ctx.beginPath();
      ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      if (outline) {
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = enamel.line;
        ctx.stroke();
      }
    }

    return {ctx, armor, seam, lens};
  }

  function drawTerminalCircuit(canvas) {
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);
    const {armor, seam, lens} = pen(ctx);
    const lineBlue = '#a3c3e8';
    const lineGreen = '#83cfc1';

    armor('M305 65H415L459 95 440 163 403 191H317L280 163 261 95Z', '#e8f2fc88', false);
    seam('M305 65H415L459 95 440 163 403 191H317L280 163 261 95Z', lineBlue, 1.25);
    seam('M316 80H404L434 101 419 149 391 171H329L301 149 286 101Z', '#b4cfe9', 1);
    seam('M339 100H381L397 123 381 148H339L323 123Z M342 112h36m-31 11h26m-31 11h36', lineGreen, 1.25);

    for (const mirrored of [false, true]) {
      ctx.save();
      if (mirrored) {
        ctx.translate(720, 0);
        ctx.scale(-1, 1);
      }

      armor('M24 95 55 58 109 49 151 64 189 96 169 156 120 191 64 180 28 155Z', '#e0edf980', false);
      seam('M24 95 55 58 109 49 151 64 189 96 169 156 120 191 64 180 28 155Z', lineBlue, 1.25);
      seam('M29 94 58 66 107 57 137 69 M35 151 69 171 116 182 159 152 M33 110v27m134-26 7-15', '#bad2eb', 1);
      lens(104, 119, 47, 47, '#f8fbff', false);
      lens(104, 119, 38, 38, '#dfedf985', false);
      seam('M104 73a46 46 0 1 0 0 92 46 46 0 1 0 0-92z M104 81a38 38 0 1 0 0 76 38 38 0 1 0 0-76z', lineBlue, 1.15);
      seam('M104 89a30 30 0 1 0 0 60 30 30 0 1 0 0-60z M104 105a14 14 0 1 0 0 28 14 14 0 1 0 0-28z', lineGreen, 1.15);
      seam('M104 70v9m0 80v9m-48-49h9m78 0h9', '#9abfde', 1.05);
      seam('M150 113H216L241 89H272 M150 124H226L247 104H288 M147 139H221L244 158H280', lineGreen, 1.35);
      seam('M92 52 109 28H197L253 65H303 M120 190l26 26h72l55-32h47', '#b9d1e9', 1);
      for (const [x, y] of [[217,113],[228,124],[218,139],[248,103],[241,157]]) lens(x, y, 2.2, 2.2, '#7ec3bd', false);

      ctx.restore();
    }
  }

  function particleSprite(color, haze, highlight = '#edfff8') {
    const image = document.createElement('canvas');
    image.width = image.height = 32;
    const ctx = image.getContext('2d');
    const light = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    light.addColorStop(0, highlight);
    light.addColorStop(.19, color);
    light.addColorStop(.43, haze);
    light.addColorStop(1, color + '00');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 32, 32);
    return image;
  }

  function createGnParticles(canvas) {
    const ctx = canvas.getContext('2d');
    const deck = canvas.parentElement;
    const drives = [...deck.querySelectorAll('.drive')];
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const sprites = [particleSprite('#087f70', '#20b8a0d4'), particleSprite('#159a81', '#2acdb0c9')];
    const transAmSprites = [particleSprite('#cf2679', '#ed519ccc', '#fff4fa'), particleSprite('#ec4c9a', '#ff7ab6cc', '#fff4fa')];
    const normal = {interval: 1 / 32, speedScale: 1, sway: 13};
    const gentle = {interval: 1 / 13, speedScale: .32, sway: 0};
    const particles = [];
    let emitters = [];
    let width = 0;
    let height = 0;
    let clipBottom = 0;
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let connected = false;

    function emit({x, y, radius, direction}) {
      const angle = (Math.random() - .5) * 2.65;
      const horizontal = Math.cos(angle) * direction;
      const vertical = Math.sin(angle);
      const rim = radius * (.93 + Math.random() * .18);
      const speed = 29 + Math.random() * 53;
      particles.push({
        x: x + horizontal * rim,
        y: y + vertical * rim,
        vx: horizontal * speed,
        vy: vertical * speed * .65 - 8,
        swirl: Math.random() * 6.28,
        size: 6 + Math.random() ** 2 * 7,
        age: 0,
        life: .52 + Math.random() * .86,
        shade: Math.floor(Math.random() * sprites.length),
      });
    }

    function paint(time) {
      const {interval, speedScale, sway} = motion.matches ? gentle : normal;
      const activeSprites = transAm ? transAmSprites : sprites;
      const step = last ? Math.min(.05, (time - last) / 1000) : 0;
      last = time;
      elapsed += step;
      while (elapsed >= interval) {
        for (const emitter of emitters) emit(emitter);
        elapsed -= interval;
      }

      ctx.clearRect(0, 0, width, height);
      for (let index = particles.length - 1; index >= 0; index--) {
        const particle = particles[index];
        particle.age += step;
        const remaining = particle.life - particle.age;
        if (remaining <= 0) {
          particles.splice(index, 1);
          continue;
        }

        particle.x += particle.vx * speedScale * step;
        particle.y += (particle.vy * speedScale + Math.sin(particle.swirl + particle.age * 6) * sway) * step;
        const edgeFade = Math.max(0, (clipBottom - particle.y) / 7);
        ctx.globalAlpha = Math.min(1, particle.age * 8, remaining * 3.1, edgeFade);
        const size = particle.size;
        ctx.drawImage(activeSprites[particle.shade], particle.x - size / 2, particle.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(paint);
    }

    function sync() {
      if (connected && !document.hidden && width > 0 && height > 0) {
        if (!frame) frame = requestAnimationFrame(paint);
        return;
      }
      cancelAnimationFrame(frame);
      frame = last = elapsed = 0;
      particles.length = 0;
      ctx.clearRect(0, 0, width, height);
    }

    function measure() {
      const bounds = canvas.getBoundingClientRect();
      const scale = Math.min(2, window.devicePixelRatio || 1);
      width = bounds.width;
      height = bounds.height;
      if (width > 0 && height > 0) {
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        clipBottom = 0;
        emitters = drives.map((drive, index) => {
          const rect = drive.getBoundingClientRect();
          clipBottom = Math.max(clipBottom, Math.min(height, rect.bottom - bounds.top + 9));
          return {
            x: rect.left - bounds.left + rect.width / 2,
            y: rect.top - bounds.top + rect.height / 2,
            radius: Math.min(rect.width, rect.height) / 2,
            direction: index === 0 ? -1 : 1,
          };
        });
        particles.length = 0;
      }
      sync();
    }

    const observer = new ResizeObserver(measure);
    observer.observe(deck);
    for (const drive of drives) observer.observe(drive);
    window.addEventListener('resize', measure);
    document.addEventListener('visibilitychange', sync);
    measure();

    return value => {
      if (connected === value) return;
      connected = value;
      sync();
    };
  }

  function driveFace(p, x, y, scale = 1, powered = true) {
    const {ctx, armor, seam, lens} = p;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    armor('M-14 -5 -10 -12 -3 -15 6 -14 12 -8 15 1 12 9 6 14 -5 14 -12 9 -15 2Z', enamel.pearl);
    armor('M-14 -5 -10 -12 -3 -15 6 -14 11 -9 4 -8 -5 -10 -10 -4Z', enamel.white);
    armor('M-12 9 -7 6 -2 10 7 9 12 5 12 9 6 14 -5 14Z', enamel.blue);
    lens(0, 0, 10, 10, enamel.blueDeep);
    lens(0, 0, 8, 8, powered ? enamel.gn : '#b2cadb');
    lens(0, 0, 4.4, 4.4, powered ? enamel.gnLight : '#e8f3f8', false);
    seam('M-7 -7 -4 -9 M7 7 4 9 M-1 -3 2 -1', enamel.white, 1.1);
    ctx.restore();
  }

  function drivePair(p, key) {
    const {armor, seam} = p;
    if (key === 'disconnect') {
      armor('M19 15H28V21H19Z M35 15H44V21H35Z', enamel.blue);
      seam('M30 13l4 10', enamel.line, 1.7);
    } else {
      armor('M16 14H48V22H16Z', enamel.blueDeep);
      seam('M20 18h24', enamel.gnLight, 2.4);
    }
    driveFace(p, 15, 18, .84);
    driveFace(p, 49, 18, .84, key !== 'disconnect');
    if (key === 'connect') {
      armor('M32 10 40 18 32 26 24 18Z', enamel.white);
      seam('M32 14v8m-4-4h8', enamel.gnDeep, 2.2);
    }
  }

  function helmet(p) {
    const {armor, seam} = p;
    armor('M13 10 16 7 28 7 33 10 35 16 38 21 36 28 31 32 26 35 18 35 12 32 7 28 6 21 9 16Z', enamel.pearl);
    armor('M13 10 17 7 27 7 32 11 32 17 26 19 18 19 12 17Z', enamel.white);
    armor('M16 11 20 8 25 8 29 11 26 16H17Z', enamel.blue);
    armor('M11 17 16 16 21 19H23L28 16 33 17 31 23 25 25H18L13 23Z', enamel.blueDeep);
    armor('M13 19 19 20 20 22 15 22Z M31 19 25 20 24 22 29 22Z', enamel.gn, false);
    armor('M7 21 12 17 13 23 16 28 14 31 9 28Z M37 21 32 17 31 23 28 28 30 31 35 28Z', enamel.white);
    armor('M14 24 19 23 22 21 25 23 30 24 28 31 25 34H19L16 31Z', enamel.white);
    seam('M17 27l3 1m-2 2 2 1m7-4-3 1m2 2-2 1', enamel.edge, 1.45);
    armor('M20 30H24L25 34 22 36 19 34Z', enamel.crest);
    armor('M22 16 17 12 7 5 5 3 7 9 13 14 19 19 22 21 25 19 31 14 37 9 39 3 37 5 27 12Z', enamel.antenna);
    armor('M19 14 22 11 25 14 24 18 22 20 20 18Z', enamel.crest);
    seam('M21 15h2', enamel.gnLight, 1.4);
  }

  function chest(p, key) {
    const {armor, seam} = p;
    armor('M2 10 11 5 21 8 32 5 42 10 38 22 33 26 29 32H15L10 26 6 22Z', enamel.pearl);
    armor('M2 10 11 5 21 8 16 14 12 21 8 22 5 16Z M42 10 32 5 22 8 28 14 32 21 36 22 39 16Z', enamel.blue);
    armor('M3 10 11 7 15 8 11 11 5 13Z M41 10 33 7 29 8 33 11 39 13Z', enamel.white, false);
    armor('M14 14 20 12H25L30 14 33 20 28 27H16L11 20Z', enamel.blueDeep);
    armor('M15 29 18 26H26L29 29 26 33H18Z', enamel.white);
    driveFace(p, 6.3, 13.8, .31);
    driveFace(p, 37.7, 13.8, .31);
    if (key === 'terminal') seam('M17 16l4 4-4 3m8 0h4', enamel.gnLight, 2);
    else seam('M16 21h3l2-4 3 6 2-2h3', enamel.gnLight, 1.9);
  }

  function driveSide(p) {
    const {armor, seam, lens} = p;
    armor('M4 13 14 7 26 7 30 12V25L26 30H14L4 24Z', enamel.pearl);
    armor('M4 13 14 7 26 7 27 12 17 13 10 17H4Z', enamel.white);
    armor('M4 20H12L18 24 27 24 26 30H14L4 24Z', enamel.blue);
    lens(27, 18.5, 7.4, 11.3, enamel.blueDeep);
    lens(29, 18.5, 5.2, 8.6, enamel.gn);
    lens(30, 18.5, 2.4, 4.2, enamel.gnLight, false);
    seam('M34 13q3 5 0 11m3-14q4 8 0 17m3-20q5 11 0 22', enamel.gnDeep, 1.5);
  }

  function drawIcon(key) {
    const canvas = document.createElement('canvas');
    const paired = ['twin', 'connect', 'disconnect'].includes(key);
    canvas.width = (paired ? 64 : 44) * 4;
    canvas.height = 38 * 4;
    const ctx = canvas.getContext('2d');
    ctx.scale(4, 4);
    const p = pen(ctx);
    const {armor, seam, lens} = p;
    switch (key) {
      case 'twin':
      case 'connect':
      case 'disconnect': drivePair(p, key); break;
      case 'settings': helmet(p); break;
      case 'terminal':
      case 'monitor': chest(p, key); break;
      case 'serial':
        armor('M11 24H33L36 29 32 34H12L8 29Z', enamel.white);
        driveFace(p, 22, 16, .87);
        seam('M15 31h.2m6.8 0h.2m6.8 0h.2', enamel.gnDeep, 2.5);
        break;
      case 'probe': driveSide(p); break;
      case 'reconnect':
        driveFace(p, 22, 19, .74);
        seam('M6 17Q6 8 13 5q11-5 20 4M34 21q0 10-9 13-10 3-17-4', enamel.blueDeep, 2.5);
        armor('M30 4 36 12 27 12Z M9 34 4 26 13 27Z', enamel.gn);
        break;
      case 'library':
        armor('M6 12 10 7H34L38 11 34 29H8L4 25Z', enamel.pearl);
        armor('M11 6 15 3H34L40 8 37 15H14L9 12Z', enamel.white);
        armor('M8 16 12 12H34L38 17 34 31H9L5 25Z', enamel.blue);
        armor('M13 17H32L30 26H13L10 22Z', enamel.white);
        seam('M15 20h12m-12 3h7', enamel.line, 1.65);
        lens(30, 22, 1.5, 1.5, enamel.gnDeep, false);
        break;
      case 'stop':
        driveFace(p, 22, 19, 1);
        armor('M17 14H27V24H17Z', enamel.blueDeep);
        seam('M20 17v4m4-4v4', enamel.white, 1.6);
        break;
      case 'chip':
        armor('M7 9 13 4H31L37 9V27L31 33H13L7 27Z', enamel.blue);
        armor('M12 11 16 8H28L32 12V25L28 29H16L12 25Z', enamel.white);
        lens(18, 18.5, 2.9, 4.3, enamel.gn);
        lens(26, 18.5, 2.9, 4.3, enamel.gn);
        seam('M4 13h3m-3 6h3m-3 6h3m30-12h3m-3 6h3m-3 6h3', enamel.line);
        break;
      case 'prompt':
        armor('M7 6 12 6 23 19 12 32H7L17 19Z', enamel.gn);
        seam('M25 29H36', enamel.gnDeep, 2.8);
        break;
      case 'send':
        armor('M5 14 13 7 24 9 30 15 29 22 24 28 13 30 5 24Z', enamel.white);
        armor('M6 17 13 13 23 14 26 20 21 24 12 25 6 22Z', enamel.blue);
        armor('M14 15H29L32 11 41 19 32 27 29 23H14L18 19Z', enamel.gn);
        seam('M7 12h3m-3 15h3M22 19h13', enamel.gnLight, 1.7);
        break;
    }
    return `url("${canvas.toDataURL()}")`;
  }

  const deck = document.getElementById('gundamDeck');
  const pattern = document.getElementById('gundamCircuit');
  const fields = document.getElementById('gundamParams');
  const linkState = document.getElementById('gundamLinkState');
  const rxRate = document.getElementById('gundamRxRate');
  const rx = document.getElementById('gundamRx');
  const tx = document.getElementById('gundamTx');
  const transAmThreshold = 15 * 1024;
  const rateWindowMs = 1000;
  const rxSamples = [];
  let setConnected;
  let gnEffects = false;
  let transAm = false;
  let sessionId = null;
  let state = null;
  let statusLabel = linkState.textContent;
  let poll = 0;
  let trafficEpoch = 0;

  function enable(enabled, showCircuit, useGnEffects = true) {
    const useGn = enabled && useGnEffects;
    const changed = gnEffects !== useGn;
    gnEffects = useGn;
    if (changed) resetRate();
    deck.hidden = !enabled;
    pattern.hidden = !gnEffects || showCircuit === false;
    document.getElementById('gundamParticles').hidden = !gnEffects;
    if (!gnEffects) setConnected?.(false);
    if (enabled) {
      if (gnEffects && !setConnected) {
        for (const key of ['twin', 'library', 'connect', 'settings', 'disconnect', 'reconnect', 'terminal', 'serial', 'probe', 'monitor', 'stop', 'chip', 'prompt', 'send']) {
          document.documentElement.style.setProperty('--gn-icon-' + key, drawIcon(key));
        }
        drawTerminalCircuit(pattern.querySelector('canvas'));
        setConnected = createGnParticles(document.getElementById('gundamParticles'));
      }
      if (changed && gnEffects && state === 'live') requestTraffic();
      return;
    }
    sessionId = state = null;
    deck.dataset.live = 'no';
    syncPoll();
  }

  function requestTraffic() {
    if (!deck.hidden && !document.hidden && sessionId) post('linkTraffic', {id: sessionId, trafficEpoch});
  }

  function syncPoll() {
    deck.dataset.pageHidden = document.hidden ? 'yes' : 'no';
    const watch = !deck.hidden && !document.hidden && sessionId && state === 'live';
    if (watch && !poll) poll = setInterval(requestTraffic, 300);
    if (!watch && poll) {
      clearInterval(poll);
      poll = 0;
    }
  }

  function formatBytes(bytes) {
    const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
    let value = bytes, index = 0;
    while (value >= 1024 && index < units.length - 1) {
      value /= 1024;
      index++;
    }
    return value.toFixed(index && value < 100 ? 1 : 0) + ' ' + units[index];
  }

  function writeCounter(target, bytes) {
    target.textContent = bytes == null ? '—' : formatBytes(bytes);
    if (bytes == null) target.removeAttribute('title');
    else target.title = bytes.toLocaleString(document.documentElement.lang) + ' B';
  }

  function updateLinkLabel() {
    const label = transAm ? 'TRANS-AM' : statusLabel;
    if (linkState.textContent !== label) linkState.textContent = label;
  }

  function showRate(bytesPerSecond) {
    const active = bytesPerSecond > transAmThreshold;
    if (active !== transAm) {
      transAm = active;
      document.body.classList.toggle('trans-am', active);
      updateLinkLabel();
    }
    rxRate.hidden = bytesPerSecond == null;
    if (!rxRate.hidden) {
      const label = 'RX ' + formatBytes(bytesPerSecond) + '/s';
      if (rxRate.textContent !== label) rxRate.textContent = label;
    }
  }

  function resetRate() {
    trafficEpoch++;
    rxSamples.length = 0;
    showRate(null);
  }

  function sampleRate(bytes, at) {
    if (!Number.isFinite(bytes) || !Number.isFinite(at)) return;
    const previous = rxSamples.at(-1);
    if (previous && at <= previous.at) return;
    if (previous && (bytes < previous.bytes || at - previous.at > rateWindowMs)) {
      rxSamples.length = 0;
      showRate(null);
    }
    rxSamples.push({bytes, at});
    const cutoff = at - rateWindowMs;
    while (rxSamples.length > 2 && rxSamples[1].at <= cutoff) rxSamples.shift();
    const [first, second] = rxSamples;
    const start = Math.max(first.at, cutoff);
    const elapsed = at - start;
    if (elapsed < 200) return;
    // A host sample spans the cutoff at most once. Interpolate it to the one-second boundary.
    const startBytes = start === first.at ? first.bytes
      : first.bytes + (second.bytes - first.bytes) * (start - first.at) / (second.at - first.at);
    showRate((bytes - startBytes) * 1000 / elapsed);
  }

  function updateLink(session, values, status) {
    if (deck.hidden) return;
    const id = session?.id ?? null;
    const next = session?.state ?? null;
    const changed = id !== sessionId || next !== state;
    if (changed) resetRate();
    if (!id || id !== sessionId || (next === 'wait' && next !== state)) {
      writeCounter(rx, id ? 0 : null);
      writeCounter(tx, id ? 0 : null);
    }
    sessionId = id;
    state = next;
    const live = state === 'live';
    deck.dataset.live = live ? 'yes' : 'no';
    setConnected?.(gnEffects && live);
    statusLabel = status;
    updateLinkLabel();
    fields.replaceChildren(...values.map(([key, value]) => {
      const cell = make('div');
      const detail = make('dd', String(value ?? '—'));
      detail.title = detail.textContent;
      cell.append(make('dt', key), detail);
      return cell;
    }));
    syncPoll();
    if (changed) requestTraffic();
  }

  function traffic(message) {
    if (deck.hidden || message.id !== sessionId || message.trafficEpoch !== trafficEpoch) return;
    writeCounter(rx, message.rx);
    writeCounter(tx, message.tx);
    if (gnEffects && state === 'live' && !document.hidden) sampleRate(message.rx, message.sampledAtMs);
  }

  document.addEventListener('visibilitychange', () => {
    resetRate();
    syncPoll();
    requestTraffic();
  });
  return {enable, updateLink, traffic};
})();
