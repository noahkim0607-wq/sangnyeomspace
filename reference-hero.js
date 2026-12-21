/* Keep the opening viewport focused on the user's own saved thoughts. */
(() => {
  const hero=document.querySelector('#referenceHero'),world=document.querySelector('#socialWorld');
  if(!hero||!world)return;
  const oldCanvas=hero.querySelector('.hero-brain-canvas');oldCanvas?.remove();
  hero.append(world);
  world.classList.add('world-stage');
  const mapLabel=world.querySelector('.world-top-label>span');if(mapLabel)mapLabel.textContent='오늘의 생각';
  const scrollButton=hero.querySelector('.hero-scroll');
  if(scrollButton){
    scrollButton.innerHTML='<span>오늘의 한 줄</span><i></i>';
    scrollButton.setAttribute('aria-label','오늘의 한 줄로 이동');
    scrollButton.addEventListener('click',()=>document.querySelector('#view-today>.welcome-row')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}));
  }
  const observer=new IntersectionObserver(([entry])=>{
    const fillsViewport=entry.intersectionRect.height>=window.innerHeight*.92;
    document.body.classList.toggle('reference-hero-open',entry.isIntersecting&&fillsViewport);
  },{threshold:[0,.55,.92,1]});
  observer.observe(hero);
  const date=document.querySelector('#heroTodayDate');if(date)date.textContent=new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'short'}).format(new Date());
})();