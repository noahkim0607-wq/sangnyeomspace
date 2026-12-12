/* The opening viewport is the live connection map: one brain, one network. */
(() => {
  const hero=document.querySelector('#referenceHero'),world=document.querySelector('#socialWorld');
  if(!hero||!world)return;
  const oldCanvas=hero.querySelector('.hero-brain-canvas');oldCanvas?.remove();
  hero.append(world);
  world.classList.add('world-stage');
  const mapLabel=world.querySelector('.world-top-label>span');if(mapLabel)mapLabel.textContent='오늘의 연결 · 생각의 지도';
  const scrollButton=hero.querySelector('.hero-scroll');
  if(scrollButton){
    scrollButton.innerHTML='<span>오늘의 한 줄</span><i></i>';
    scrollButton.setAttribute('aria-label','오늘의 한 줄로 이동');
    scrollButton.addEventListener('click',()=>document.querySelector('#view-today>.welcome-row')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}));
  }
  const selectNode=(event)=>{
    const node=event.target.closest('.world-person');if(!node)return;
    const id=node.dataset.person,previous=world.dataset.selectedPerson;
    if(previous===id)return;
    event.preventDefault();event.stopImmediatePropagation();
    world.dataset.selectedPerson=id;
    world.querySelectorAll('.world-person.selected-node').forEach(el=>el.classList.remove('selected-node'));
    node.classList.add('selected-node');
    const focus=document.querySelector('#mapFocus');if(!focus)return;
    const title=node.title||'',thought=title.includes(' · ')?title.slice(title.indexOf(' · ')+3):'오늘의 생각을 남겼어요.';
    const name=node.querySelector('.node-name')?.textContent||node.getAttribute('aria-label')||'오늘의 이웃';
    const avatar=node.firstElementChild?.cloneNode(true);
    const face=document.querySelector('#mapFocusAvatar');face.replaceChildren();if(avatar)face.append(avatar);
    document.querySelector('#mapFocusName').textContent=name;
    document.querySelector('#mapFocusTag').textContent='오늘의 연결 이웃';
    document.querySelector('#mapFocusThought').textContent='“'+thought+'”';
    document.querySelector('#mapFriendBtn').hidden=true;
    document.querySelector('#mapRoomBtn').hidden=true;
    focus.hidden=false;focus.classList.add('node-preview');
  };
  const nodes=document.querySelector('#worldNodes');
  nodes?.addEventListener('click',selectNode,true);
  nodes?.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){const n=event.target.closest('.world-person');if(n&&world.dataset.selectedPerson!==n.dataset.person)selectNode(event)}},true);
  document.querySelector('#worldNodes')?.addEventListener('click',event=>{if(!event.target.closest('.world-person')){world.dataset.selectedPerson='';world.querySelectorAll('.selected-node').forEach(el=>el.classList.remove('selected-node'));(()=>{const preview=document.querySelector('#mapFocus');if(preview){preview.classList.remove('node-preview');preview.hidden=true}})()}});
  const observer=new IntersectionObserver(([entry])=>document.body.classList.toggle('reference-hero-open',entry.isIntersecting),{threshold:.55});
  observer.observe(hero);
  const date=document.querySelector('#heroTodayDate');if(date)date.textContent=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short'}).format(new Date());
})();