(function () {

  'use strict';
  const {esc,shell,state,desks:D,imageSession:A,imageTools:T,continuity:C,imageEngine:E}=CS;
  const {pad,btn}=D;
  const index=o=>o.recipe.order;
  const fileRef=o=>A.frame(o).img;
  const decode=async src=>{
    const img=await E.load(src);
    const c=E.canvas(img.width,img.height),g=c.getContext('2d');
    g.drawImage(img,0,0);
    const pixels=g.getImageData(0,0,c.width,c.height).data;
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels));
    return `${img.width}x${img.height}:`+Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
  };
  const hash=async v=>v.digest||=await decode(v.img);
  async function importShots(chosen){
    const batch=A.batch,items=batch.items,files=Array.from(chosen);
    const lookup=new Map(items.map(o=>[index(o)+1,o]));
    const counts=new Map(),existing=new Map();
    const records=files.map(file=>{
      const match=file.name.match(/^(?:shot[-_ ]?)?(\d{1,3})(?=[._ -])/i);
      const n=match&&Number(match[1]);
      if(n)counts.set(n,(counts.get(n)||0)+1);
      return {file,n,item:lookup.get(n)};
    });
    const seen=new Map();
    for(const item of items)if(!A.frame(item).pending)existing.set(await hash(A.frame(item)),index(item)+1);
    for(const r of records){
      if(!r.n){r.problem='缺少镜号';continue;}
      if(!r.item){r.problem='计划外镜号';continue;}
      if(counts.get(r.n)>1){r.problem='同一镜号多份文件';continue;}
      try{
        r.img=await T.readPhoto(r.file);
        r.digest=await decode(r.img);
        const eq=existing.get(r.digest)||seen.get(r.digest);
        if(eq)r.problem=eq===r.n?'与现版相同':`与第 ${eq} 镜相同`;
        else {
          seen.set(r.digest,r.n);
          const [w,h]=r.digest.split(':')[0].split('x').map(Number);
          const [a,b]=r.item.recipe.input.ratio.split(':').map(Number);
          r.warn=Math.abs(w/h-a/b)>.025;
          const ticket=r.file.name.match(/-cs([a-f0-9]{16})(?=[.-])/i)?.[1];
          const expected=r.item.recipe.ticket;
          if(ticket&&'cs'+ticket!==expected)r.problem='批次或配方不符';
          else if(!ticket)r.manual=true;
          r.include=!r.warn&&!r.manual&&!r.problem;
        }
      }catch{r.problem='文件无法读取';}
    }
    if(batch!==A.batch)return;
    const missing=items.filter(o=>!counts.has(index(o)+1)).map(o=>pad(index(o)));
    shell.openDialog({title:'按镜号回传',wide:true,body:`<div class="cc-import"><div class="dt-line">按任务包文件名回传，只有镜号时手动核对<span>${missing.length?'沿用现版 · '+missing.join(' / '):'镜号齐全'}</span></div>
       ${records.map((r,i)=>`<label><input type="checkbox" data-file-row="${i}" ${r.include?'checked':''} ${r.problem?'disabled':''}>${r.img?`<img src="${r.img}" alt="">`:'<i></i>'}<span>${esc(r.file.name)}</span><span>${esc(r.item?.recipe.name||'—')}</span><small class="${r.problem||r.warn?'cc-warn':''}">${r.problem||(r.warn?'比例不符，核对后勾选':r.manual?'仅镜号匹配，需核对':'新增 v'+(r.item.versions.length+1))}</small></label>`).join('')}</div>`,
       foot:`<span id="ccCount" class="is-space"></span><button class="btn btn-secondary" data-close-dialog>取消</button>${btn('import','确认回传',true)}`,
       onMount(body,foot){
         const el=foot.querySelector('[data-do=import]');
         function summary(){
           const num=records.filter(r=>r.include).length;
           el.disabled=!num;foot.querySelector('#ccCount').textContent=`新增 ${num} 版 · 其余 ${items.length-num} 镜保持不变`;
         }
         body.querySelectorAll('[data-file-row]').forEach(box=>box.onchange=()=>{records[+box.dataset.fileRow].include=box.checked;summary();});
         summary();
         el.onclick=()=>{
           const updates=records.filter(r=>r.include&&!r.problem);
           for(const r of updates){
             const o=r.item;
             o.versions.push({img:r.img,digest:r.digest,origin:'按镜回传',parent:o.version,recipe:A.frame(o).recipe||o.recipe});
             if(A.frame(o).pending)o.picked=true;
             o.version=o.versions.length-1;
           }
           CS.light?.publish(updates.at(-1).item,true);shell.closeDialog();A.choose(items.indexOf(updates[0].item));A.persist();CS.render();
         };
       }});
  }
  async function loadVersion(o,file){
    const parent=o.version;
    const img=await T.readPhoto(file),digest=await decode(img);
    for(const item of A.batch.items)if(!A.frame(item).pending&&await hash(A.frame(item))===digest)return shell.toast(`与第 ${pad(index(item))} 镜相同，未重复导入`);
    if(parent===o.version&&A.current()===o)A.addVersion(o,img,'外部回传',{digest});
  }
  function sheet(){
    const {batch}=A;
    const items=batch.items;
    const {duplicates,valid,pending}=C.audit(items);
    const passed=valid.filter(o=>A.frame(o).review?.result==='通过');
    const anchor=batch.approval;
    const records=items.map((o,i)=>{
      const v=A.frame(o),r=v.recipe||o.recipe;
      const issue=v.pending?'待回传':duplicates.has(o)?`与 ${pad(index(duplicates.get(o)))} 重复`:v.review?.result||'待审';
      return `<button data-go="${i}" class="cc-record"><img src="${esc(fileRef(o))}" alt=""><b>${pad(r.order)}　${esc(r.name)}</b><span>${r.refs.filter(x=>x.key==='char').length||'—'}</span><span>${esc(r.style?.name||'原色')}</span><span>v${o.version+1}</span><span class="${duplicates.has(o)?'cc-warn':''}">${esc(issue)}</span></button>`;
    });
    shell.openDialog({title:'交付检查 · '+batch.draft.title,wide:true,body:`<div class="cc-report"><div class="dt-title"><b>${items.length} 镜 · ${valid.length} 张不同画面 · ${pending.length} 待回传 · ${passed.length} 张通过</b><small>${anchor?'已确认 '+pad(anchor.order)+' v'+(anchor.version+1):'尚未确认母片'}</small></div><div class="cc-record"><i></i><span>镜头</span><span>身份图</span><span>风格</span><span>版本</span><span>审核</span></div>${records.join('')}</div>`,
      foot:`<button class="btn btn-secondary" data-close-dialog>关闭</button>${btn('pack','逐镜配方')}${btn('ready','下载通过项',true,!passed.length)}`,
      onMount(b,f){
        b.querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>{shell.closeDialog();A.choose(+el.dataset.go);D.nav('review');});
        D.events(f,{pack:()=>A.jobPack(items.map(o=>A.frame(o).recipe||o.recipe)),ready:()=>A.downloadOptions(passed.map(o=>({src:fileRef(o),title:`${pad(index(o))}-${o.recipe.name}-v${o.version+1}`})))});
      }});
  }

  function delta(batch,plans) {
    if(!batch.approval||batch.draft.task!=='series'||state.image.studio.task!=='series'||plans.length!==batch.items.length)return null;
    const a=batch.approval;
    const stamp=r=>JSON.stringify([r.name,r.type,r.directive,r.refs.filter(x=>x.key!=='baseline').map(x=>[x.id,x.key,x.img,x.rule]),r.input.model,r.input.styleMix,r.style?.grade]);
    const updated=plans.filter((r,i)=>r.order!==batch.items[i].recipe.order||stamp(r)!==stamp(batch.items[i].recipe));
    if(updated.some(r=>r.order===a.order)||a.order!==state.image.studio.trialIndex)return null;
    return {updated,baseline:a,plans:CS.desks.withBaseline(plans,a)};
  }
  function changesDialog(plan){
    const {batch}=A;
    const {updated,baseline,plans}=plan;
    const count=updated.length,keep=plans.length-count;
    const issues=CS.desks.check(plans).filter(r=>r.stop);
    const titles=updated.map(r=>pad(r.order));
    const pending=updated.map(r=>plans[r.order]);
    shell.openDialog({title:'本轮改动',wide:true,
      body:`<div class="cc-report">
        <div class="dt-title"><b>${count?'变化 '+count+' 镜 · 沿用 '+keep+' 镜':'配方未变 · 可直接沿用本组'}</b><small>母片 ${pad(baseline.order)} · v${baseline.version+1}</small></div>
        ${plans.map((r,i)=>{
          const item=batch.items[i],old=item.recipe,changed=titles.includes(pad(i));
          const reasons=[];
          if(r.input.prompt!==old.input.prompt)reasons.push('描述');
          if(r.input.styleId!==old.input.styleId)reasons.push('风格');
          for(const k of ['char','pose','costume','main'])if(r.refs.find(x=>x.key===k)?.id!==old.refs.find(x=>x.key===k)?.id)reasons.push(CS.desks.kinds[k]);
          return `<div class="cc-delta ${changed?'changed':''}"><img src="${esc(fileRef(item))}" alt=""><b>${pad(i)} · ${esc(r.name)}</b><span>${changed?reasons.join(' / ')||'输入变化':'沿用 v'+(item.version+1)}</span>
          <span>${changed?esc(r.input.prompt):esc(A.frame(item).review?.result||'保留选片与审片记录')}</span></div>`;
        }).join('')}
        <div id="deltaStatus" class="dt-line">${esc(issues.map(q=>q.message).join(' · ')||`本地演示 · ¥0　${count} 项任务`)}</div>
      </div>`,
      foot:`<button class="btn btn-secondary" data-close-dialog>关闭</button>${count?btn('pack','差异包')+btn('update','只更新改动',true,issues.length):btn('open','去审片',true)}`,
      onMount(b,f){
        CS.desks.events(f,{
          open(){shell.closeDialog();CS.desks.nav('review');},
          pack(){A.jobPack(pending);},
          async update(el){
            el.disabled=true;
            const results=[];
            for(const r of pending){
              const item=batch.items[r.order];
              try{
                const v=(await A.produce(r)).versions[0];
                if(!el.isConnected||!document.querySelector('#dialogBackdrop.open')||A.batch!==batch)return;
                if(v.img===fileRef(item)||await hash(v)===await hash(A.frame(item)))continue;
                results.push({r,item,v});
              }catch{continue;}
            }
            if(!el.isConnected||!document.querySelector('#dialogBackdrop.open')||A.batch!==batch)return;
            if(!results.length){b.querySelector('#deltaStatus').textContent='本地未得到不同画面，原版本不变。可导出差异包。';return;}
            for(const {r,item,v} of results){
              const parent=item.version;
              item.versions.forEach(ver=>{ver.recipe||=item.recipe;});
              item.versions.push({...v,recipe:r,parent,origin:'差异试拍'});
              item.version=item.versions.length-1;item.recipe=r;
            }
            if(results.length===count)batch.draft=structuredClone(state.image.studio);
            shell.closeDialog();A.choose(results[0].r.order);await A.persist();CS.desks.nav('review');
            shell.toast(`新增 ${results.length} 版 · 沿用 ${plans.length-results.length} 镜`);
          }
        });
      }});
  }


  CS.delivery={delta,changesDialog,importShots,loadVersion,sheet};

})();
