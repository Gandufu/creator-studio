(function () {

  'use strict';
  const {esc,shell,state,imageEngine:E,imageSession:A,imageTools:T,imageLab:lab}=CS,im=state.image,s=im.studio;
  const names={wire:'连线画布',board:'成品画板',generate:'快捷创作',character:'角色制作',pose:'白模制作',wardrobe:'服装制作',style:'风格实验',review:'组图审片'};
  const renderers={},pad=n=>String(n+1).padStart(2,'0');
  const nav=(key)=>{if(CS.series?.route(key))return;if(key==='board'&&CS.boardFromWire)return CS.boardFromWire();state.desk=key;CS.render();};
  const btn=(key,title,primary=false,disabled=false)=>`<button data-do="${key}" class="btn btn-${primary?'primary':'secondary'}" ${disabled?'disabled':''}>${esc(title)}</button>`;
  const choices=(arr,v,id)=>`<select class="select" aria-label="${id}" id="${id}">${arr.map(([k,label])=>`<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(label)}</option>`).join('')}</select>`;
  const input=(name,title,v,min,max,unit='')=>`<label class="dt-range"><span>${title}<output>${v}${unit}</output></span><input type="range" data-unit="${unit}" id="${name}" min="${min}" max="${max}" value="${v}"></label>`;
  const file=(title,id='dsFile',multi=false)=>`<label class="btn btn-secondary dt-file">${title}<input hidden type="file" accept="image/png,image/jpeg,image/webp" id="${id}" ${multi?'multiple':''}></label>`;
  const split=(root,head,left,body,right,extra='')=>{
    root.innerHTML=`<header class="dt-head">${head}</header><div class="dt-body ${extra}"><aside>${left}</aside><section>${body}</section><aside>${right}</aside></div>`;
  };
  const src=n=>E.path('snow-'+n);
  const sources=()=>[...new Map([...[1,2].map(n=>({img:src('source'+n),name:`原片 ${pad(n-1)} · ${n===1?'捧雪':'望雪'}`})),...im.works.flatMap(w=>w.images.map((img,i)=>({img,name:w.title+' · '+pad(i)})))].reverse().map(x=>[x.img,x])).values()].reverse();
  function events(root,handlers){
    root.querySelectorAll('[data-do]').forEach(el=>el.onclick=async()=>{
      const handler=handlers[el.dataset.do];
      if(!handler)return;
      try{await handler(el);}catch(e){shell.toast(e.message||'操作失败，请重试');}
    });
    root.querySelectorAll('input[type=range][data-unit]').forEach(el=>el.addEventListener('input',()=>el.parentElement.querySelector('output').textContent=el.value+el.dataset.unit));
  }
  const side=(img,title,caption,selected,attr)=>`<button class="dt-side" ${attr} aria-pressed="${selected}"><img src="${esc(img)}" alt=""><span>${esc(title)}<small>${esc(caption)}</small></span></button>`;
  const segment=(title,html)=>`<div class="dt-block"><h4>${title}</h4>${html}</div>`;
  const field=(title,html)=>`<label class="dt-field"><span>${title}</span>${html}</label>`;
  const line=(title,value)=>`<div class="dt-line"><span>${esc(title)}</span><strong>${esc(value)}</strong></div>`;
  const scenes='每镜独立';
  const kinds={char:'身份',main:'场景',style:'风格',pose:'姿势',costume:'服装',baseline:'试拍'};
  function compile(r){
    const prefix=r.refs.map((v,i)=>`图 ${i+1} · ${v.name}　${v.rule}`);
    r.text=[...prefix,r.directive||r.input.prompt].join('\n');
    return r;
  }
  function withBaseline(plans,frozen){
    return plans.map(r=>{
      if(r.order===frozen.order||r.type!=='人物'||plans[frozen.order]?.type!=='人物'||r.input.task==='candidates')return r;
      const next=structuredClone(r);
      const match=next.refs.find(ref=>ref.img===frozen.img);
      const rule='延续获选母片的影调和环境光。姿态、服装和构图以本镜要求为准。';
      if(match) match.rule+=' '+rule;
      else next.refs.push({key:'baseline',name:`试拍 ${pad(frozen.order)} v${frozen.version+1}`,img:frozen.img,id:frozen.id,rule});
      return compile(next);
    });
  }
  function check(plans){
    const out=[];
    function add(message,stop=false,n=-1){out.push({message,stop,n});}
    const error=A.validate(plans);if(error)add(error,true);
    for(const r of plans){
      const n=r.order;
      const has=k=>r.refs.some(x=>x.key===k||x.roles?.includes(k));
      if(r.type==='人物'&&r.input.charId&&!has('char'))add('身份图已失效，请重新选定',true,n);
      if(r.input.poseIds.length&&!has('pose')&&!r.refs.some(v=>v.rule.includes('姿势参考')))add('姿势素材已缺失',true,n);
      if(r.input.costumeIds.length&&!has('costume'))add('服装参考已缺失',true,n);
      if(r.type==='空景'&&has('char'))add('空景含人像参考',true,n);
      if(r.input.styleId&&!r.style)add('风格版本不可用',true,n);
      if(has('char')&&/不要人物|无人空景|清除人物/.test(r.input.prompt))add('人物参考与无人要求冲突，请改为“空景”',true,n);
      if(r.refs.length>8)add('参考超过 8 张，建议精简与本镜无关的图',false,n);
      if(r.input.mainRole==='构图'&&has('main')&&has('pose'))add('主图与姿势均指定构图，请明确主次',false,n);
      if(r.input.shotType==='单品'&&has('pose'))add('单品镜头仍带有姿势图',true,n);
      if(r.refs.some(x=>x.key==='pose'&&x.rule.includes('深度'))&&s.model!=='ComfyUI')add('深度图按普通参考导出，需核对执行端能力',false,n);
    }
    if(plans.some(r=>r.refs.some(v=>v.key==='char'&&v.name.includes('推演'))))add('已选推演切片，核对是否替代原始身份参考');
    if(s.task==='matrix'&&s.charId==='snow'&&plans.some(r=>!CS.continuity.canTry(r.input)))add('部分组合没有本地样片。导出任务包后按镜号回传，重复画面只计一次。');
    if(s.task==='one'&&(s.poseIds.length>1||s.costumeIds.length>1))add('单图只取首款服装和首个姿势');
    if(s.task==='series'&&s.costumeIds.length>1)add('多款服装已选，未单独指定的镜头沿用首款');
    return out;
  }
  function checkDialog(){
    let i=A.reviewIndex();
    const draft=structuredClone(s),plans=T.plan(draft);
    shell.openDialog({title:'试拍前检查',wide:true,body:'',foot:`<button class="btn btn-secondary" data-close-dialog>取消</button>${btn('apply','保存图序')}${btn('go','按此试拍',true)}`,
      onMount(b,f){
        function draw(){
          const r=plans[i],issues=check(plans);
          const stops=issues.filter(v=>v.stop);
          b.innerHTML=`<div class="ds-pre">
            <aside><h4>镜头 · ${plans.length}</h4>${plans.map((x,n)=>`<button data-at="${n}" aria-pressed="${i===n}">${pad(n)}　${esc(x.name)}<small>${issues.some(v=>v.n===n)?'需核对':x.refs.length+' 图'}</small></button>`).join('')}</aside>
            <div><div class="dt-title"><b>附图顺序</b><small>第 ${pad(i)} 镜 · ${esc(r.type)}</small></div>
            <div class="dt-order">${r.refs.map((v,n)=>`<div><img src="${esc(v.img)}" alt=""><span>图 ${n+1} · ${kinds[v.key]}<small>${esc(v.name)}</small></span><button aria-label="前移" data-shift="${n}" ${n?'':'disabled'}>←</button><button aria-label="后移" data-next="${n}" ${n===r.refs.length-1?'disabled':''}>→</button></div>`).join('')||'纯文字任务'}</div>
            <div class="dt-issues">${issues.length?issues.map(q=>`<p class="${q.stop?'bad':''}">${q.n>=0?'第 '+pad(q.n)+' 镜 · ':''}${esc(q.message)}</p>`).join(''):'输入完整 · 未发现配方冲突'}</div>
            <div class="is-quote">${esc(r.text)}</div>
            <div class="dt-line">本地演示 · ¥0　/　试拍 1 张 · 后续 ${plans.length-1} 张<span>${scenes} · 目标 ${esc(s.model)}</span></div></div></div>`;
          b.querySelectorAll('[data-at]').forEach(el=>el.onclick=()=>{i=+el.dataset.at;draw();});
          b.querySelectorAll('[data-shift],[data-next]').forEach(el=>el.onclick=()=>{
            const v=+(el.dataset.shift??el.dataset.next);
            r.refs.splice(v+(el.dataset.next?1:-1),0,r.refs.splice(v,1)[0]);
            draft.refOrder||={};draft.refOrder[i]=r.refs.map(t=>t.key+'|'+t.name);
            compile(r);draw();
          });
          f.querySelector('[data-do=go]').disabled=!!stops.length;
        }
        draw();
        events(f,{apply:()=>apply(false),go:()=>apply(true)});
        function apply(run){
          shell.closeDialog();T.change({trialIndex:i,refOrder:draft.refOrder||{}});
          if(run)A.shoot();
        }
      }});
  }
  const old=CS.views['img-studio'];
  CS.views['img-studio']=stage=>{
    const key=Object.hasOwn(renderers,state.desk)?state.desk:'generate';
    state.desk=key;
    if(key==='generate')old(stage);
    else{
      state.selection=null;
      stage.className='stage no-scroll';
      stage.innerHTML='<div class="dt-work" data-view="'+key+'"></div>';
    }
    const bar=document.createElement('div');
    bar.className='dt-bar';
    const shown=key==='wire'?CS.wirePlan.lastRun()||A.batch:A.batch;
    const counts=CS.continuity.audit(shown.items.filter(o=>A.frame(o).review?.result==='通过')).valid.length;
    bar.innerHTML=`<nav>${Object.entries(names).map(([k,title])=>`<button data-desk="${k}" aria-current="${key===k?'page':'false'}">${title}${k==='review'?`<em>${counts}/${shown.items.length}</em>`:''}</button>`).join('')}</nav>
    <div class="dt-project"><span>${esc(key==='wire'?'图像生成':shown.draft.wire||shown.draft.series?shown.draft.title:s.title)}</span><i></i>${key==='wire'?'本地画布':shown.draft.series?'组图样片':shown.draft.wire?'画布选片':A.busy?'制作中':A.trial?.failed?'部分失败':A.trial?'待确认':A.batch.approval?'已续拍':'本地演示'}</div>`;
    stage.prepend(bar);
    bar.querySelectorAll('button').forEach(el=>el.onclick=()=>{if(!A.busy)nav(el.dataset.desk);});
    if(key!=='generate'){
      const root=stage.querySelector('.dt-work');
      renderers[key](root);
    }
  };
  CS.desks={renderers,nav,btn,choices,input,file,split,src,sources,events,side,segment,field,line,check,checkDialog,withBaseline,compile,pad,kinds};

})();
