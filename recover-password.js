const form=document.querySelector('#resetForm'),message=document.querySelector('#resetMessage');
form.addEventListener('submit',async event=>{
 event.preventDefault();message.textContent='';message.removeAttribute('data-error');
 const values=Object.fromEntries(new FormData(form));
 if(values.password!==values.confirm){message.textContent='두 비밀번호가 일치하지 않습니다.';message.dataset.error='1';return}
 const button=form.querySelector('button');button.disabled=true;
 try{
  const response=await fetch('/api/local-password-reset',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
  const result=await response.json();if(!response.ok)throw Error(result.error||'재설정하지 못했습니다.');
  form.reset();message.textContent='비밀번호를 재설정했습니다. 새 비밀번호로 다시 로그인해 주세요.';
 }catch(error){message.textContent=error.message;message.dataset.error='1'}finally{button.disabled=false}
});
