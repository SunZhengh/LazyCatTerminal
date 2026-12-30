'use strict';

// Original control artwork based on the named mobile suits' silhouettes and materials.
const MobileSuitThemes = (() => {
  const suits = {
    strike: {
      model: 'ZGMF-X20A',
      terminal: {cursor:'#245a96',selectionBackground:'#bfd8f7',selectionInactiveBackground:'#dbe8f9',selectionForeground:'#183651'},
      ink: {plate:'#f6f8fb',shade:'#aebed2',edge:'#182c4d',armor:'#2963ac',core:'#172b47',trim:'#e4b448',energy:'#68e1f4',mark:'#c9434c'},
      helmet: [
        ['plate','M9 19 10 12 16 8H28L34 12 35 19 38 23 36 30 31 31 26 36H18L13 31 8 30 6 23Z'],
        ['shade','M8 22 13 18 17 22 14 30 9 28Z M36 22 31 18 27 22 30 30 35 28Z'],
        ['armor','M12 13 17 9H27L32 13 29 17H15Z'],
        ['core','M12 17 18 16 22 19 26 16 32 17 31 23 25 26H19L13 23Z'],
        ['#a9efba','M13 19 19 20 20 22 15 21Z M31 19 25 20 24 22 29 21Z'],
        ['plate','M15 25 19 23 22 21 25 23 29 25 27 32 24 35H20L17 32Z'],
        ['trim','M22 17 16 12 5 4 8 11 17 19 22 22 27 19 36 11 39 4 28 12Z'],
        ['mark','M19 14 22 11 25 14 24 18 22 21 20 18Z M20 30H24L25 34 22 36 19 34Z'],
      ],
      seams: 'M17 27l3 1m-2 2 2 1m7-4-3 1m2 2-2 1M11 25l2 2m18 0 2-2',
      module: [
        ['plate','M3 27 14 10 38 4 34 12 29 17 40 14 37 21 25 27 20 32 8 34Z'],
        ['armor','M5 26 15 12 35 6 28 15 19 21 36 17 33 21 22 26 17 31Z'],
        ['trim','M7 28 14 27 18 23 21 24 16 30 9 32Z'],
        ['energy','M16 16 20 13 32 9 22 17 18 20Z'],
      ],
    },
    barbatos: {
      model: 'ASW-G-08',
      terminal: {cursor:'#ffcf52',selectionBackground:'#385681',selectionInactiveBackground:'#2f435d',selectionForeground:'#fff6eb'},
      ink: {plate:'#f5ebda',shade:'#c8b7a2',edge:'#29364b',armor:'#334574',core:'#253044',trim:'#fac638',energy:'#ff7182',mark:'#b4394a'},
      helmet: [
        ['shade','M11 17 13 11 17 8 28 8 33 12 34 19 38 23 34 30 30 30 23 36H19L13 31 9 30 6 23Z'],
        ['armor','M12 14 17 8H28L33 12 31 16 25 19H18Z'],
        ['plate','M8 22 12 16 18 17 18 23 15 31 11 28Z M36 22 32 16 26 17 26 23 29 31 33 28Z'],
        ['core','M13 18 20 19 22 21 24 19 31 18 29 25 25 26H19L15 25Z'],
        ['energy','M13 19 20 21 19 23 15 22Z M31 19 24 21 25 23 29 22Z'],
        ['plate','M16 25 20 23 22 22 24 23 28 25 27 30 24 33 22 37 20 34 17 31Z'],
        ['trim','M21 17 13 12 7 8 4 4 4 10 10 15 17 18 21 22 23 22 27 18 34 15 40 10 40 4 37 8 31 12 23 17Z M12 15l5 2-3-7Z M32 15l-5 2 3-7Z'],
        ['mark','M19 14 22 11 25 14 24 19 22 22 20 19Z M20 30H24L25 34 22 36 19 34Z'],
      ],
      seams: 'M17 29l3 2m7-2-3 2M11 19l2-2m18 0 2 2',
      module: [
        ['core','M4 17 10 7H20L24 10 36 6 41 12 37 29 28 32H10L4 28Z'],
        ['plate','M5 15 11 8H19L23 13H30L37 8 39 13 36 20 29 23H10Z'],
        ['armor','M7 24 14 20H31L37 17 35 28 29 32H11L7 29Z'],
        ['trim','M9 23l5 2-1 8-4 3-1-7z M16 24l5 2-2 8-4 2 1-8z M24 24l5 1-2 8-5 3 2-8z M31 22l5 1-2 7-6 4 2-8z'],
        ['mark','M8 17 11 16 15 17 12 19Z M22 16H33L31 19H23Z'],
      ],
    },
    unicorn: {
      model: 'RX-0',
      terminal: {cursor:'#9b2755',selectionBackground:'#f3cade',selectionInactiveBackground:'#f4e0ea',selectionForeground:'#592638'},
      ink: {plate:'#f8fbfe',shade:'#bdc9d7',edge:'#34475d',armor:'#e2e8ef',core:'#303748',trim:'#edbe64',energy:'#ef526c',mark:'#c02c4d'},
      helmet: [
        ['plate','M11 16 15 9 19 7H25L29 9 33 16 35 18 36 27 33 30 28 32 26 36H18L16 32 11 30 8 27 9 18Z'],
        ['mark','M11 19 16 16 19 20 16 30 13 30Z M33 19 28 16 25 20 28 30 31 30Z'],
        ['shade','M10 20 14 19 17 22 14 27 11 26Z M34 20 30 19 27 22 30 27 33 26Z'],
        ['core','M14 17 20 18 22 19 24 18 30 17 29 23 25 26H19L15 23Z'],
        ['#a6ecc7','M15 19 20 20 20 22 17 21Z M29 19 24 20 24 22 27 21Z'],
        ['plate','M17 25 20 23 22 21 24 23 27 25 26 32 24 36H20L18 32Z'],
        ['trim','M21 20 15 11 9 2 16 6 21 13 22 16 23 13 28 6 35 2 29 11 23 20Z'],
        ['mark','M20 14 22 11 24 14 23 18 22 20 21 18Z M20 32H24L23 35H21Z'],
      ],
      seams: 'M18 27l2 2m6-2-2 2M12 28l2 1m16 0 2-1',
      module: [
        ['shade','M7 15 14 5H30L37 15 38 25 31 33H13L6 25Z'],
        ['plate','M8 15 15 6H29L36 15 34 27 29 32H15L10 27Z'],
        ['mark','M12 16 17 12H27L32 16 31 24 26 28H18L13 24Z'],
        ['energy','M14 17 18 14H26L30 17 29 23 25 26H19L15 23Z'],
        ['plate','M19 4H25L26 12 22 16 18 12Z M19 26 22 23 25 26 24 32H20Z'],
      ],
    },
    calibarn: {
      model: 'X-EX01',
      terminal: {cursor:'#9be8dd',selectionBackground:'#345875',selectionInactiveBackground:'#243d55',selectionForeground:'#f2f8ff'},
      ink: {plate:'#f9fdfc',shade:'#ccd9dd',edge:'#465766',armor:'#e2eaf0',core:'#43576a',trim:'#a890d5',energy:'#8ef0d1',mark:'#d187b5'},
      helmet: [
        ['shade','M9 23 11 14 15 9 20 7H25L30 9 34 14 35 22 39 25 33 31 29 33 25 36H19L15 33 11 31 5 25Z'],
        ['plate','M12 16 16 11 20 8H25L30 11 33 16 31 24 27 27H17L13 24Z'],
        ['core','M12 18 18 17 22 19 26 17 32 18 30 23 25 25H19L14 23Z'],
        ['energy','M13 19 19 20 19 22 15 21Z M31 19 25 20 25 22 29 21Z'],
        ['plate','M5 25 11 20 14 26 17 30 13 33 8 29Z M39 25 33 20 30 26 27 30 31 33 36 29Z'],
        ['plate','M15 25 19 23 22 21 25 23 29 25 26 32 24 36H20L18 32Z'],
        ['plate','M22 17 18 12 8 5 6 2 6 8 11 14 18 20 22 22 26 20 33 14 38 8 38 2 36 5 26 12Z'],
        ['trim','M20 14 22 11 24 14 25 17 22 20 19 17Z'],
      ],
      seams: 'M9 7 16 13m12 0 7-6M18 28l2 1m6-1-2 1',
      module: [
        ['shade','M4 25 12 14 20 7H38L41 13 37 23 32 27 24 33H8Z'],
        ['plate','M5 25 13 15 21 8H38L35 15 27 20 21 29H9Z'],
        ['armor','M12 24 17 16 24 11H34L30 16 23 22 20 26Z'],
        ['trim','M14 22 18 16 23 13H30L27 17 21 22Z'],
        ['energy','M8 27H18L20 25H26L22 28H9Z'],
      ],
    },
    god: {
      model: 'GF13-017NJII',
      terminal: {cursor:'#974b22',selectionBackground:'#f3d6a5',selectionInactiveBackground:'#f6e3c7',selectionForeground:'#452a26'},
      ink: {plate:'#f8f4e8',shade:'#c2c7cb',edge:'#253956',armor:'#315ba9',core:'#233a6a',trim:'#f2ba53',energy:'#bbf3c8',mark:'#cb353c'},
      helmet: [
        ['plate','M8 24 10 17 13 11 17 8H27L31 10 34 17 36 23 35 30 29 33 26 36H18L15 33 9 30Z'],
        ['armor','M13 13 18 9H26L31 13 30 18 22 21 14 18Z'],
        ['core','M13 18 19 17 22 19 25 17 31 18 29 24 25 26H19L15 24Z'],
        ['energy','M14 19 19 20 20 22 16 21Z M30 19 25 20 24 22 28 21Z'],
        ['mark','M9 22 13 21 14 26 12 29 9 27Z M35 22 31 21 30 26 32 29 35 27Z'],
        ['plate','M16 25 19 23 22 21 25 23 28 25 27 32 24 36H20L17 32Z'],
        ['plate','M14 15 12 8 14 3 17 10 20 17Z M30 15 32 8 30 3 27 10 24 17Z'],
        ['trim','M22 17 16 12 5 4 8 11 18 20 22 22 26 20 36 11 39 4 28 12Z'],
        ['mark','M19 14 22 11 25 14 24 18 22 21 20 18Z M20 31H24L25 34 22 36 19 34Z'],
      ],
      seams: 'M17 27l3 1m-2 2 2 1m7-4-3 1m2 2-2 1',
      module: [
        ['plate','M3 9 12 11 17 7H27L32 11 41 9 39 20 31 29 25 34H19L13 29 5 20Z'],
        ['mark','M4 10 12 12 16 18 13 25 7 19Z M40 10 32 12 28 18 31 25 37 19Z'],
        ['armor','M14 14 19 10H25L30 14 33 21 28 28 22 32 16 28 11 21Z'],
        ['trim','M16 19 19 15H25L28 19 27 25 22 28 17 25Z'],
        ['energy','M19 20 21 17H23L25 20 24 23 22 25 20 23Z'],
      ],
    },
  };

  function paint(ctx, path, fill, stroke, width = 1.2) {
    const shape = new Path2D(path);
    if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(shape); }
  }

  function ring(ctx, x, y, radius, color, width = 1) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function armor(ctx, suit, parts) {
    for (const [material,path] of parts) paint(ctx,path,suit.ink[material] || material,suit.ink.edge);
    if (suit.model === 'X-EX01') {
      const prism = ctx.createLinearGradient(11, 0, 31, 28);
      ['#61e8cc','#a1bdfd','#e18fc8','#ecc273','#9f8df0'].forEach((color,i) => prism.addColorStop(i/4,color));
      paint(ctx, parts === suit.helmet ? 'M10 12l6 4 6 2 6-2 6-4' : 'M13 24l8-7h10', null, prism, 1.9);
    }
  }

  const chests = {
    strike:[
      ['plate','M2 12l8-8 9 6h6l9-6 8 8-4 13-8 2-5 7h-6l-5-7-8-2z'],
      ['armor','M8 16l9-7h10l9 7-5 9-6 7h-6l-6-7z'],
      ['trim','M7 17l6 1 1 3-6-1z M8 22l7 1 1 3-7-1z M37 17l-6 1-1 3 6-1z M36 22l-7 1-1 3 7-1z'],
      ['mark','M19 27h6l1 5-4 3-4-3z'],
    ],
    barbatos:[
      ['core','M2 12l7-7 10 3h6l10-3 7 7-3 12-6 7-7 3h-8l-7-3-6-7z'],
      ['plate','M3 12l5-6 9 3-3 8-6 3z M41 12l-5-6-9 3 3 8 6 3z'],
      ['armor','M11 19l6-10h10l6 10-6 9-5 6-5-6z'],
      ['trim','M9 24l4-3 4 8-4 2z M35 24l-4-3-4 8 4 2z'],
      ['mark','M18 25h8l1 5-5 4-5-4z'],
    ],
    unicorn:[
      ['mark','M3 11l6-6 9 4h8l9-4 6 6v13l-7 6-7 5H17l-7-5-7-6z'],
      ['plate','M4 12l5-6 7 4-2 11-3 7-7-5z M40 12l-5-6-7 4 2 11 3 7 7-5z'],
      ['plate','M17 9h10l5 10-3 8-4 7h-6l-4-7-3-8z'],
      ['energy','M11 14h3l-3 12-2-1z M33 14h-3l3 12 2-1z M20 25h4l1 6-3 3-3-3z'],
    ],
    calibarn:[
      ['shade','M2 14l7-7 9 2 4-3 4 3 9-2 7 7-2 9-9 5-5 8h-8l-5-8-9-5z'],
      ['plate','M3 14l6-6 8 3-4 7-7 4z M41 14l-6-6-8 3 4 7 7 4z'],
      ['plate','M15 13l4-4h6l4 4 4 10-6 5-2 6h-6l-2-6-6-5z'],
      ['energy','M7 19l8-5-2 5-5 3z M37 19l-8-5 2 5 5 3z M19 28h6l-1 5h-4z'],
    ],
    god:[
      ['plate','M2 8l9 2 6-4h10l6 4 9-2-3 15-9 6-4 6h-8l-4-6-9-6z'],
      ['mark','M3 9l8 2 5 6-3 9-7-4z M41 9l-8 2-5 6 3 9 7-4z'],
      ['armor','M12 17l6-9h8l6 9-4 9-6 7-6-7z'],
      ['trim','M9 19l4-1 4 7-4 1z M35 19l-4-1-4 7 4 1z M19 12h6l2 8-5 4-5-4z'],
    ],
  };

  const glyphs = {
    terminal:'M14 16l4 3-4 4m8 0h6',
    serial:'M14 16h16l-2 7H16z M18 19h.1m4 0h.1m4 0h.1',
    probe:'M13 20h4l2-4 5 8 3-4h4',
    library:'M14 16l3-2h10l3 3v7H14z M18 18h8m-8 3h6',
    reset:'M15 18a7 5 0 1 1 1 5m-1-10v5h5',
    send:'M13 19h15l-4-4m4 4-4 4m-10 2h6',
    stop:'M17 15h10v9H17z',
  };

  function drawIcon(suit, role, key) {
    const canvas = document.createElement('canvas');
    canvas.width = 176; canvas.height = 152;
    const ctx = canvas.getContext('2d');
    ctx.scale(4,4);
    ctx.lineCap = ctx.lineJoin = 'round';
    const ink = suit.ink;
    if (role === 'head') {
      if (suit.model === 'GF13-017NJII') ring(ctx,22,18,17,ink.trim,1.5);
      armor(ctx,suit,suit.helmet);
      paint(ctx,suit.seams,null,ink.edge,1.25);
    } else if (role === 'connect' || role === 'off') {
      for (const x of [1,24]) {
        ctx.save();
        ctx.translate(x,5);
        ctx.scale(.43,.74);
        armor(ctx,suit,suit.module);
        ctx.restore();
      }
      if (role === 'connect') {
        paint(ctx,'M16 19h12',null,ink.edge,3.3);
        paint(ctx,'M16 19h12m-6-3v6',null,ink.trim,1.8);
      } else paint(ctx,'M19 22l6-6',null,ink.mark,2.1);
    } else {
      const part = ['terminal','serial','library'].includes(role) ? chests[key] : suit.module;
      armor(ctx,suit,part);
      const display = role === 'probe' || role === 'send'
        ? 'M10 16l6-3h14l4 6-6 6H12l-3-3z'
        : 'M12 16l3-3h14l4 4-3 8H14l-3-4z';
      paint(ctx,display,ink.core,ink.edge);
      paint(ctx,glyphs[role],null,role === 'library' ? ink.plate : ink.energy,1.75);
    }
    return `url("${canvas.toDataURL()}")`;
  }

  const circuits = {
    strike(ctx, ink) {
      for (const mirrored of [false,true]) {
        ctx.save();
        if (mirrored) { ctx.translate(720,0);ctx.scale(-1,1); }
        for (let i=0;i<4;i++) {
          const y=56+28*i, x=31+22*i;
          paint(ctx,`M${x} ${y}l142 20 116 56-34 7-101-44-115-24Z`,ink.armor,ink.energy,.85);
          paint(ctx,`M${x+39} ${y+17}l101 20 87 43`,null,ink.trim,1.6);
        }
        ctx.restore();
      }
      paint(ctx,'M302 113h116l23 24-23 28H302l-23-28z',null,ink.trim,1.5);
    },
    barbatos(ctx, ink) {
      paint(ctx,'M25 42H151l52 44h230l43 38h201M25 213H151l67-47h190l47-30h224',null,ink.shade,3.4);
      for (const [x,y] of [[75,74],[156,78],[202,110],[213,159],[356,110],[431,159],[469,125],[604,123]]) {
        ring(ctx,x,y,6,ink.trim,1.35);
        paint(ctx,`M${x-10} ${y-9}l19 18m-19 0 19-18`,null,ink.shade,1);
      }
      paint(ctx,'M124 182 206 136h211c107 0 177 35 227 26l46-26M203 127h218l72 17 109 12',null,ink.energy,1.7);
      paint(ctx,'M294 92h91l34 24v46l-27 23h-98l-29-25v-45z',null,ink.trim,1.3);
      for (let i=0;i<4;i++) {
        const x=548+i*27;
        paint(ctx,`M${x} 176l12 -5 16 -13-6 17-17 14z`,null,ink.trim,1.45);
      }
    },
    unicorn(ctx, ink) {
      for (const mirrored of [false,true]) {
        ctx.save();
        if (mirrored) { ctx.translate(720,0);ctx.scale(-1,1); }
        paint(ctx,'M19 31h105l32 31h72l39 31h-76l-21-21h-33l-28-24H19z',ink.armor,null);
        paint(ctx,'M22 216h106l28-22h52l34-20h-87l-34 27H22z',ink.armor,null);
        paint(ctx,'M35 46H141l37 44h117l35 29v29l-42 36H172l-32 31H30M84 53l45 36h35l24 19h86M55 198h71l39-26h57l41-17h56',null,ink.energy,1.65);
        paint(ctx,'M44 62h77l38 39h71M34 84h81l31 38h57l25 19M65 175h53l29-24h43',null,ink.shade,1.8);
        ctx.restore();
      }
      paint(ctx,'M349 55h22l13 34-8 40 8 36-13 42h-22l-13-42 8-36-8-40z',null,ink.mark,1.55);
    },
    god(ctx, ink) {
      ring(ctx,504,126,94,ink.trim,1.7);
      ring(ctx,504,126,83,ink.trim,1.05);
      ring(ctx,504,126,58,ink.mark,1.4);
      for (let spoke=0;spoke<12;spoke++) {
        const angle=spoke*Math.PI/6;
        const x=Math.cos(angle),y=Math.sin(angle);
        paint(ctx,`M${504+x*97} ${126+y*97}L${504+x*107} ${126+y*107}`,null,ink.trim,1.3);
      }
      paint(ctx,'M35 75h164l43 31h76l47 20h54M35 177h164l43-31h76l47-20h54M602 126h45l39-37M647 126l39 37',null,ink.mark,1.65);
      paint(ctx,'M478 108h13l13-10 13 10h13l-7 27-19 13-19-13z',null,ink.trim,1.35);
    },
  };

  const pattern = document.getElementById('suitCircuit');
  const canvas = pattern.querySelector('canvas');
  const center = document.getElementById('centerPane');
  const unicornControls = document.getElementById('unicornControlsShell');
  const icons = new Map();
  let drawn = null;
  let unicornMotion = null;
  let unicornConnected = false;

  function settleUnicornArmor(open) {
    document.body.classList.toggle('unicorn-psycho-frame', open);
    unicornControls.inert = !open;
  }

  function updateUnicornLink(live) {
    if (live === unicornConnected) return;
    unicornConnected = live;
    unicornControls.inert = true;
    if (!unicornMotion) {
      // The position advances one unit per module. Reversing it keeps the current plate in place.
      const effect = new KeyframeEffect(center, [
        {'--unicorn-armor-position': '0'},
        {'--unicorn-armor-position': '5'},
      ], {duration: 2000, fill: 'both'});
      unicornMotion = new Animation(effect, document.timeline);
      unicornMotion.currentTime = 0;
      unicornMotion.onfinish = event => {
        if (event.target !== unicornMotion || effect.getComputedTiming().progress !== Number(unicornConnected)) return;
        settleUnicornArmor(unicornConnected);
      };
    }
    if (unicornMotion.effect.getComputedTiming().progress === Number(live)) {
      unicornMotion.pause();
      settleUnicornArmor(live);
      return;
    }
    unicornMotion.updatePlaybackRate(live ? 1 : -1);
    unicornMotion.play();
  }

  function enable(key, visible) {
    if (key !== 'unicorn' && unicornMotion) {
      unicornMotion.cancel();
      unicornMotion = null;
      unicornConnected = false;
      settleUnicornArmor(false);
    }
    const suit = Object.hasOwn(suits,key) ? suits[key] : null;
    const circuit = suit ? circuits[key] : null;
    pattern.hidden = !circuit || visible === false;
    CalibarnEffects.enable(key === 'calibarn', visible !== false);
    if (!suit || key === drawn) return;
    if (!icons.has(key)) {
      const sprites = Object.fromEntries(['head','connect','off',...Object.keys(glyphs)].map(role=>[role,drawIcon(suit,role,key)]));
      icons.set(key,sprites);
    }
    for (const [role,image] of Object.entries(icons.get(key))) document.documentElement.style.setProperty('--suit-icon-'+role,image);
    document.body.style.setProperty('--suit-model',JSON.stringify(suit.model));
    if (circuit) {
      const ctx = canvas.getContext('2d');
      ctx.setTransform(2,0,0,2,0,0);
      ctx.clearRect(0,0,720,250);
      ctx.lineCap = ctx.lineJoin = 'round';
      circuit(ctx,suit.ink);
    }
    drawn = key;
  }

  return {has:key=>Object.hasOwn(suits,key),terminal:key=>suits[key]?.terminal,enable,updateUnicornLink};
})();
