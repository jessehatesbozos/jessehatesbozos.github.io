/** Candidate negative path only; uses the existing review channel and current projection. */
export function mountEquipment({reviewFetch,getSnapshot}){
  const el=(tag,text)=>{const element=document.createElement(tag);element.textContent=text;return element;};
  const launcher=el('button','Equipment forecasts'); launcher.type='button';launcher.setAttribute('aria-haspopup','dialog');
  document.querySelector('[data-panel="sens"]').prepend(launcher);
  const dialog=el('dialog','');dialog.id='equipment-review';dialog.setAttribute('aria-labelledby','equipment-title');
  const title=el('h2','Synthetic equipment forecasts');title.id='equipment-title';
  const note=el('p','Research equipment is not placed in this wing. Inspect a model subject without changing any observation or scene geometry.');
  const subject=el('select',''); subject.setAttribute('aria-label','Research equipment');
  for(const id of ['equip-hvac-wing-a','equip-hvac-wing-b','equip-plenum-main'])subject.add(new Option(id,id));
  const lead=el('select',''); lead.setAttribute('aria-label','Forecast lead');
  for(const h of [1,3,6])lead.add(new Option(`H${h} · ${h} donor event minute${h===1?'':'s'}`,String(h)));
  const clock=el('p','');const result=el('p','');result.setAttribute('role','status');result.id='equipment-status';
  const request=el('button','Inspect forecast'),close=el('button','Close instrument');request.type=close.type='button';
  dialog.append(title,note,subject,lead,clock,request,result,close);document.body.append(dialog);
  let revision=0,stamp='';
  const invalidate=()=>{revision++;result.textContent='No forecast displayed. Inspect at these review clocks.';};
  function update(){const snapshot=getSnapshot();if(!snapshot)return;
    const next=`WORLD ${snapshot.worldTimeMs} ms · AS-OF ${snapshot.livingWing.knowledgeTimeMs} ms`;
    // Re-evaluate after every governed projection, even if only a source changed.
    clock.textContent=next;stamp=next;invalidate();}
  launcher.onclick=()=>{dialog.showModal();update();};close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{invalidate();launcher.focus();});subject.onchange=lead.onchange=invalidate;
  request.onclick=async()=>{const seq=++revision,at=stamp;result.textContent='Checking the current review…';
    try{const response=await reviewFetch('equipment-review',{headers:{'X-Synthetic-Subject':subject.value,'X-Forecast-Lead':lead.value}});
      if(!response.ok)throw Error('unavailable');const r=await response.json();if(seq!==revision||!dialog.open)return;
      if(at!==`WORLD ${r.worldTimeMs} ms · AS-OF ${r.knowledgeTimeMs} ms`||r.status!=='ABSTAIN'||r.executionAuthorized!==false)throw Error('unqualified');
      result.textContent=`ABSTAIN · ${subject.value} · H${lead.value}. No authorized PX-18 forecast at these clocks. The research subject has no registered spatial and temporal binding. No reading, interval or geometry is displayed.`;
    }catch{if(seq===revision&&dialog.open)result.textContent='UNAVAILABLE · The forecast review could not be verified. No prediction is displayed.';}
  };
  return {update};
}
