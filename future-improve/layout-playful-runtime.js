/* V4 semantic pairing across every captured workspace and new preview UI. */
(()=>{
 document.body.dataset.reviewPalette='playful';
 const destructive=/^(delete|remove|reject|discard|löschen|entfernen)\b/i;
 const primary=/\b(generate|create|save|run|start|export|render|import|apply|send|erzeugen|generieren|speichern|exportieren|importieren|anwenden)\b/i;
 const family=classes=>classes.some(c=>/^(?:bg|text|border)-(?:amber|yellow|orange)-/.test(c))?'warning':classes.some(c=>/^(?:bg|text|border)-(?:red|rose)-/.test(c))?'danger':classes.some(c=>/^(?:bg|text|border)-(?:green|emerald)-/.test(c))?'success':null;
 function colourTree(container){
  const all=[...(container.nodeType===1?[container]:[]),...container.querySelectorAll('*')];
  for(const n of all){
   if(!(n instanceof HTMLElement)||/^(CANVAS|VIDEO|IMG|SVG|PATH)$/.test(n.tagName))continue;
   const c=[...n.classList],text=(n.textContent||'').trim();
   const isButton=n.tagName==='BUTTON';
   if(isButton){
    let role='secondary';
    const active=n.getAttribute('aria-selected')==='true'||n.getAttribute('aria-pressed')==='true'||n.getAttribute('aria-current')==='page'||n.getAttribute('aria-current')==='true'||c.some(x=>/--active$|--selected$|--on$/.test(x));
    const solid=c.some(x=>/^bg-(?:red|purple|violet|indigo|blue|cyan|sky|amber|orange|emerald|green)-[4-8]\d\d$/.test(x));
    if(active)role='selected';
    else if(destructive.test(text))role='danger';
    else if(primary.test(text)&&(solid||c.some(x=>/primary|app-primary/.test(x))))role='primary';
    else if(solid)role='selected';
    else if(c.some(x=>/^bg-(?:amber|yellow|orange|red|rose|purple|violet|indigo)-.*\//.test(x)))role=family(c)||'selected';
    if(n.disabled||n.getAttribute('aria-disabled')==='true')role='disabled';
    // Avoid mutating an unchanged attribute: this also bounds the observer below.
    if(n.dataset.playRole!==role)n.dataset.playRole=role;
   }else{
    const status=family(c);
    const tinted=c.some(x=>/^bg-(?:amber|yellow|orange|red|rose|green|emerald)-/.test(x));
    if(status&&tinted&&n.tagName!=='INPUT'&&n.tagName!=='LABEL'&&text.length<1600){if(n.dataset.playRole!==status)n.dataset.playRole=status;}
    else if(status&&c.some(x=>/^text-/.test(x))){if(n.dataset.playText!==status)n.dataset.playText=status;}
    else if(c.some(x=>/^text-(?:purple|violet|indigo|blue|sky|cyan)-/.test(x))){if(n.dataset.playText!=='accent')n.dataset.playText='accent';}
   }
  }
 }
 colourTree(document.body);
 const observer=new MutationObserver(records=>{
  for(const r of records){if(r.type==='childList'){for(const n of r.addedNodes){if(n.nodeType===1)colourTree(n);}}else if(r.type==='attributes'){colourTree(r.target);}}
 });
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','disabled','aria-selected','aria-pressed','aria-current','aria-disabled']});
 // Controls keep an appropriate selected appearance after a native value change.
 document.addEventListener('change',e=>{if(e.target instanceof HTMLElement)colourTree(e.target.closest('section,form,aside')||e.target);});
})();
