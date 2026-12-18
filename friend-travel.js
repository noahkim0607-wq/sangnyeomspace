(() => {
  const rendererScript = document.createElement('script');
  rendererScript.src = 'friend-village-3d.js?v=first-person-v8';
  rendererScript.onload = () => window.renderFriendVillage?.();
  rendererScript.onerror = () => console.error('Unable to load friend-village-3d.js');
  document.head.append(rendererScript);

  const map=document.querySelector('#friendVillageMap');
  if(!map)return;
  let traveling=false;

  map.addEventListener('click',event=>{
    const house=event.target.closest('.friend-house[data-friend], .friend-house[data-suggest]');
    if(!house)return;
    const id=house.dataset.friend||house.dataset.suggest;
    if(!id)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(id==='me'){
      openPerson(id);
      return;
    }
    if(traveling)return;

    const origin=map.querySelector('.my-house .house-person');
    const destination=house.querySelector('.house-person');
    const avatar=personAvatar(person('me'),true,true);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||!origin||!destination||!avatar){
      openPerson(id);
      return;
    }

    const mapRect=map.getBoundingClientRect();
    const originRect=origin.getBoundingClientRect();
    const destinationRect=destination.getBoundingClientRect();
    if(!mapRect.width||!mapRect.height){
      openPerson(id);
      return;
    }
    const start={x:originRect.left+originRect.width/2-mapRect.left,y:originRect.top+originRect.height/2-mapRect.top};
    const end={x:destinationRect.left+destinationRect.width/2-mapRect.left,y:destinationRect.top+destinationRect.height/2-mapRect.top};
    const distance=Math.hypot(end.x-start.x,end.y-start.y);
    const steps=Math.max(8,Math.min(18,Math.ceil(distance/30)));
    const frames=Array.from({length:steps+1},(_,index)=>{
      const progress=index/steps;
      const hop=Math.sin(progress*Math.PI)*Math.min(12,distance*.035);
      return {
        left:`${start.x+(end.x-start.x)*progress}px`,
        top:`${start.y+(end.y-start.y)*progress-hop}px`,
        transform:`translate(-50%, -50%) scale(${1+Math.sin(progress*Math.PI)*.12})`,
        offset:progress
      };
    });

    const traveler=document.createElement('span');
    traveler.className='village-traveler';
    traveler.setAttribute('aria-hidden','true');
    traveler.innerHTML=avatar;
    map.append(traveler);
    traveling=true;
    house.setAttribute('aria-busy','true');
    const finish=()=>{
      traveler.remove();
      house.removeAttribute('aria-busy');
      traveling=false;
      openPerson(id);
    };
    traveler.animate(frames,{duration:Math.max(650,Math.min(1250,distance*3)),easing:'linear',fill:'forwards'}).onfinish=finish;
  },true);
})();
