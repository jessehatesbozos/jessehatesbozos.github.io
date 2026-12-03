(() => {
  'use strict';
  document.querySelectorAll('[data-stage]').forEach(stage => {
    const viewport=stage.querySelector('.stage-viewport'), badge=stage.querySelector('.stage-badge'), caption=stage.querySelector('.stage-caption');
    const tabs=Array.from(stage.querySelectorAll('.stage-tab'));
    tabs.forEach(tab=>tab.addEventListener('click',()=>{
      if(tab.getAttribute('aria-pressed')==='true')return;
      const src=tab.dataset.src;
      if(!src)return;
      const live=tab.dataset.mode==='iframe';
      const node=document.createElement(live?'iframe':'img');
      node.src=src;
      if(live){node.title=tab.dataset.alt||'Interactive project';node.allow='fullscreen';node.allowFullscreen=true;node.referrerPolicy='strict-origin-when-cross-origin';}
      else{node.alt=tab.dataset.alt||'';node.decoding='async';}
      viewport.querySelectorAll('img,iframe').forEach(n=>n.remove());
      viewport.classList.toggle('is-live',live);
      viewport.append(node);
      tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===tab)));
      badge.textContent=tab.dataset.badge||'';
      caption.textContent=tab.dataset.caption||'';
    }));
  });
  const stages={
    ingest:['01 / INGEST','Collect observations.','Receive distributed observations while retaining source identity, timestamps and provenance.'],
    ground:['02 / GROUND','Establish context.','Resolve entities, time windows and spatial references against a defined ontology while retaining unresolved observations.'],
    reconstruct:['03 / RECONSTRUCT','Build a bounded hypothesis.','Combine compatible observations into a reconstruction while explicitly representing gaps and competing explanations.'],
    explain:['04 / EXPLAIN','Trace the evidence.','Expose the source observations, assumptions and uncertainty supporting a proposed reconstruction.'],
    challenge:['05 / CHALLENGE','Make revision possible.','Allow human review, contradiction and new observations to change the reconstruction without erasing the original evidence.']
  };
  const controls=Array.from(document.querySelectorAll('[data-stage-key]'));
  controls.forEach(btn=>btn.addEventListener('click',()=>{
    const item=stages[btn.dataset.stageKey];if(!item)return;
    controls.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
    ['system-label','system-title','system-description'].forEach((id,i)=>document.getElementById(id).textContent=item[i]);
  }));
  const form=document.getElementById('written-enquiry-form');
  if(form)form.addEventListener('submit',event=>{
    event.preventDefault();
    const d=new FormData(form),val=k=>String(d.get(k)||'').trim();
    const subject='Project enquiry — '+val('scope');
    const body=['Hello Jesse,','','Name: '+val('name'),'Organisation: '+val('org'),'Engagement: '+val('scope'),'Budget / timeline: '+val('budget'),'','Written brief:',val('brief')].join('\n');
    window.location.href='mailto:jessmichaelwilson@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  });
})();
