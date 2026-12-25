(() => {
  const host = document.querySelector('#socialWorld, .social-world');
  if (!host || host.dataset.thoughtLightsReady) return;
  host.dataset.thoughtLightsReady = 'true';

  const canvas = document.createElement('canvas');
  canvas.className = 'thought-lights-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  const context = canvas.getContext('2d', { alpha: true });
  if (!context) return;

  function sampleCurve(curve, count, side = 1, opacity = 0.16, depth = 0) {
    const [start, control1, control2, end] = curve;
    return Array.from({ length: count }, (_, index) => {
      const t = index / (count - 1);
      const inverse = 1 - t;
      return {
        x: side * (
          inverse ** 3 * start[0]
          + 3 * inverse ** 2 * t * control1[0]
          + 3 * inverse * t ** 2 * control2[0]
          + t ** 3 * end[0]
        ),
        y:
          inverse ** 3 * start[1]
          + 3 * inverse ** 2 * t * control1[1]
          + 3 * inverse * t ** 2 * control2[1]
          + t ** 3 * end[1],
        z: depth,
        opacity
      };
    });
  }

  const outerCurves = [
    [[0.035, -0.34], [0.10, -0.44], [0.18, -0.42], [0.23, -0.35]],
    [[0.23, -0.35], [0.32, -0.43], [0.42, -0.31], [0.37, -0.21]],
    [[0.37, -0.21], [0.45, -0.13], [0.43, -0.04], [0.37, 0.02]],
    [[0.37, 0.02], [0.44, 0.10], [0.39, 0.20], [0.31, 0.24]],
    [[0.31, 0.24], [0.30, 0.33], [0.20, 0.38], [0.13, 0.31]],
    [[0.13, 0.31], [0.10, 0.36], [0.08, 0.42], [0.06, 0.46]]
  ];
  const foldCurves = [
    [[0.07, -0.25], [0.12, -0.33], [0.23, -0.33], [0.30, -0.26]],
    [[0.06, -0.11], [0.14, -0.17], [0.24, -0.17], [0.34, -0.10]],
    [[0.07, 0.04], [0.15, -0.02], [0.27, -0.01], [0.34, 0.07]],
    [[0.08, 0.17], [0.15, 0.11], [0.23, 0.13], [0.29, 0.19]]
  ];
  const frontOutline = outerCurves.flatMap(curve => [-1, 1].flatMap(side => sampleCurve(curve, 12, side, 0.25, 0.27)));
  const backOutline = outerCurves.flatMap(curve => [-1, 1].flatMap(side => sampleCurve(curve, 12, side, 0.1, -0.27)));
  const shellRibs = frontOutline.filter((_, index) => index % 8 === 0).flatMap(point =>
    Array.from({ length: 5 }, (_, index) => ({
      x: point.x,
      y: point.y,
      z: 0.27 - (index + 1) * 0.54 / 6,
      opacity: 0.1
    }))
  );
  const scaffoldPoints = [
    ...backOutline,
    ...shellRibs,
    ...frontOutline,
    ...foldCurves.flatMap(curve => [-1, 1].flatMap(side => sampleCurve(curve, 14, side, 0.22, 0.22))),
    ...sampleCurve([[0.025, -0.34], [0.045, -0.18], [-0.025, 0.10], [0, 0.29]], 28, 1, 0.18, 0.24)
  ];
  const surfacePoints = [-1, 1].flatMap(side => {
    const rows = 8;
    const columns = 20;
    return Array.from({ length: rows * columns }, (_, index) => {
      const row = Math.floor(index / columns);
      const column = index % columns;
      const latitude = -1.35 + row / (rows - 1) * 2.7;
      const longitude = column / columns * Math.PI * 2;
      const cosLatitude = Math.cos(latitude);
      const fold = (
        Math.sin(longitude * 5 + latitude * 4)
        + Math.cos(longitude * 8 - latitude * 3) * 0.55
      ) * 0.014 * cosLatitude;
      return {
        x: side * (0.16 + (0.215 + fold) * cosLatitude * Math.cos(longitude)),
        y: -0.01 + 0.36 * Math.sin(latitude) + fold * 0.55,
        z: (0.27 + fold) * cosLatitude * Math.sin(longitude),
        opacity: 0.045 + Math.max(0, Math.sin(longitude)) * 0.12
      };
    });
  });
  const foldPaths = foldCurves.flatMap(curve => [-1, 1].map(side =>
    sampleCurve(curve, 24, side, 0.2, 0.2).map((point, index, path) => ({
      ...point,
      z: 0.11 + Math.sin(index / (path.length - 1) * Math.PI) * 0.12
    }))
  ));
  const fissure = Array.from({ length: 42 }, (_, index) => {
    const progress = index / 41;
    return {
      x: Math.sin(progress * Math.PI * 2) * 0.008,
      y: -0.32 + progress * 0.62,
      z: 0.25 + Math.sin(progress * Math.PI) * 0.035
    };
  });

  const tooltip = document.createElement('div');
  tooltip.className = 'thought-light-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  const dateLabel = document.createElement('small');
  const thoughtLabel = document.createElement('span');
  tooltip.append(dateLabel, thoughtLabel);
  host.append(tooltip);

  const accessibleList = document.createElement('ul');
  accessibleList.className = 'thought-lights-accessible';
  accessibleList.setAttribute('aria-label', '내가 작성한 오늘의 한 줄');
  host.append(accessibleList);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: -1000, y: -1000, active: false, pinned: false };
  const cursorTrail = [];
  const cursorTrailLifetime = 1200;
  const thoughts = [];
  let points = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastFrameAt = 0;
  let yaw = 0;
  let pitch = 0;
  let visible = true;
  let raf = 0;
  let renderTimer = 0;
  let refreshTimer = 0;
  let requestId = 0;

  function hash(value) {
    let result = 2166136261;
    for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
    return (result >>> 0) / 4294967295;
  }

  function makePoint(thought, index) {
    const seed = `${thought.date}:${thought.thought}`;
    const latitude = hash(`${seed}:latitude`) * 2 - 1;
    const angle = hash(`${seed}:angle`) * Math.PI * 2;
    const radius = 0.68 + hash(`${seed}:radius`) * 0.3;
    const side = hash(`${seed}:lobe`) < 0.5 ? -1 : 1;
    const ring = Math.sqrt(1 - latitude * latitude) * radius;
    return {
      x: side * (0.045 + Math.abs(ring * Math.cos(angle)) * 0.32),
      y: latitude * 0.4 * radius,
      z: ring * Math.sin(angle) * 0.32,
      phase: hash(`${seed}:phase`) * Math.PI * 2,
      index
    };
  }

  function setThoughts(items) {
    const byDate = new Map();
    for (const item of items || []) {
      if (typeof item?.thought !== 'string' || !item.thought.trim()) continue;
      const date = typeof item.date === 'string' ? item.date : '';
      const key = date || `${item.createdAt || ''}:${item.thought}`;
      byDate.set(key, { date, thought: item.thought.trim() });
    }
    thoughts.splice(0, thoughts.length, ...[...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)));
    points = thoughts.map(makePoint);
    accessibleList.replaceChildren(...thoughts.map(item => {
      const entry = document.createElement('li');
      entry.textContent = `${item.date} ${item.thought}`;
      return entry;
    }));
    tooltip.hidden = true;
    resize();
    requestRender();
  }

  function resize() {
    const rect = host.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function showTooltip(point, thought) {
    dateLabel.textContent = thought.date;
    thoughtLabel.textContent = thought.thought;
    tooltip.hidden = false;
    const left = Math.max(12, Math.min(width - tooltip.offsetWidth - 12, point.x + 14));
    const top = Math.max(12, Math.min(height - tooltip.offsetHeight - 12, point.y - tooltip.offsetHeight - 14));
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  function addCursorTrail(x, y, now) {
    while (cursorTrail.length && now - cursorTrail[0].at > cursorTrailLifetime) cursorTrail.shift();
    const previous = cursorTrail.at(-1);
    if (!previous || now - previous.at > 120) {
      cursorTrail.push({ x, y, at: now, breakBefore: true });
      return;
    }
    const distance = Math.hypot(x - previous.x, y - previous.y);
    const steps = Math.max(1, Math.min(10, Math.ceil(distance / 12)));
    for (let index = 1; index <= steps; index++) {
      const progress = index / steps;
      cursorTrail.push({
        x: previous.x + (x - previous.x) * progress,
        y: previous.y + (y - previous.y) * progress,
        at: now - (steps - index) * 12,
        breakBefore: false
      });
    }
    if (cursorTrail.length > 72) cursorTrail.splice(0, cursorTrail.length - 72);
  }

  function drawCursorTrail(now) {
    while (cursorTrail.length && now - cursorTrail[0].at > cursorTrailLifetime) cursorTrail.shift();
    if (!cursorTrail.length) return;

    context.save();
    context.globalCompositeOperation = 'screen';
    for (let index = 0; index < cursorTrail.length; index++) {
      const point = cursorTrail[index];
      const strength = Math.max(0, 1 - (now - point.at) / cursorTrailLifetime);
      const radius = 4 + strength * 9;
      const glow = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius);
      glow.addColorStop(0, `rgba(239, 246, 255, ${strength * 0.76})`);
      glow.addColorStop(0.3, `rgba(165, 153, 255, ${strength * 0.4})`);
      glow.addColorStop(1, 'rgba(124, 229, 244, 0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.fill();

      if (index > 0 && !point.breakBefore) {
        const previous = cursorTrail[index - 1];
        context.beginPath();
        context.moveTo(previous.x, previous.y);
        context.lineTo(point.x, point.y);
        context.strokeStyle = `rgba(190, 202, 255, ${strength * 0.32})`;
        context.lineWidth = 1.2;
        context.stroke();
      }
    }
    context.restore();
  }

  function render() {
    if (!visible || document.hidden) {
      raf = 0;
      return;
    }
    context.clearRect(0, 0, width, height);
    const t = frame / 18;
    const centerX = width * 0.5 + Math.sin(t * 0.34) * width * 0.012;
    const centerY = height * 0.46 + Math.sin(t * 0.48) * height * 0.015;
    const targetYaw = Math.sin(t * 0.12) * 0.075;
    const targetPitch = Math.cos(t * 0.1) * 0.025;
    yaw += (targetYaw - yaw) * 0.035;
    pitch += (targetPitch - pitch) * 0.035;
    const scale = Math.min(width * 0.9, height * 0.82) * (1 + Math.sin(t * 0.36) * 0.025);
    const project = point => {
      const x = point.x * Math.cos(yaw) - point.z * Math.sin(yaw);
      const rotatedZ = point.x * Math.sin(yaw) + point.z * Math.cos(yaw);
      const y = point.y * Math.cos(pitch) - rotatedZ * Math.sin(pitch);
      const depth = point.y * Math.sin(pitch) + rotatedZ * Math.cos(pitch);
      const perspective = 1 / (1.42 - depth * 1.08);
      return {
        point,
        x: centerX + x * scale * perspective,
        y: centerY + y * scale * perspective,
        perspective,
        depth
      };
    };
    const projected = points.map(project).sort((a, b) => a.depth - b.depth);
    const projectedScaffold = scaffoldPoints.map(project).sort((a, b) => a.depth - b.depth);
    const projectedSurface = surfacePoints.map(project).sort((a, b) => a.depth - b.depth);
    const projectedFolds = foldPaths.map(path => path.map(project));
    const projectedFissure = fissure.map(project);

    let hovered = null;
    if (pointer.active) {
      let nearest = Math.max(18, Math.min(32, scale * 0.035));
      for (const item of projected) {
        const distance = Math.hypot(item.x - pointer.x, item.y - pointer.y);
        if (distance < nearest) {
          nearest = distance;
          hovered = item;
        }
      }
    }

    if (hovered) showTooltip(hovered, thoughts[hovered.point.index]);
    else tooltip.hidden = true;

    context.save();
    context.globalCompositeOperation = 'screen';
    const ground = context.createRadialGradient(
      centerX,
      centerY + scale * 0.36,
      scale * 0.02,
      centerX,
      centerY + scale * 0.36,
      scale * 0.4
    );
    ground.addColorStop(0, 'rgba(190, 198, 215, 0.12)');
    ground.addColorStop(0.42, 'rgba(102, 111, 130, 0.07)');
    ground.addColorStop(1, 'rgba(60, 67, 82, 0)');
    context.fillStyle = ground;
    context.beginPath();
    context.ellipse(centerX, centerY + scale * 0.36, scale * 0.4, scale * 0.1, 0, 0, Math.PI * 2);
    context.fill();
    for (const side of [-1, 1]) {
      const lobe = project({ x: side * 0.16, y: -0.015, z: 0.015 });
      const radiusX = scale * 0.255 * lobe.perspective;
      const radiusY = scale * 0.38 * lobe.perspective;
      const shade = context.createRadialGradient(
        lobe.x - radiusX * 0.31,
        lobe.y - radiusY * 0.34,
        scale * 0.018,
        lobe.x,
        lobe.y,
        Math.max(radiusX, radiusY)
      );
      shade.addColorStop(0, 'rgba(222, 230, 246, 0.17)');
      shade.addColorStop(0.36, 'rgba(155, 169, 200, 0.13)');
      shade.addColorStop(0.72, 'rgba(81, 93, 120, 0.08)');
      shade.addColorStop(1, 'rgba(50, 59, 78, 0)');
      context.fillStyle = shade;
      context.beginPath();
      context.ellipse(lobe.x, lobe.y, radiusX, radiusY, yaw * 0.22, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();

    context.save();
    context.globalCompositeOperation = 'screen';
    context.lineCap = 'round';
    for (const path of projectedFolds) {
      context.beginPath();
      path.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.strokeStyle = 'rgba(210, 221, 244, 0.13)';
      context.lineWidth = Math.max(0.65, scale * 0.0015);
      context.shadowColor = '#b7c8f2';
      context.shadowBlur = 1.5;
      context.stroke();
    }
    context.restore();

    context.save();
    context.beginPath();
    projectedFissure.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.strokeStyle = 'rgba(4, 6, 12, 0.48)';
    context.lineWidth = Math.max(1.8, scale * 0.008);
    context.lineCap = 'round';
    context.stroke();
    context.restore();

    context.save();
    context.globalCompositeOperation = 'screen';
    for (const item of projectedSurface) {
      const facing = Math.max(0, item.depth + 0.22);
      const opacity = item.point.opacity * (0.42 + facing * 1.1);
      context.beginPath();
      context.arc(item.x, item.y, (0.62 + facing * 0.72) * item.perspective, 0, Math.PI * 2);
      context.fillStyle = `rgba(191, 203, 229, ${opacity})`;
      context.fill();
    }
    context.restore();

    context.save();
    context.globalCompositeOperation = 'screen';
    context.shadowColor = '#a9b8ff';
    context.shadowBlur = 2;
    for (const item of projectedScaffold) {
      const opacity = item.point.opacity * Math.max(0.45, Math.min(1.1, 0.78 + item.depth * 1.1));
      context.beginPath();
      context.arc(item.x, item.y, (item.point.opacity > 0.2 ? 1.35 : 1.05) * item.perspective, 0, Math.PI * 2);
      context.fillStyle = `rgba(174, 190, 235, ${opacity})`;
      context.fill();
    }
    context.restore();

    context.save();
    context.globalCompositeOperation = 'screen';
    for (const item of projected) {
      const active = item === hovered;
      const radius = active ? 32 : 18;
      const glow = context.createRadialGradient(item.x, item.y, 0, item.x, item.y, radius);
      glow.addColorStop(0, active ? 'rgba(255,255,255,.96)' : 'rgba(231,235,255,.84)');
      glow.addColorStop(0.18, active ? 'rgba(203,193,255,.68)' : 'rgba(169,180,255,.38)');
      glow.addColorStop(1, 'rgba(124,229,244,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(item.x, item.y, radius, 0, Math.PI * 2);
      context.fill();

      context.beginPath();
      context.arc(item.x, item.y, (active ? 5 : 2.7) * item.perspective, 0, Math.PI * 2);
      context.fillStyle = '#fff';
      context.shadowColor = active ? '#fff' : '#c9bdff';
      context.shadowBlur = active ? 16 : 8;
      context.fill();
      context.shadowBlur = 0;

      if (active) {
        context.beginPath();
        context.arc(item.x, item.y, 10 * item.perspective, 0, Math.PI * 2);
        context.strokeStyle = 'rgba(255,255,255,.88)';
        context.lineWidth = 1;
        context.stroke();
      }
    }
    context.restore();
    drawCursorTrail(performance.now());
    frame++;
  }

  function animate(now) {
    if (!visible || document.hidden) {
      raf = 0;
      return;
    }
    raf = 0;
    lastFrameAt = now;
    render();
  }

  function requestRender() {
    if (raf || renderTimer || !visible || document.hidden) return;
    const delay = Math.max(0, 1000 / 18 - (performance.now() - lastFrameAt));
    if (delay) {
      renderTimer = setTimeout(() => {
        renderTimer = 0;
        requestRender();
      }, delay);
      return;
    }
    raf = requestAnimationFrame(animate);
  }

  function updatePointer(event) {
    const rect = host.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.active = true;
    if (!reducedMotion && event.pointerType !== 'touch') addCursorTrail(pointer.x, pointer.y, performance.now());
    requestRender();
  }

  host.addEventListener('pointermove', updatePointer, { passive: true });
  host.addEventListener('pointerdown', event => {
    pointer.pinned = event.pointerType === 'touch';
    updatePointer(event);
  }, { passive: true });
  host.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch') pointer.pinned = true;
  }, { passive: true });
  host.addEventListener('pointerleave', () => {
    if (pointer.pinned) return;
    pointer.active = false;
    cursorTrail.length = 0;
    tooltip.hidden = true;
    requestRender();
  }, { passive: true });

  window.addEventListener('sangnyeom:thought-history', event => {
    requestId++;
    setThoughts(event.detail);
  });
  const thoughtNode = document.querySelector('#myThought');
  if (thoughtNode) {
    const observer = new MutationObserver(() => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(loadThoughtHistory, 180);
    });
    observer.observe(thoughtNode, { childList: true, characterData: true, subtree: true });
  }

  async function loadThoughtHistory() {
    const id = ++requestId;
    try {
      let accountId = window.currentAccount?.id;
      if (!accountId) {
        const sessionResponse = await fetch('/api/session', { credentials: 'same-origin' });
        if (!sessionResponse.ok) {
          if (sessionResponse.status === 401) {
            if (id === requestId) setThoughts([]);
            return;
          }
          throw new Error(`Account request failed (${sessionResponse.status}).`);
        }
        accountId = (await sessionResponse.json()).user?.id;
      }
      if (!accountId) throw new Error('The signed-in account is unavailable.');
      const response = await fetch(`/api/users/${encodeURIComponent(accountId)}/thoughts`, { credentials: 'same-origin' });
      if (!response.ok) throw new Error(`Thought history request failed (${response.status}).`);
      const data = await response.json();
      const records = (data.categories || []).flatMap(category => category.thoughts || []);
      if (id !== requestId) return;
      setThoughts(records);
    } catch (error) {
      if (id === requestId) console.error('Unable to load thought lights.', error);
    }
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) requestRender();
  });
  visibilityObserver.observe(host);
  document.addEventListener('visibilitychange', requestRender);
  resize();
  loadThoughtHistory();
  requestRender();
})();
