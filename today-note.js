(() => {
  const $ = (s) => document.querySelector(s);
  const topics = ['일상·감각','나·감정·가치','관계·타인','지식·배움','예술·상상','기술·과학','사회·공동체'];
  const selected = new Set();
  const area = $('#todayThought'), choices = $('#topicChoices'), error = $('#noteError'), button = $('#saveTodayThought');
  $('#noteDate').textContent = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date());
  topics.forEach(topic => { const chip=document.createElement('button'); chip.type='button';chip.className='topic-chip';chip.textContent=topic;chip.onclick=()=>{selected.has(topic)?selected.delete(topic):selected.add(topic);chip.classList.toggle('selected',selected.has(topic));};choices.append(chip); });
  area.addEventListener('input',()=>$('#charCount').textContent=area.value.length);
  (async()=>{try{const existing=await fetch('/api/thoughts/mine',{credentials:'same-origin'});if(existing.ok){const data=await existing.json();if(data.thought){area.value=data.thought.thought||'';$('#charCount').textContent=area.value.length;(data.thought.topics||[]).forEach(topic=>{selected.add(topic);const chip=[...choices.children].find(el=>el.textContent===topic);if(chip)chip.classList.add('selected')})}}}catch{}try{const r=await fetch('/api/daily-prompt',{credentials:'same-origin'});if(r.ok){const {prompt}=await r.json();if(prompt){const box=$('#dailyPrompt');box.hidden=false;box.innerHTML='<b>오늘의 질문</b>'+[prompt.topic,prompt.direction].filter(Boolean).map(x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))).join('<br>');}}}catch{}})();
  button.onclick=async()=>{error.textContent='';const thought=area.value.trim();if(!thought){error.textContent='오늘의 한 줄을 적어주세요.';area.focus();return;}if(!selected.size){error.textContent='가까운 주제를 하나 이상 골라주세요.';return;}button.disabled=true;try{const r=await fetch('/api/thoughts/today',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({thought,topics:[...selected]})});const result=await r.json();if(!r.ok)throw Error(result.error||'저장하지 못했어요.');location.replace('/');}catch(e){error.textContent=e.message;button.disabled=false;}};
  $('#logoutLink').onclick=async e=>{e.preventDefault();try{await fetch('/api/logout',{method:'POST',credentials:'same-origin'});}finally{location.replace('/');}};
})();


/* Shared pointillist space backdrop used by the login and daily-note gates. */
(() => {
 const canvas=document.querySelector('.space-particles');if(!canvas)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let w=0,h=0,frame=0,raf=0,stars=[],brain=[],pointerX=.5,pointerY=.5,visible=true;
 function resize(){
  const d=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(d,0,0,d,0,0);
  stars=Array.from({length:Math.min(900,Math.max(380,Math.round(w*h/1700)))},()=>({x:Math.random()*w,y:Math.random()*h,r:.2+Math.random()*.9,a:.08+Math.random()*.34,p:Math.random()*6.28,s:.04+Math.random()*.15}));
  brain=[];for(let i=0;i<1250;i++){let side=Math.random()<.5?-1:1,a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1),r=.62+Math.random()*.38;brain.push({x:Math.sin(b)*Math.cos(a)*.33*r+side*.17,y:Math.cos(b)*.4*r,z:Math.sin(b)*Math.sin(a)*.29*r,p:Math.random()*6.28,s:.25+Math.random()*.75})}
 }
 function paint(){
  if(!visible||document.hidden){raf=0;return}
  const t=frame/60,cx=w*.5,cy=h*.44,scale=Math.min(w*.76,h*.94),yaw=(pointerX-.5)*.22,pitch=(pointerY-.5)*.1;
  ctx.fillStyle='rgba(7,8,9,.35)';ctx.fillRect(0,0,w,h);
  const haze=ctx.createRadialGradient(cx,cy,4,cx,cy,scale*.75);haze.addColorStop(0,'rgba(220,223,225,.085)');haze.addColorStop(.48,'rgba(160,164,168,.025)');haze.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
  for(const s of stars){s.x+=s.s*.14;if(s.x>w+1)s.x=-1;const a=s.a*(.58+.42*Math.sin(t*.7+s.p));ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fillStyle='rgba(245,245,244,'+a+')';ctx.fill()}
  const pts=brain.map(p=>{const x=p.x*Math.cos(yaw)-p.z*Math.sin(yaw),z=p.x*Math.sin(yaw)+p.z*Math.cos(yaw),y=p.y*Math.cos(pitch)-z*Math.sin(pitch),depth=p.y*Math.sin(pitch)+z*Math.cos(pitch),q=1/(1.16-depth*.3);return{x:cx+x*scale*q,y:cy+y*scale*q,q,depth,p}}).sort((a,b)=>a.depth-b.depth);
  for(const a of pts){ctx.beginPath();ctx.arc(a.x,a.y,a.p.s*a.q,0,Math.PI*2);ctx.fillStyle='rgba(235,237,238,'+(.2+.55*Math.max(0,a.depth+1)*.5)+')';ctx.fill()}
  frame++;if(!reduced)raf=requestAnimationFrame(paint);
 }
 addEventListener('resize',resize);addEventListener('pointermove',e=>{pointerX=e.clientX/Math.max(1,innerWidth);pointerY=e.clientY/Math.max(1,innerHeight)},{passive:true});
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible&&!reduced&&!raf)raf=requestAnimationFrame(paint)}).observe(canvas);
 resize();paint();
})();