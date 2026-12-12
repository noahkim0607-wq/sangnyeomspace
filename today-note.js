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
