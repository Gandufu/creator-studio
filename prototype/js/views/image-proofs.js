(function () {

  'use strict';
  const {desks:D,optics,esc,imageEngine:E,state,imageSession:A,imageTools:T,shell}=CS,im=state.image;
  const {renderers,side,btn,segment,split,events,field,choices,line,file,pad,nav}=D;
  const C=CS.continuity;
  const refresh=()=>CS.render();
  const recipe=o=>A.frame(o).recipe||o.recipe;
  const validCount=o=>o.versions.filter(v=>!v.pending).length;
  const status=o=>A.frame(o).pending?'待回传':A.frame(o).review?.result||'待审';
  let swap=false,mode='pair',filter='全部',priorBatch;
  const reasons={
    '脸偏了':'按原始身份图重新核对脸型和五官，只调整面部。',
    '衣服错':'修正衣领与袖口，保持人物、发丝和背景。',
    '姿势错':'对照白模校正肩线、肘腕和承重关系。服装不变。',
    '风格漂移':'恢复母片的色温与高光层次，构图不变。',
    '局部瑕疵':'仅修复圈选区域，保留周围纹理。'
  };
  function revision(o,issue,note){
    const r=structuredClone(recipe(o)),old=structuredClone(r),version=o.version;
    const key=({'脸偏了':'char','衣服错':'costume','姿势错':'pose','风格漂移':'style'})[issue];
    const library={char:im.characters,costume:im.refs.costume,pose:im.refs.pose,style:im.styles}[key]||[];
    const draft=[...library.map(v=>({id:v.id,name:v.name,img:v.avatar?C.identityRefs(v)[0].img:v.thumb||v.files[0].img}))];
    if(key==='char'){
      const person=im.characters.find(p=>p.id===r.input.charId);
      if(person?.anchors)draft.unshift(...C.originalRefs(person).map(v=>({id:person.id,img:v.img,name:v.label,single:true})));
    }
    const selectRef=el=>{
      const target=draft[+el.value];
      Object.assign(r,structuredClone(old));
      if(!target)return;
      if(key==='style'){
        const style=structuredClone(im.styles.find(v=>v.id===target.id));
        r.style=style;r.input.styleId=style.id;r.input.styleMix=style.grade?.mix??55;
        C.replace(r,'style',C.styleRefs(style));
      }else if(key==='char'){
        const person=C.snapshot(target.id);
        if(target.single){person.avatar=target.img;person.approvedRefs=[{img:target.img,label:target.name}];}
        r.input.charId=target.id;r.input.identity=person;r.input.lockedPerson=person;
        C.replace(r,key,C.refs(person,r.input.poseIds[0],r.input.costumeIds[0]));
      }else{
        const item=library.find(v=>v.id===target.id);
        r.input[key==='pose'?'poseIds':'costumeIds']=[target.id];
        const rule=key==='pose'?'只取动作和重心。':'保留款式与面料细节。';
        C.replace(r,key,[{...target,key,rule:rule+(item?.prompt||'')}]);
      }
    };
    shell.openDialog({title:`第 ${pad(r.order)} 镜 · ${issue}`,wide:true,body:`<div class="dt-retake"><img src="${A.frame(o).img}" alt=""><div class="is-form">
      <b>仅修改 ${esc(r.name)} · v${version+1}</b>
      ${draft.length?field('替换本镜参考',choices([['-1','沿用当前参考'],...draft.map((x,i)=>[i,x.name])],-1,'dtSwap')):''}
      <div id="dtChange"></div>
      <textarea class="textarea" id="dtNote" rows="3">${esc(note||reasons[issue])}</textarea>
      <small>仅 1 镜 · 其他 ${A.batch.items.length-1} 镜保持原版 · 本地 ¥0</small></div></div>`,
      foot:`<button class="btn btn-secondary" data-close-dialog>取消</button>${btn('pack','修订包')}${btn('redo','生成候选',true)}`,onMount(b,f){
        const change=b.querySelector('#dtSwap');
        const view=()=>{
          const target=change?draft[+change.value]:null;
          b.querySelector('#dtChange').innerHTML=`<div class="dt-diff">${r.refs.map(x=>`<figure class="${x.id===target?.id?'new':''}"><img src="${esc(x.img)}" alt=""><figcaption>${D.kinds[x.key]}</figcaption></figure>`).join('')}</div>`;
        };
        if(change)change.onchange=()=>{selectRef(change);view();};
        view();
        function build(){
          const next=structuredClone(r);
          next.correction='本镜修订：'+b.querySelector('#dtNote').value;
          next.directive=C.directive(next);
          return D.compile(next);
        }
        events(f,{pack:()=>A.jobPack([build()],[{src:A.frame(o).img,file:'parent.'+(A.frame(o).img.startsWith('data:image/png')?'png':'jpg')}]),
          async redo(el){
            el.disabled=true;
            try{
              const task=build();
              if((key==='pose'||key==='char')&&change?.value!=='-1'){
                shell.toast('身份或姿势重构需模型执行，已备好修订包');
                A.jobPack([task]);return;
              }
              const next=(await A.produce(task)).versions[0];
              if(next.pending){A.jobPack([task]);return;}
              let img=next.img;
              if(issue==='衣服错'&&task.input.charId==='snow'&&task.input.sample===1&&change?.value==='-1')img=E.path('snow-red');
              if(!b.querySelector('#dtNote')||!document.querySelector('#dialogBackdrop.open')||o.version!==version)return;
              if(img===A.frame(o).img){shell.toast('本地没有新候选，可导出修订包');return;}
              shell.closeDialog();mode='pair';
              A.addVersion(o,img,'单镜样片',{recipe:task,issue,instruction:b.querySelector('#dtNote').value});
            }finally{el.disabled=false;}
          }});
      }});
  }
  renderers.review=root=>{
    const {batch}=A,items=batch.items,o=A.current(),v=A.frame(o),r=recipe(o);
    if(priorBatch!==batch.id){mode=batch.draft.wire?(batch.items.length>1?'matrix':'single'):'pair';filter='全部';priorBatch=batch.id;}
    if(CS.light.matrixRequested){mode='matrix';filter='全部';CS.light.matrixRequested=false}
    if(!items.every(it=>it.recipe.wireInputs)&&mode==='matrix')mode='all';
    CS.light.publish(o);
    const master=batch.approval||{img:items.find(x=>x.recipe.order===batch.draft.trialIndex)?.versions[0].img||items[0].versions[0].img,order:batch.draft.trialIndex??0};
    const prior=o.versions[v.parent??(o.version===0?1:0)];
    const inputs=r.wireInputs;
    const sibling=inputs&&items.find(it=>{
      const other=recipe(it).wireInputs;
      return it!==o&&other&&!A.frame(it).pending&&['pose','person','style'].every(key=>inputs[key].join()===other[key].join())&&inputs.wear.join()!==other.wear.join();
    });
    const compare=prior||(sibling?A.frame(sibling):master);
    const showPair=!v.pending&&mode==='pair'&&(!inputs||compare.img!==v.img);
    const audit=C.audit(items);
    const ready=C.audit(items.filter(it=>status(it)==='通过')).valid;
    const report=v.review||{result:'待审',note:'',issue:'局部瑕疵'};
    const notPerson=r.type!=='人物';
    const issueKeys=Object.keys(reasons).filter(k=>!(notPerson&&['脸偏了','姿势错'].includes(k))&&!(r.type==='空景'&&k==='衣服错'));
    const visible=it=>filter==='全部'||(filter==='待处理'?status(it)!=='通过':status(it)===filter);
    const select=i=>{A.choose(i);A.persist();refresh();};
    split(root,`<h2>${batch.remaining?'试拍审片':'组图审片'}</h2><span class="dt-pill">${ready.length} / ${items.length} 通过</span>${batch.draft.wire?`<small class="sf-saved">${audit.valid.length} 已生成${audit.pending.length?' · '+audit.pending.length+' 待回传':''}</small>`:''}<span class="is-space"></span>${batch.draft.wire?btn('backWire','返回画布')+btn('saveWire','保存选片',false,!audit.valid.length)+btn('report','交付检查'):btn('backQuick','返回创作')+btn('report','交付检查')}${file('批量回传','ccReturn',true)}${batch.remaining?btn('continue','续拍 '+(batch.remaining.length-1)+' 镜',true,status(o)!=='通过'):btn('contact','联系表')}${btn('video','用作首帧',false,v.pending)}${btn('deliver','交付通过项',true,!ready.length)}`,
      segment('镜头清单',choices(['全部','待处理','通过','待回传','待审','局修','重做','待判'].map(v=>[v,v]),filter,'dtFilter')+items.map((item,i)=>visible(item)?side(A.frame(item).img,`${pad(recipe(item).order??i)}　${recipe(item).name||'镜头'}`,`v${item.version+1} · ${status(item)}`,item===o,`data-shot="${i}"`):'').join('')+
        (items.some(visible)?'':'<p>此筛选下没有镜头</p>'))+
      segment('系列基准',`<small>${batch.approval?'已确认':'参考样片'} · 第 ${pad(master.order)} 镜</small><img class="dt-master" src="${master.img}" alt="">`),
      `<div class="dt-stagebar">${CS.imageLab.tabs('proof',[['single','单张'],['pair','并排'],['all','全组'],...(items.every(it=>it.recipe.wireInputs)?[['matrix','矩阵']]:[])],mode)}
        <span class="is-space"></span>${batch.draft.wire?btn('runs','批次记录')+btn('openBoard','成品画板',false,v.pending):''}${btn('recipe','本镜配方')}${file('回传新图')}</div>
      ${mode==='matrix'?`<div class="lt-matrix-bar">${btn('swap',swap?'姿势 × 服装':'服装 × 姿势')}${btn('versions','版本 '+validCount(o))}${btn('reuseImage','用作参考',false,v.pending)}<span class="is-space"></span>${btn('window','独立窗口',false,v.pending)}</div><div class="lt-matrix-stage">${CS.light.matrix(items,o,visible,swap)}</div>`:v.pending&&mode!=='all'?`<div class="pending-proof"><h3>第 ${pad(r.order)} 镜 · 待回传</h3><div>${r.refs.map(x=>`<figure><img src="${esc(x.img)}" alt=""><figcaption>${D.kinds[x.key]}</figcaption></figure>`).join('')}</div><span>本镜参考 · ${esc(r.input.ratio)}</span>${btn('job','任务包',true)}</div>`:mode==='all'?`<div class="dt-wall">${items.map((it,i)=>!visible(it)?'':`<button data-shot="${i}" data-verdict="${status(it)}" aria-pressed="${it===o}"><img src="${esc(A.frame(it).img)}" alt=""><span>${pad(recipe(it).order)}　${esc(recipe(it).name)}</span><em>${status(it)}</em></button>`).join('')}</div>`:
      `<div class="dt-compare dt-view ${showPair?'':'solo'}">
       ${showPair?`<figure><img src="${compare.img}" alt=""><figcaption>${prior?'对照 · v'+(o.versions.indexOf(prior)+1):sibling?'同姿势 · '+esc(recipe(sibling).name):'系列基准 · '+pad(master.order)}</figcaption></figure>`:''}
       <figure><img src="${v.img}" alt=""><figcaption>当前 · ${pad(r.order)} ${esc(r.name)}　v${o.version+1}</figcaption></figure></div>`}
      <div class="dt-row dt-cameras">${o.versions.map((x,i)=>`<button class="dt-ver" data-rev="${i}" aria-pressed="${o.version===i}"><img src="${x.img}" alt="">v${i+1} · ${esc(x.review?.result||x.origin)}</button>`).join('')}</div>`,
      segment('本镜检查',`<div class="dt-title"><b>${esc(r.name)}</b><small>${esc(status(o))}</small></div><div id="dtMetrics">正在读取像素…</div>
        <div class="dt-diff">${r.refs.map(ref=>`<figure title="${esc(ref.name)}"><img src="${esc(ref.img)}" alt=""><figcaption>${D.kinds[ref.key]}</figcaption></figure>`).join('')}</div>`)+
      segment('审片结论',`<div class="dt-row">${['通过','局修','重做','待判'].map(key=>btn(key,key,status(o)===key)).join('')}</div>
        ${field('偏差原因',choices(issueKeys.map(k=>[k,k]),report.issue,'dtIssue'))}
        <textarea class="textarea" rows="3" placeholder="记录位置与修改要求" id="dtComment">${esc(report.note)}</textarea>
        <div class="dt-row">${btn('fix','画蒙版')}${btn('redo','单镜修订',true)}</div>
        <p id="dtTip"></p>`),'dt-posed');
    root.querySelectorAll('[data-shot]').forEach(el=>el.onclick=()=>{if(mode==='all'&&el.closest('.dt-wall'))mode='pair';select(+el.dataset.shot);});
    root.querySelectorAll('[data-rev]').forEach(el=>el.onclick=()=>{o.version=+el.dataset.rev;A.persist();refresh();});
    root.querySelectorAll('[data-proof]').forEach(el=>el.onclick=()=>{mode=el.dataset.proof;refresh();});
    const q=k=>root.querySelector('#'+k);
    q('dtFilter').onchange=e=>{filter=e.target.value;const idx=items.findIndex(visible);if(idx>=0)A.choose(idx);refresh();};
    const update=()=>{report.note=q('dtComment').value;report.issue=q('dtIssue').value;v.review=report;q('dtTip').textContent=reasons[report.issue];};
    q('dtTip').textContent=reasons[q('dtIssue').value];q('dtComment').oninput=update;q('dtComment').onchange=()=>A.persist();q('dtIssue').onchange=()=>{update();A.persist()};
    q('dsFile').onchange=async e=>{try{await CS.delivery.loadVersion(o,e.target.files[0]);e.target.value='';}catch{shell.toast('图片读取失败');}};
    q('ccReturn').onchange=async e=>{
      const files=Array.from(e.target.files);e.target.value='';
      try{if(files.length)await CS.delivery.importShots(files);}catch{shell.toast('回传文件读取失败，请检查图片');}
    };
    const handlers={swap:()=>{swap=!swap;refresh()},versions:()=>CS.light.versionDialog(o),window:CS.light.openViewer,openBoard:()=>CS.light.openBoard(),job:()=>A.jobPack([r]),runs:()=>CS.shelf.history(),reuseImage:()=>CS.shelf.asRef(v.img,r.name),
      async continue(el){el.disabled=true;try{mode='matrix';await CS.wirePlan.finishTrial(batch)}finally{el.disabled=false}},
      backQuick:()=>nav('generate'),backWire:()=>nav('wire'),saveWire:A.save,report:CS.delivery.sheet,contact:A.actions.board,video:()=>A.toVideo(A.archive(batch.draft.title,[o],'草稿','图像创作',[]),0),
      deliver(){A.downloadOptions(ready.map(it=>({src:A.frame(it).img,title:`${pad(recipe(it).order)}-${recipe(it).name}-v${it.version+1}`})));},
      recipe:()=>A.inspect([r]),fix(){update();A.repair();const el=document.querySelector('#plIssue');el.value=report.issue;el.onchange();if(report.note)document.querySelector('#plInstruction').value=report.note;},
      redo(){update();revision(o,report.issue,report.note);}
    };
    for(const value of ['通过','局修','重做','待判'])handlers[value]=()=>{update();report.result=value;A.persist();refresh();};
    if(v.pending){
      root.querySelectorAll('aside:last-child button,aside:last-child textarea,aside:last-child select').forEach(el=>el.disabled=true);
      q('dtTip').textContent='仅展示参考素材，请回传本镜成片。';
    }
    events(root,handlers);
    if(v.pending){q('dtMetrics').textContent='当前组合没有本地样片 · 待回传';return;}
    Promise.all([optics.metrics(v.img),optics.metrics(compare.img)]).then(([m,base])=>{
      if(!root.isConnected)return;
      const reasons=[];
      if(r.type==='单品'&&r.refs.some(ref=>ref.key==='char'))reasons.push('商品镜头混入人像');
      if(m.size.split(' × ').map(Number).some(v=>v<400))reasons.push('短边不足 400 px，放大复核');
      if(audit.duplicates.has(o))reasons.push('与第 '+pad(recipe(audit.duplicates.get(o)).order)+' 镜相同，交付时去重');
      if(v.img===master.img&&r.order!==master.order)reasons.push('与基准文件相同，核对重复镜头');
      if(!notPerson&&!r.refs.some(x=>x.key==='char'))reasons.push('缺少身份参考');
      if(Math.abs(m.mean-base.mean)>32)reasons.push('明暗变化较大，先核对光向');
      if(Math.abs(m.balance-base.balance)>18)reasons.push('红蓝通道偏移，建议同图试色');
      if(m.high>12)reasons.push('亮部集中，核对纱质高光');
      if(m.dark>18)reasons.push('暗部集中，检查发丝和窗框');
      if(m.texture<2)reasons.push('纹理较少，核对清晰度');
      q('dtMetrics').innerHTML=line('实际像素',m.size)+line('亮度差',m.mean-base.mean)+line('亮 / 暗像素',`${m.high}% / ${m.dark}%`)+`<p>${esc(reasons.join('。')|| (notPerson?'核对材质和影调':'人工核对身份、衣领和动作'))}</p>`;
    }).catch(()=>{if(root.isConnected)q('dtMetrics').textContent='无法取样，请人工核对';});
  };
  CS.imageReady=CS.restoreImage();

})();
