/* Particle interaction layer inspired by the reference site's evolving particle language. */
(() => {
  const host = document.querySelector('.social-world');
  if (!host || host.dataset.particleReady) return;
  host.dataset.particleReady = 'true';
  host.classList.add('particle-world');
  const caption=document.createElement('div');caption.className='reference-brain-caption';caption.innerHTML='<strong>상념공간</strong><span>생각이 사람을 만나도록</span>';host.append(caption);
  const canvas = document.createElement('canvas');
  canvas.className = 'particle-journey-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const particles = [];
  const pointer = { x: -1000, y: -1000, active: false };
  let width = 0, height = 0, frame = 0, scroll = 0;
  const colors = ['#d7e0e5', '#8aa0af', '#e3c3aa', '#f2f0e9'];
  const resize = () => {
    const rect = host.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.6);
    width = rect.width; height = rect.height;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(440, Math.max(260, Math.round(width * height / 620)));
    particles.length = 0;
    for (let i = 0; i < count; i++) {
      // Sample two rounded hemispheres as a softly lit, 3D brain silhouette.
      const side = Math.random() < .5 ? -1 : 1;
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1);
      const lobe = .30 + Math.random() * .70;
      particles.push({
        x: Math.sin(b) * Math.cos(a) * .33 * lobe + side * .18,
        y: Math.cos(b) * .39 * lobe,
        z: Math.sin(b) * Math.sin(a) * .28 * lobe,
        side, vx: 0, vy: 0, size: Math.random() * 1.1 + .45,
        color: colors[i % colors.length], phase: Math.random() * 6.28
      });
    }
  };
  const move = e => { const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.active = true; };
  const leave = () => { pointer.active = false; };
  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    const t = frame * .008;
    const morph = (Math.sin(scroll * .004 + t * .12) + 1) / 2;
    const yaw = pointer.active ? ((pointer.x / Math.max(1,width)) - .5) * .38 : 0;
    const pitch = pointer.active ? ((pointer.y / Math.max(1,height)) - .5) * .16 : 0;
    const scale = Math.min(width * .92, height * 1.05);
    const projected = particles.map(p => {
      const rx = p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
      const rz = p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
      const perspective = 1 / (1.16 - rz * .38);
      return { p, x: width * .5 + rx * scale * perspective, y: height * .49 + (p.y * Math.cos(pitch) - rz * Math.sin(pitch)) * scale * perspective, z: rz, perspective };
    }).sort((a,b) => a.z - b.z);
    // Draw delicate gyri-like curves across both lobes.
    ctx.save(); ctx.translate(width * .5, height * .49); ctx.rotate(yaw * .22);
    ctx.strokeStyle = 'rgba(207,218,224,.14)'; ctx.lineWidth = 1;
    for (let side of [-1,1]) {
      for (let k=0;k<8;k++) {
        const yy = -.30 + k*.085;
        ctx.beginPath(); ctx.moveTo(side*.025, yy*scale);
        ctx.bezierCurveTo(side*.12*scale, (yy-.10)*scale, side*.31*scale, (yy+.12)*scale, side*.34*scale, (yy+.02)*scale);
        ctx.stroke();
      }
    }
    ctx.restore();
    for (let i = 0; i < projected.length; i++) {
      const {p,x,y,z,perspective} = projected[i];
      const dx = x - width * .5, dy = y - height * .49;
      if (pointer.active) {
        const px = x - pointer.x, py = y - pointer.y, dist = Math.hypot(px, py);
        if (dist < 72 && dist > 1) { p.phase += (72-dist)/72*.018; }
      }
      p.vx *= .91; p.vy *= .91;
      for (let j = i + 1; j < Math.min(projected.length, i + 24); j++) {
        const q=projected[j], ax=x-q.x, ay=y-q.y, d=Math.hypot(ax,ay);
        if (d < 15 && Math.abs(z-q.z) < .08) { ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(q.x,q.y); ctx.strokeStyle=`rgba(149,174,189,${(1-d/15)*.12})`; ctx.lineWidth=.45; ctx.stroke(); }
      }
      const glow = pointer.active ? Math.max(0, 1 - Math.hypot(x-pointer.x,y-pointer.y)/90) : 0;
      const light = Math.max(.16, Math.min(.92, .48 + z*.8 + (1-Math.hypot(dx,dy)/(scale*.5))*.25));
      ctx.beginPath(); ctx.arc(x+p.vx,y+p.vy,(p.size+glow)*perspective,0,Math.PI*2); ctx.fillStyle=p.color; ctx.globalAlpha=light+glow*.4; ctx.fill(); ctx.globalAlpha=1;
    }
    if (pointer.active) { const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 128); g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(pointer.x - 128, pointer.y - 128, 256, 256); }
    frame++;
    if (!reduced && !document.hidden) requestAnimationFrame(draw);
  };
  host.addEventListener('pointermove', move, { passive: true }); host.addEventListener('pointerleave', leave, { passive: true });
  addEventListener('scroll', () => { scroll = scrollY; }, { passive: true });
  new ResizeObserver(resize).observe(host); resize(); draw();
})();
