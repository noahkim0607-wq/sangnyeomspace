/* Pointillist 3D brain and slow-moving stellar field for the unified thought map. */
(() => {
  const host=document.querySelector('.social-world');
  if(!host||host.dataset.particleReady)return;
  host.dataset.particleReady='true';host.classList.add('particle-world');
  const caption=document.createElement('div');caption.className='reference-brain-caption';caption.innerHTML='<strong>상념공간</strong><span>생각이 사람을 만나도록</span>';host.append(caption);
  const canvas=document.createElement('canvas');canvas.className='particle-journey-canvas';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
  const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const particles=[],stars=[],pointer={x:-1000,y:-1000,active:false};
  let width=0,height=0,frame=0,yaw=0,pitch=0,visible=true,raf=0;
  const shades=['#f6f6f4','#d9dadd','#b9bdc0','#959a9e','#e5e6e4'];
  function resize(){
    const r=host.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.6);
    width=r.width;height=r.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    canvas.style.width=width+'px';canvas.style.height=height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
    particles.length=0;stars.length=0;
    const count=Math.min(2400,Math.max(1350,Math.round(width*height/560)));
    for(let i=0;i<count;i++){
      const side=Math.random()<.5?-1:1,theta=Math.random()*Math.PI*2,phi=Math.acos(2*Math.random()-1),radius=.62+Math.random()*.38;
      const x=Math.sin(phi)*Math.cos(theta)*.34*radius+side*.17;
      let y=Math.cos(phi)*.40*radius;if(y<-.2)y*=.78;
      const z=Math.sin(phi)*Math.sin(theta)*.29*radius;
      particles.push({x,y,z,side,size:.25+Math.random()*.82,shade:Math.random(),phase:Math.random()*6.28,depth:Math.random()});
    }
    const countStars=Math.min(1200,Math.max(480,Math.round(width*height/1450)));
    for(let i=0;i<countStars;i++)stars.push({x:Math.random()*width,y:Math.random()*height,r:Math.random()*.85+.15,a:Math.random()*.42+.06,phase:Math.random()*6.28,speed:.04+Math.random()*.18,depth:.25+Math.random()*.75});
  }
  function move(e){const r=canvas.getBoundingClientRect();pointer.x=e.clientX-r.left;pointer.y=e.clientY-r.top;pointer.active=true}
  function leave(){pointer.active=false}
  function glow(x,y,radius,alpha){
    const g=ctx.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,'rgba(222,225,227,'+alpha+')');g.addColorStop(.26,'rgba(154,160,165,'+(alpha*.35)+')');g.addColorStop(1,'rgba(130,136,140,0)');
    ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  function render(){
    if(!visible||document.hidden){raf=0;return}
    const t=frame/60,cx=width*.5+Math.sin(t*.34)*width*.012,cy=height*.49+Math.sin(t*.48)*height*.022;
    ctx.fillStyle='rgba(7,8,9,.29)';ctx.fillRect(0,0,width,height);
    ctx.save();ctx.globalCompositeOperation='screen';
    glow(width*(.49+Math.sin(t*.12)*.025),height*.49,Math.min(width,height)*.47,.075);
    glow(width*(.5+Math.cos(t*.17)*.018),height*.5,Math.min(width,height)*.26,.045);
    ctx.restore();
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const s of stars){
      s.x+=s.speed*(pointer.active?(pointer.x/Math.max(1,width)-.5)*.22:.04);
      if(s.x>width+2)s.x=-2;if(s.x< -2)s.x=width+2;
      const tw=.56+.44*Math.sin(t*.65+s.phase);
      const parallax=pointer.active?(pointer.x/Math.max(1,width)-.5)*13*s.depth:0;
      ctx.beginPath();ctx.arc(s.x+parallax,s.y,s.r*(.7+tw*.5),0,Math.PI*2);
      ctx.fillStyle='rgba(239,240,239,'+(s.a*tw)+')';ctx.fill();
      if(s.r>.72&&tw>.85){ctx.shadowColor='rgba(240,240,240,.6)';ctx.shadowBlur=5;ctx.fill();ctx.shadowBlur=0}
    }
    ctx.restore();
    const targetYaw=pointer.active?(pointer.x/Math.max(1,width)-.5)*.36:Math.sin(t*.22)*.055;
    const targetPitch=pointer.active?(pointer.y/Math.max(1,height)-.5)*.17:Math.cos(t*.19)*.035;
    yaw+=(targetYaw-yaw)*.035;pitch+=(targetPitch-pitch)*.035;
    const breathe=1+Math.sin(t*.36)*.025;
    const scale=Math.min(width*.72,height*.86)*breathe;
    const projected=particles.map(p=>{
      const driftX=Math.sin(t*.32+p.phase)*.0015,driftY=Math.cos(t*.28+p.phase)*.0015;
      const px=(p.x+driftX)*Math.cos(yaw)-p.z*Math.sin(yaw),pz=(p.x+driftX)*Math.sin(yaw)+p.z*Math.cos(yaw);
      const py=(p.y+driftY)*Math.cos(pitch)-pz*Math.sin(pitch),depth=(p.y+driftY)*Math.sin(pitch)+pz*Math.cos(pitch);
      const perspective=1/(1.14-depth*.34);
      return{p,x:cx+px*scale*perspective,y:cy+py*scale*perspective,z:depth,perspective};
    }).sort((a,b)=>a.z-b.z);
    ctx.save();ctx.translate(cx,cy);ctx.rotate(yaw*.13);
    ctx.strokeStyle='rgba(222,226,229,.13)';ctx.lineWidth=1;ctx.shadowColor='rgba(220,225,228,.34)';ctx.shadowBlur=18;
    for(const side of [-1,1])for(let k=0;k<13;k++){
      const yy=-.31+k*.052;ctx.beginPath();ctx.moveTo(side*.018*scale,yy*scale);
      ctx.bezierCurveTo(side*.12*scale,(yy-.11)*scale,side*.29*scale,(yy+.1)*scale,side*.34*scale,(yy+.015)*scale);ctx.stroke();
    }
    ctx.restore();
    ctx.save();ctx.globalCompositeOperation='screen';
    for(let i=0;i<projected.length;i++){
      const a=projected[i],p=a.p;
      for(let j=i+1;j<Math.min(i+20,projected.length);j++){
        const b=projected[j],d=Math.hypot(a.x-b.x,a.y-b.y);
        if(d<24&&Math.abs(a.z-b.z)<.055){
          ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
          ctx.strokeStyle='rgba(218,224,228,'+((1-d/24)*.09)+')';ctx.lineWidth=.55;ctx.shadowColor='rgba(224,229,232,.6)';ctx.shadowBlur=7;ctx.stroke();
        }
      }
      const centerLight=Math.max(.14,Math.min(.9,.42+a.z*.72+(1-Math.hypot(a.x-cx,a.y-cy)/(scale*.58))*.32));
      const twinkle=.72+.28*Math.sin(t*.9+p.phase),size=(p.size+Math.max(0,Math.sin(t*.5+p.phase))*.28)*a.perspective;
      ctx.beginPath();ctx.arc(a.x,a.y,size,0,Math.PI*2);ctx.fillStyle=shades[Math.min(4,Math.floor(p.shade*5))];ctx.globalAlpha=centerLight*twinkle;
      if(p.size>.85){ctx.shadowColor='rgba(244,245,245,.75)';ctx.shadowBlur=4+p.size*2}
      ctx.fill();ctx.shadowBlur=0;ctx.globalAlpha=1;
    }
    ctx.restore();
    if(pointer.active){ctx.save();ctx.globalCompositeOperation='screen';glow(pointer.x,pointer.y,155,.24);ctx.restore()}
    frame++;if(!reduced)raf=requestAnimationFrame(render);
  }
  host.addEventListener('pointermove',move,{passive:true});host.addEventListener('pointerleave',leave,{passive:true});
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible&&!reduced&&!raf)raf=requestAnimationFrame(render)}).observe(host);
  resize();if(reduced)renderStatic();else raf=requestAnimationFrame(render);
  function renderStatic(){const was=visible;visible=true;render();visible=was}
})();