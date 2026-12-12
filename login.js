const $=s=>document.querySelector(s),login=$('#loginForm'),register=$('#registerForm'),toggle=$('#formToggle'),error=$('#loginError'),recoveryLink=$('#recoveryLink'),recoveryDialog=$('#recoveryDialog');let isRegister=false;const localRecovery=['localhost','127.0.0.1'].includes(location.hostname);
recoveryLink.onclick=()=>{if(localRecovery){location.href='/recover-password';return}recoveryDialog.hidden=false;$('#recoveryClose').focus()};$('#recoveryClose').onclick=$('#recoveryConfirm').onclick=()=>{recoveryDialog.hidden=true;recoveryLink.focus()};recoveryDialog.onclick=e=>{if(e.target===recoveryDialog)recoveryDialog.hidden=true};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!recoveryDialog.hidden)recoveryDialog.hidden=true});toggle.onclick=()=>{isRegister=!isRegister;login.hidden=isRegister;register.hidden=!isRegister;recoveryLink.hidden=isRegister;$('#formTitle').textContent=isRegister?'처음이라면, 여기서 시작해요':'다시 만나서 반가워요';$('#formDescription').textContent=isRegister?'가입하고 오늘의 생각을 남겨봐요.':'로그인하고 오늘의 연결을 이어가요.';toggle.textContent=isRegister?'이미 가입했나요? 로그인':'처음이라면, 계정 만들기';error.textContent=''};
async function submit(form,endpoint){error.textContent='';let button=form.querySelector('button');button.disabled=true;try{let data=Object.fromEntries(new FormData(form));let res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(data)});let result=await res.json();if(!res.ok)throw Error(result.error||'요청을 처리하지 못했습니다.');if(result.firstAdmin)sessionStorage.setItem('welcomeAdmin','1');location.replace('/today-note?afterLogin=1')}catch(e){error.textContent=e.message}finally{button.disabled=false}}
login.onsubmit=e=>{e.preventDefault();submit(login,'/api/login')};register.onsubmit=e=>{e.preventDefault();submit(register,'/api/register')};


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