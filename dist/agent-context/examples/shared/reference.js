(()=>{const root=document.documentElement;const q=(s,r=document)=>r.querySelector(s);const qa=(s,r=document)=>[...r.querySelectorAll(s)];const appearance=q('#appearance'),density=q('#density');function theme(){root.dataset.theme=appearance?.value==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(appearance?.value||'light');root.dataset.density=density?.value||'standard'}appearance?.addEventListener('change',theme);density?.addEventListener('change',theme);matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);theme();qa('[data-open]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.open).showModal()));qa('[data-page]').forEach(b=>b.addEventListener('click',()=>{qa('[data-page]').forEach(x=>x.removeAttribute('aria-current'));b.setAttribute('aria-current','page');q('[data-page-output]',b.closest('.sample')).textContent=b.dataset.page==='1'?'Page 1: Atlas':'Page 2: Origin'}));qa('[data-tabs]').forEach(r=>{const t=qa('[role=tab]',r);function activate(i){t.forEach((b,j)=>{b.setAttribute('aria-selected',String(i===j));b.tabIndex=i===j?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=i!==j});t[i].focus()}t.forEach((b,i)=>{b.addEventListener('click',()=>activate(i));b.addEventListener('keydown',e=>{let j;if(e.key==='ArrowRight')j=(i+1)%t.length;if(e.key==='ArrowLeft')j=(i+t.length-1)%t.length;if(e.key==='Home')j=0;if(e.key==='End')j=t.length-1;if(j!==undefined){e.preventDefault();activate(j)}})})});qa('[data-menu]').forEach(r=>{let b=q('[aria-haspopup]',r),m=q('[role=menu]',r),items=qa('[role=menuitem]',r);function close(){m.hidden=true;b.setAttribute('aria-expanded','false');b.focus()}function open(){m.hidden=false;b.setAttribute('aria-expanded','true');items[0].focus()}b.addEventListener('click',()=>m.hidden?open():close());b.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();open()}});items.forEach((x,i)=>{x.addEventListener('click',()=>{const title=q('[data-title]',r);title.textContent=i===0?'Atlas field survey':'Atlas';q('[data-menu-output]',r).textContent='Project title: '+title.textContent;close()});x.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length].focus()}if(e.key==='Home'||e.key==='End'){e.preventDefault();items[e.key==='Home'?0:items.length-1].focus()}})});r.addEventListener('focusout',e=>{if(!r.contains(e.relatedTarget)){m.hidden=true;b.setAttribute('aria-expanded','false')}})});qa('.tooltip-wrap').forEach(r=>{r.addEventListener('keydown',e=>{if(e.key==='Escape')r.classList.add('dismissed')});r.addEventListener('focusout',()=>r.classList.remove('dismissed'));r.addEventListener('mouseleave',()=>r.classList.remove('dismissed'))});qa('form[data-local]').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();q('[data-form-result]',f).textContent='Local validation passed. No data transmitted.'}));})();
// Each workshop is scoped to the specimen containing its controls.
document.querySelectorAll('.sample').forEach(sample => {
  const status = sample.querySelector('[role=status]');
  const preview = sample.querySelector('[data-preview]');
  const toast = sample.querySelector('[data-toast]');
  if (toast) {
    const dismiss = sample.querySelector('[data-dismiss-toast]');
    let timer, count = 0;
    function clear() {
      clearTimeout(timer);
      if (document.activeElement === dismiss) toast.focus();
      dismiss.hidden = true;
      status.textContent = '';
    }
    toast.addEventListener('click', () => {
      clearTimeout(timer);
      status.textContent = `Local notification ${++count}.`;
      dismiss.hidden = false;
      timer = setTimeout(clear, 6000);
    });
    dismiss.addEventListener('click', clear);
  }
  if (preview) {
    sample.addEventListener('change', ({target}) => {
      const name = target.labels?.[0]?.textContent.trim() || 'Value';
      preview.textContent = target.type === 'checkbox' ? `${name}: ${target.checked ? 'on' : 'off'}.`
        : target.type === 'radio' ? `Visibility: ${name}.`
        : `${name}: ${(target.tagName === 'TEXTAREA' ? target.value : target.value.trim()) || 'empty'}.`;
    });
  }
  for (const button of sample.querySelectorAll('[data-demo-action]')) {
    button.addEventListener('click', () => {
      const list = sample.querySelector('[data-created]');
      const item = document.createElement('li');
      item.textContent = `${button.hasAttribute('aria-label') ? 'Item' : 'Project'} ${list.children.length + 1}`;
      list.append(item);
      if (sample.querySelector('[data-empty-hint]')) {
        sample.querySelector('[data-empty-hint]').hidden = true;
        sample.querySelector('[data-collection-heading]').textContent = 'Local projects';
      }
      status.textContent = `${item.textContent} added to this sample.`;
    });
  }
  const choices = [...sample.querySelectorAll('[data-result]')];
  choices.forEach(button => button.setAttribute('aria-pressed', String(status.textContent === button.dataset.result)));
  choices.forEach(button => button.addEventListener('click', () => {
    choices.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    status.textContent = button.dataset.result;
  }));
  const steps = [...sample.querySelectorAll('[data-step]')];
  const next = {approve: ['execute', 'decline'], decline: ['restart'], execute: ['restore'], restore: ['approve', 'decline'], restart: ['approve', 'decline']};
  steps.forEach(button => button.addEventListener('click', () => {
    if (button.disabled) return;
    const step = button.dataset.step;
    const rows = [...sample.querySelectorAll('[data-approval] li')];
    if (step === 'execute' || step === 'restore') rows.forEach(row => {
      row.textContent = `${row.textContent.split(' · ')[0]} · ${step === 'execute' ? 'Archived' : 'Active'}`;
    });
    const archived = rows.filter(row => row.textContent.endsWith(' · Archived')).length;
    const message = {approve: 'Approved. Execute to archive locally.', decline: 'Declined.', execute: 'Local archive complete.', restore: 'Collection restored. Proposal ready.', restart: 'Proposal restarted.'};
    status.textContent = `${message[step]} ${archived} archived; ${rows.length - archived} active.`;
    steps.forEach(control => control.disabled = !next[step].includes(control.dataset.step));
    steps.find(control => !control.disabled).focus();
  }));
  const search = sample.querySelector('[data-search]');
  if (search) {
    const filter = () => {
      const rows = [...sample.querySelectorAll('[data-results] li')];
      rows.forEach(row => row.hidden = !row.textContent.toLowerCase().includes(search.value.trim().toLowerCase()));
      const count = rows.filter(row => !row.hidden).length;
      status.textContent = count ? `${count} matching projects.` : 'No matches. Clear the search to see all projects.';
    };
    search.addEventListener('input', filter);
    sample.querySelector('[data-clear]').addEventListener('click', () => { search.value = ''; filter(); search.focus(); });
  }
});
document.addEventListener('keydown', event => {
  const disclosure = event.target.closest('details[open]');
  if (event.key === 'Escape' && disclosure) {
    disclosure.open = false;
    disclosure.querySelector('summary').focus();
  }
});
