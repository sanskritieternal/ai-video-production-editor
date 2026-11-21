/* Review controls for measuring scrollports inside each isolated snapshot. */
const scrollAuditResults=[];
const auditPending=new Map();let auditRunning=false;
addEventListener('message',e=>{
 if(e.source!==frame.contentWindow||e.data?.scrollAudit!==true)return;
 const pending=auditPending.get(e.data.requestId);if(!pending)return;
 auditPending.delete(e.data.requestId);pending(e.data.report);
});
function measureCurrent(){
 const id='scroll-'+Date.now()+'-'+Math.random();
 return new Promise(resolve=>{
  const timer=setTimeout(()=>{auditPending.delete(id);resolve({passed:false,error:'Snapshot scroll audit timed out'});},12000);
  auditPending.set(id,report=>{clearTimeout(timer);resolve(report);});
  frame.contentWindow.postMessage({auditScroll:true,requestId:id},'*');
 });
}
function scrollReportDialog(){
 let d=document.getElementById('scrollReport');
 if(!d){d=document.createElement('dialog');d.id='scrollReport';document.body.append(d);}
 d.replaceChildren();
 const h=document.createElement('h2');h.textContent='Scrolling checks';d.append(h);
 const p=document.createElement('p');const passed=scrollAuditResults.filter(r=>r.report.passed).length;p.textContent=passed+' / '+scrollAuditResults.length+' view-size checks passed scrolling, clipping and computed text contrast. Canvas panning, provider operations and full accessibility are outside this check.';d.append(p);
 const save=document.createElement('button');save.textContent='Save audit JSON';save.onclick=()=>{const blob=new Blob([JSON.stringify({createdAt:new Date().toISOString(),passed,total:scrollAuditResults.length,results:scrollAuditResults},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='layout-review-audit.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};d.append(save);
 for(const result of [...scrollAuditResults].sort((a,b)=>Number(a.report.passed)-Number(b.report.passed))){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=(result.report.passed?'PASS · ':'CHECK · ')+result.label+' · '+(result.screen||'current size');details.append(summary);const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 monospace';pre.textContent=JSON.stringify(result.report,null,2);details.append(pre);d.append(details);}
 const close=document.createElement('button');close.textContent='Close';close.onclick=()=>d.close();d.append(close);d.showModal();
}
$('checkScroll').onclick=async()=>{
 if(auditRunning)return;
 if($('layout').value!=='playful'){note('Select V5 white + scrolling to check the proposed layout.');return;}
 const report=await measureCurrent();scrollAuditResults.splice(0,scrollAuditResults.length,{label:current.label,report});note((report.passed?'PASS':'CHECK')+' · '+current.label+' · '+(report.tests?.length||0)+' overflowing regions tested.');scrollReportDialog();
};
$('checkAllScroll').onclick=async()=>{
 if(auditRunning)return;
 if($('layout').value!=='playful'){note('Select V5 white + scrolling to check the proposed layout.');return;}
 auditRunning=true;scrollAuditResults.length=0;const saved=current,savedScreen=$('screen').value;const started=performance.now();
 $('page').disabled=true;$('view').disabled=true;$('layout').disabled=true;$('screen').disabled=true;
 try{
  for(const screen of ['1440x850']){
   $('screen').value=screen;const [width,height]=screen.split('x');frame.style.width=width+'px';frame.style.height=height+'px';
   for(const [index,spec]of data.pages.entries()){
   await new Promise(resolve=>{const timeout=setTimeout(resolve,7000);frame.addEventListener('load',()=>{clearTimeout(timeout);resolve();},{once:true});show(spec);});
   const report=await measureCurrent();scrollAuditResults.push({label:spec.label,id:spec.id,screen,report});
   note('Checking '+screen+' · '+(index+1)+' / '+data.pages.length+' · '+spec.label+' · '+scrollAuditResults.filter(r=>!r.report.passed).length+' need review');
   }
  }
 }finally{
  auditRunning=false;$('page').disabled=false;$('view').disabled=false;$('layout').disabled=false;$('screen').disabled=false;$('screen').value=savedScreen;resize();show(saved);
 }
 const passed=scrollAuditResults.filter(r=>r.report.passed).length;note('Scroll audit complete: '+passed+' / '+scrollAuditResults.length+' passed in '+Math.round((performance.now()-started)/1000)+' seconds.');
 scrollReportDialog();
};
