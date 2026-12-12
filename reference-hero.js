/* Cinematic, lightweight 3D particle brain for the opening viewport. */
(() => {
  const hero = document.querySelector('#referenceHero');
  if (!hero || hero.dataset.ready) return;
  hero.dataset.ready = '1';
  const canvas = hero.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: -2000, y: -2000, active: false };
  let width = 0, height = 0, frame = 0;
  const nodes = [];
  const palette = ['#f0f0ed','#c9ccce','#aeb4b9','#858d93','#d8d9d7'];
  const resize = () => {
    const r=hero.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,1.5);
    width=r.width;height=r.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
    const n=Math.min(1900,Math.max(900,Math.round(width*height/850)));
    nodes.length=0;
    for(let i=0;i<n;i++){
      const side=Math.random()<.5?-1:1, theta=Math.random()*Math.PI*2, phi=Math.acos(2*Math.random()-1), fullness=.55+Math.random()*.45;
      // Two joined lobes with a narrow longitudinal fissure and an irregular lower stem.
      const x=Math.sin(phi)*Math.cos(theta)*.31*fullness+side*.17;
      let y=Math.cos(phi)*.40*fullness;
      if(y<-.20)y*=.78;
      const z=Math.sin(phi)*Math.sin(theta)*.28*fullness;
      nodes.push({x,y,z,side,size:.42+Math.random()*.9,shade:Math.random(),phase:Math.random()*Math.PI*2,vx:0,vy:0});
    }
  };
  const move=e=>{const r=canvas.getBoundingClientRect();pointer.x=e.clientX-r.left;pointer.y=e.clientY-r.top;pointer.active=true};
  const leave=()=>{pointer.active=false};
  const draw=()=>{
    ctx.fillStyle='#090a0b';ctx.fillRect(0,0,width,height);
    const t=frame*.006, yaw=Math.sin(t*.4)*.17+(pointer.active?(pointer.x/width-.5)*.17:0), pitch=pointer.active?(pointer.y/height-.5)*.09:0;
    const scale=Math.min(width*1.12,height*1.28), cx=width*.5, cy=height*.465;
    const pts=nodes.map(n=>{
      const x1=n.x*Math.cos(yaw)-n.z*Math.sin(yaw),z1=n.x*Math.sin(yaw)+n.z*Math.cos(yaw);
      const y1=n.y*Math.cos(pitch)-z1*Math.sin(pitch),z2=n.y*Math.sin(pitch)+z1*Math.cos(pitch);
      const persp=1/(1.18-z2*.34);
      return {n,x:cx+x1*scale*persp,y:cy+y1*scale*persp,z:z2,persp};
    }).sort((a,b)=>a.z-b.z);
    // Fine cortical folds, only as contours; the particle mass remains the subject.
    ctx.save();ctx.translate(cx,cy);ctx.rotate(yaw*.12);ctx.strokeStyle='rgba(220,224,226,.095)';ctx.lineWidth=.8;
    for(const side of [-1,1])for(let k=0;k<13;k++){
      const yy=-.31+k*.052;ctx.beginPath();ctx.moveTo(side*.018*scale,yy*scale);
      ctx.bezierCurveTo(side*.12*scale,(yy-.11)*scale,side*.29*scale,(yy+.10)*scale,side*.34*scale,(yy+.015)*scale);ctx.stroke();
    }
    ctx.restore();
    for(let i=0;i<pts.length;i++){
      const a=pts[i], n=a.n;
      if(pointer.active){const dx=a.x-pointer.x,dy=a.y-pointer.y,d=Math.hypot(dx,dy);if(d<115&&d>1){const f=(115-d)/115*.65;n.vx+=dx/d*f;n.vy+=dy/d*f}}
      n.vx*=.90;n.vy*=.90;
      // Sparse nearest-neighbour glints keep the volume legible without a heavy all-pairs graph.
      for(let j=i+1;j<Math.min(i+18,pts.length);j++){
        const b=pts[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
        if(d<10&&Math.abs(a.z-b.z)<.045){ctx.beginPath();ctx.moveTo(a.x+n.vx,a.y+n.vy);ctx.lineTo(b.x+b.n.vx,b.y+b.n.vy);ctx.strokeStyle=`rgba(185,193,198,${(1-d/10)*.075})`;ctx.lineWidth=.45;ctx.stroke()}
      }
      const dx=a.x-cx,dy=a.y-cy,light=Math.max(.12,Math.min(.9,.46+a.z*.75+(1-Math.hypot(dx,dy)/(scale*.46))*.28));
      const glint=pointer.active?Math.max(0,1-Math.hypot(a.x-pointer.x,a.y-pointer.y)/140):0;
      ctx.beginPath();ctx.arc(a.x+n.vx,a.y+n.vy,(n.size+glint*1.6)*a.persp,0,Math.PI*2);ctx.fillStyle=palette[Math.min(4,Math.floor(n.shade*5))];ctx.globalAlpha=light+glint*.32;ctx.fill();ctx.globalAlpha=1;
    }
    if(pointer.active){const g=ctx.createRadialGradient(pointer.x,pointer.y,0,pointer.x,pointer.y,170);g.addColorStop(0,'rgba(255,255,255,.21)');g.addColorStop(.32,'rgba(210,216,220,.075)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(pointer.x-170,pointer.y-170,340,340)}
    frame++;if(!reduced&&!document.hidden)requestAnimationFrame(draw);
  };
  hero.addEventListener('pointermove',move,{passive:true});hero.addEventListener('pointerleave',leave,{passive:true});
  new ResizeObserver(resize).observe(hero);resize();draw();
  document.querySelector('.hero-scroll')?.addEventListener('click',()=>document.querySelector('#view-today>.welcome-row')?.scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'}));
  const observer=new IntersectionObserver(([entry])=>document.body.classList.toggle('reference-hero-open',entry.isIntersecting),{threshold:.72});observer.observe(hero);
  document.querySelector('#heroTodayDate').textContent=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short'}).format(new Date());
})();
