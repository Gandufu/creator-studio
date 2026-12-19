(function () {

  'use strict';
  const CS = window.CS, state = CS.state, im = state.image, s = im.studio;
  const { esc, shell } = CS;
  const { toast, openDialog, closeDialog } = shell;
  const id = () => {
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  };
  const copy = structuredClone;
  const continuity=CS.continuity;
  const path = name => `assets/atelier/${name}.jpg`;
  const space = () => 'local';
  const labels = {baseline:'定稿基准',style:'风格',main:'场景',char:'角色',costume:'服装',pose:'姿势'};
  const keys = {main:'mainId',char:'charId',costume:'costumeIds',pose:'poseIds'};
  const catalog = key => key === 'char' ? im.characters : im.refs[key === 'main' ? 'portrait' : key];
  const list = (key, draft=s) => [draft[keys[key]]].flat().filter(Boolean);
  const find = (key, value) => catalog(key).find(item => item.id === value);
  const selected = (key, draft=s) => list(key,draft).map(value => find(key,value)).filter(Boolean);
  const photo = item => item.avatar ? continuity.identityRefs(item)[0].img : item.thumb;
  function identity(item,input) {
    return input.identity?.id===item.id ? input.identity : item;
  }
  const pad = i => String(i+1).padStart(2,'0');
  const short = text => text.split(' · ')[0];
  const field = (name, title, options, value) => `<label class="is-field">${title}<select class="select" id="${name}">${options.map(v=>`<option ${v===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
  const buttons = (type,items,current) => items.map(([v,text])=>`<button data-${type}="${v}" aria-pressed="${v===current}">${text}</button>`).join('');
  const cancel = '<button class="btn btn-secondary" data-close-dialog>取消</button>';
  const before = [], after = [];
  function remember() {
    before.push(copy(s));
    if (before.length>40) before.shift();
    after.length=0;
  }
  let previewIndex=null;
  const emptyDraft=()=>!!s.draftId && s.draftId!==batch.draft.draftId;
  function restoreSettings(draft){
    const next=copy(draft);
    for(const k of Object.keys(s))delete s[k];
    Object.assign(s,next);
    continuity.setup(s);
    before.length=after.length=0;
    previewIndex=null;focus=false;CS.quickDesk?.reset();resetView();
  }
  function openDraft(draft){
    persist();
    restoreSettings(draft);
    trial=null;
    CS.navigate('img-studio','generate');
  }
  function change(patch) {
    if(Object.hasOwn(patch,'trialIndex'))previewIndex=patch.trialIndex;
    else if(patch.task)previewIndex=null;
    if(Object.hasOwn(patch,'costumeIds')&&!patch.refViews)patch.refViews={...s.refViews,costume:{}};
    if(Object.hasOwn(patch,'poseIds')&&!patch.refViews)patch.refViews={...(patch.refViews||s.refViews),pose:{}};
    if(patch.costumeIds && !patch.costumeView)patch.costumeView=null;
    if(s.task==='series'&&patch.costumeIds&&!patch.scenes)patch.scenes=s.scenes.map(r=>({...r,look:''}));
    remember();
    if(s.task==='series'&&patch.poseIds)patch.scenes=(patch.scenes||s.scenes).map((r,i)=>r.type==='人物'?{...r,pose:patch.poseIds[i%patch.poseIds.length]||''}:r);
    Object.assign(s,patch);continuity.setup(s);
    CS.render();persist();
  }
  function rewind(from,to) {
    if (!from.length) return;
    previewIndex=null;
    to.push(copy(s));
    const snapshot=from.pop();
    for(const key of Object.keys(s))if(!Object.hasOwn(snapshot,key))delete s[key];
    Object.assign(s,snapshot);continuity.setup(s);
    CS.render();persist();
  }
  function unlocked(key) {
    if (!s.locks[key]) return true;
    toast(`${labels[key]}已锁定`);
    return false;
  }
  function setSlot(key, value, append=false, extra={}) {
    if (!unlocked(key)) return false;
    const multi = Array.isArray(s[keys[key]]);
    remember();
    s[keys[key]] = multi ? [...new Set([...(append ? list(key) : []),value])] : value;
    if(key==='pose'||key==='costume')s.refViews={...s.refViews,[key]:{}};
    if(key==='main') s.mainRole='场景';
    if(key==='costume'){s.costumeView=null;if(s.task==='series')s.scenes=s.scenes.map(r=>({...r,look:''}));}
    if(key==='pose'&&s.task==='series')s.scenes=s.scenes.map(r=>r.type==='人物'?{...r,pose:value}:r);
    if(key==='char'){s.identity=null;s.lockedPerson=null;s.locks={...s.locks,char:true};}
    Object.assign(s,extra);continuity.setup(s);
    return true;
  }
  function useCase(c,index,mode) {
    const media=c.media[index], prompt=media.custom||media.promptZh||media.promptOverride||(media.inherit===false?'':c.promptZh||c.promptOriginal);
    if(mode==='text') {
      remember();
      s.prompt=prompt;
    } else {
      if (!unlocked('main')) return;
      const key=`${c.id}-${index}`;
      if (!find('main',key)) im.refs.portrait.unshift({transient:true,id:key,sourceUrl:c.sourceUrl,name:`${c.title} · ${index+1}`,thumb:media.img,type:'案例',mood:c.category,prompt});
      setSlot('main',key,false,{mainRole:mode==='composition'?'构图':'场景'});
      if (mode==='both') s.prompt=prompt;
    }
    closeDialog();
    CS.navigate('img-studio');
  }

  // Freeze each combination separately. The editable description never contains generated instructions.
  function recipe(draft,costume,pose) {
    const input={...copy(draft), costumeIds:costume?[costume]:[], poseIds:pose?[pose]:[]};
    const person=input.charId?continuity.person(input):null;
    input.identity=person;
    if(!person)input.lockedPerson=null;
    const order=['char','costume','pose','main'];
    const views=(key,id)=>input.refViews?.[key]?.[id]||[];
    const hasViews=views('costume',costume).length||views('pose',pose).length;
    const bank=hasViews?CS.wirePlan.catalog(CS.wirePlan.create()):{};
    const wearRule='按图中整套穿搭还原领口、袖型、衣长、叠穿关系、面料、配色、鞋履及配饰。名称仅辅助识别，忽略图中的人脸与姿势。';
    const poseRule='仅取动作、重心、关节朝向、肢体遮挡及镜头透视。忽略白模外形与材质。';
    const refs=order.flatMap(key=>key==='char'?continuity.refs(person,pose,costume):selected(key,input).flatMap(item=>{
      const chosen=views(key,item.id).map(v=>bank[v]).filter(v=>v?.asset===item.id);
      if(chosen.length){
        if(key==='pose'){input.poseVariant=chosen[0].variant;input.poseView=chosen[0].view;}
        if(key==='costume')input.costumeView={id:item.id,index:Math.max(0,item.files?.findIndex(f=>f.img===chosen[0].img)??0)};
        return chosen.map(v=>({key,id:item.id,referenceId:v.id,img:v.img,name:key==='costume'?[item.name,v.variant].filter(Boolean).join(' · '):v.name,rule:key==='pose'?poseRule:wearRule,source:item.sourceUrl}));
      }
      let rule;
      if(key==='main') rule=input.mainRole==='构图'?'只取构图和景别，忽略原有人物与服饰。':'只取环境、光向和色调，保留空间纵深，忽略原有人物。';
      if(key==='costume'&&item.files?.length){
        const detail=item.files.find(f=>/^细节/.test(f.role));
        const back=item.files.find(f=>f.role.startsWith('背面'));
        const ref=(input.costumeView?.id===item.id&&item.files[input.costumeView.index])||(input.shotType==='单品'?detail:/背向|背部|背面/.test(input.prompt)?back:null);
        if(ref)item={...item,thumb:ref.img,name:item.name+' · '+ref.role};
      }
      if(key==='costume') rule=wearRule+(item.prompt||'');
      if(key==='pose' && !item.files){
        const n=['snow-side','snow-down','snow-stand'].indexOf(item.id);
        if(n>=0)item={...item,thumb:'assets/atelier/wire-p'+n+'.png',variants:['白模']};
      }
      if(key==='pose'&&item.files){
        const file=item.files.find(f=>f.role===input.poseVariant&&f.view===input.poseView)||item.files.find(f=>f.role===input.poseVariant)||item.files[0];
        item={...item,thumb:file.img};input.poseVariant=file.role;input.poseView=file.view||item.views[0];
      }
      if(key==='pose'&&!item.files){input.poseVariant=item.variants[0];input.poseView=item.views[0];}
      if(key==='pose') rule=`${input.poseVariant}，${input.poseView}。${poseRule}`;
      return {key,id:item.id,name:item.name,img:photo(item),rule,source:item.sourceUrl||null};
    }));
    const bindings=CS.imageLinks.read({input});
    if(bindings.length){
      for(const [key,field] of [['pose','pose'],['costume','costume']]){
        const keys=refs.filter(v=>v.key===key).map(v=>v.referenceId||v.id);
        if(keys.length){bindings[0][field+'Refs']=keys;bindings[0][field+'Ref']=keys[0];}
      }
    }
    return {input,refs,bindings};
  }
  function combinations(draft=s) {
    return plan.build(draft,recipe);
  }
  CS.composeImagePrompt=()=>({text:combinations().map(r=>r.text).join('\n\n'),order:combinations()[0].refs});

  // A trial freezes its input. Only empty or failed slots are dispatched on continuation.
  let running=false,trial=null;
  const E=CS.imageEngine,lab=CS.imageLab,plan=CS.imagePlan;
  const faceBox=(r)=>r.input.snow&&r.input.charId==='snow'&&r.input.ratio==='2:3'?
    [[.37,.405,.18,.15],[.54,.24,.26,.17],[.25,.11,.58,.36]][r.input.sample]:null;
  const reviewIndex=()=>Math.min(previewIndex??s.trialIndex??0,combinations().length-1);
  const readyTrial=()=>trial&&trial.batch===batch.id&&trial.signature===signature();
  function signature(){
    return JSON.stringify([s.task,s.trialIndex,space(),s.locks,combinations().map(r=>[r.style?.grade,r.style?.swatches,r.text,r.refs.map(t=>[t.id,t.img,t.crop]),r.input.model,r.input.styleMix,r.name])]);
  }
  function validate(plans){
    if(plans.length>48)return '本次最多 48 张，请减少组合';
    if(plans.some(r=>r.input.task==='series'&&r.type==='人物'&&!r.input.charId))return '系列人物镜头缺少角色，请选角色或改用单图';

    if(plans.some(r=>!r.refs.length&&!r.input.prompt.trim()))return '请输入描述或选择参考图';
    return '';
  }
  async function produce(r){
    if(r.input.wire || (r.input.task==='matrix'&&r.input.charId==='snow'&&!continuity.canTry(r.input))){
      const placeholder=r.refs.find(ref=>ref.key==='pose')||r.refs.find(ref=>ref.key==='costume')||r.refs[0];
      return {id:id(),recipe:r,picked:false,version:0,versions:[{img:placeholder.img,origin:'待回传 · 参考预览',pending:true}]};
    }
    const img=await plan.render(r,preview(r.input));
    const result=await E.load(img);
    return {id:id(),recipe:r,picked:true,version:0,versions:[{img,origin:'样片预览',size:`${result.width}×${result.height}`}]};
  }
  async function shoot(){
    if(running)return;
    const plans=combinations(),error=validate(plans);
    if(error||CS.desks.check(plans).some(v=>v.stop))return CS.desks.checkDialog();
    const anchor=reviewIndex();
    const previous=emptyDraft()?null:batch;
    s.trialIndex=anchor;
    const draft=copy(s),key=signature();
    running=true;CS.render();
    try{
      const item=await produce(plans[anchor]);
      if(plans[anchor].input.charId==='snow'&&plans[anchor].input.sample===1&&plans[anchor].input.ratio==='2:3')item.versions.push({img:path('snow-red'),origin:'换色推演',parent:0,recipe:redRecipe(plans[anchor])});
      if(key!==signature())return toast('配方已有变化，请重新试拍');
      if(draft.draftId && im.quickDrafts)delete im.quickDrafts[draft.draftId];
      previewIndex=anchor;
      newBatch(draft,[item]);batch.created=Date.now();
      batch.workId=previous?.workId;
      batch.workspaceId=previous?.workspaceId||previous?.id||draft.draftId||batch.id;
      trial=plans.length>1?{batch:batch.id,signature:key,plans,anchor,items:[]}:null;
      if(trial)trial.items[anchor]=item;
      persist();
    } catch{toast('试拍失败，请检查参考图后重试');}
    finally{running=false;CS.render();}
  }
  async function finish(){
    if(!readyTrial()||running)return;
    const run=trial,base=batch;
    if(!run.frozen){
      const approved=run.items[run.anchor];
      run.frozen={order:run.anchor,version:approved.version,img:frame(approved).img,id:approved.id};
      base.approval=copy(run.frozen);
      run.plans=CS.desks.withBaseline(run.plans,run.frozen);
    }
    running=true;CS.render();
    try{
      const failed=[];
      for(const [n,r] of run.plans.entries()){
        if(!readyTrial())break;
        if(run.items[n])continue;
        try{run.items[n]=await produce(r);}
        catch{failed.push(n+1);}
      }
      base.items=run.items.filter(Boolean);
      if(!readyTrial())return;
      active=base.items.findIndex(o=>o.recipe.order===run.anchor);
      if(failed.length){run.failed=failed;toast(`第 ${failed.join('、')} 镜失败`);}
      else{trial=null;base.approved=run.anchor;}
      resetView();previewIndex=run.anchor;persist();
    }finally{running=false;CS.render();}
  }
  function instructions(plans){
    const anchor=reviewIndex(), waiting=readyTrial(),count=plans.length;
    const pristine=emptyDraft()&&!plans.some(r=>r.refs.length||r.input.prompt.trim());
    const rest=waiting?trial.plans.length-trial.items.filter(Boolean).length:0;
    const delta=waiting||emptyDraft()?null:CS.delivery.delta(batch,plans);
    const trialLabel=delta?(delta.updated.length?'核对改动 '+delta.updated.length+' 镜':'沿用本组'):waiting?(trial.failed?'重试 '+rest+' 张':'确认并续拍'):(count===1?'生成单图':'试拍一张');
    return `<div class="is-create">
      <div class="is-row"><small>${delta?'已确认 '+pad(delta.baseline.order)+' · '+(count-delta.updated.length)+' 镜可用':waiting?trial.failed?'待重试 · '+trial.failed.join('、'):'第 '+pad(anchor)+' 张已试拍 · 剩余 '+rest+' 张':count===1?'单张出图':`先拍 ${pad(anchor)} · 共 ${count} 张`}</small><span class="is-space"></span>${button('inspect','预览实际图序和提示词','','看配方')}${button('package','导出参考与提示词','download','任务包')}</div>
      <div class="pl-run"><button id="checkInputs" class="btn btn-secondary" data-act="preflight">${!pristine&&CS.desks.check(plans).some(v=>v.stop)?'处理冲突':'检查输入'}</button>${waiting?button('generate','重新试拍','refresh','再试一张'):''}<button class="btn btn-primary" id="stGenerate" data-act="${delta?'delta':waiting?'finish':'generate'}" ${running||pristine?'disabled':''}>${icon('spark')}${running?'制作中…':trialLabel}</button></div></div>`;
  }
  function styleDialog(){
    let k=Math.max(0,im.styles.findIndex(t=>t.id===s.styleId)),mix=s.styleMix??45;
    openDialog({title:'风格参考',wide:true,body:'',foot:`${cancel}<button class="btn btn-secondary" id="plNone">移除风格</button><button class="btn btn-primary" id="plUse">应用风格</button>`,onMount(b,f){
      let request=0;
      const original=emptyDraft()?(combinations()[0]?.refs[0]?.img||im.styles[k].files[0]?.img):frame(current()).base||frame(current()).img;
      function draw(){
        const t=im.styles[k];
        b.innerHTML=`<div class="pl-style"><div><div class="pl-before"><figure><img src="${original}" alt=""><figcaption>原片</figcaption></figure><figure><img src="${original}" id="plAfter" alt=""><figcaption>调色预览</figcaption></figure></div>
          <div class="pl-range"><span>调色强度</span><input id="plRange" type="range" value="${mix}" min="0" max="100"><output>${mix}%</output></div></div>
          <aside><div class="is-row"><h3>我的风格</h3><span class="is-space"></span><button class="btn btn-secondary btn-sm" id="plNewStyle">＋ 新建</button></div>
          <div class="pl-styles">${im.styles.map((st,i)=>`<button data-look="${i}" aria-pressed="${i===k}"><img src="${st.files[0].img}" alt=""><span>${esc(st.name)}${lab.paletteHTML(st.swatches)}</span></button>`).join('')}</div>
          <p>${esc(t.prompt)}</p><div class="pl-uses">${t.files.map(file=>`<span><img src="${file.img}" alt="">${esc(file.role)}</span>`).join('')}</div></aside></div>`;
        const after=b.querySelector('#plAfter'),slider=b.querySelector('#plRange');
        async function tint(){
          const n=++request;mix=+slider.value;
          b.querySelector('output').textContent=mix+'%';
          const roles=t.files.map(v=>v.role);
          try{
            const src=await E.process(original,continuity.settings(t,continuity.gradeOf(t,mix)));
            if(n===request)after.src=src;
          }catch{toast('请通过本地预览打开调色');}
        }
        slider.oninput=tint;tint();
        b.querySelector('#plNewStyle').onclick=()=>lab.open('style','upload');
        b.querySelectorAll('[data-look]').forEach(el=>el.onclick=()=>{k=+el.dataset.look;mix=im.styles[k].grade?.mix??45;draw();});
      }
      draw();
      f.querySelector('#plUse').onclick=()=>{closeDialog();change({styleId:im.styles[k].id,styleMix:mix});};
      f.querySelector('#plNone').onclick=()=>{closeDialog();change({styleId:null});};
    }});
  }
  function jobPack(plans,extras=[],title=batch.draft.wire?batch.draft.title:s.title,onExport){
    const rows=[],manifest=[];
    for(const r of plans){
      const prefix=pad(r.order);
      const refs=r.refs.map((ref,i)=>{
        const name=`${prefix}/ref-${pad(i)}.${ref.crop?'png':extension(ref.img)}`;
        rows.push({src:ref.img,file:name,crop:ref.crop});
        return {name:ref.name,role:ref.key,portraitCrop:ref.crop||undefined,portraitRole:ref.portraitRole,roles:ref.roles||[ref.key],id:ref.id,referenceIds:(ref.parts||[ref]).map(v=>v.referenceId||v.id),rule:ref.rule,file:name,source:ref.source||null};
      });
      const input=r.input;
      manifest.push({shot:prefix,seriesRow:r.seriesRow,revision:r.revision,actors:input.actors,bindings:CS.imageLinks.read(r),medium:r.seriesRow?input.stylePreset:undefined,returnName:r.ticket?prefix+'-'+r.ticket+'.png':null,name:r.name,caseSource:r.caseSource||null,source:find('char',input.charId)?.sourceUrl||null,rights:'待核对',model:input.model,ratio:input.ratio,resolution:input.resolution,style:input.styleId,styleVersion:r.style?.edition,styleMix:input.styleMix,grade:r.style?continuity.gradeOf(r.style,input.styleMix):null,styleName:r.style?.name||null,swatches:r.style?.swatches||null,styleSources:r.style?.files.map(v=>({role:v.role,source:v.sourceUrl||r.style.sourceUrl||null})),prompt:r.text,refs});
      rows.push({file:`${prefix}/prompt.txt`,text:r.text});
    }
    rows.push(...extras,{file:'manifest.json',text:JSON.stringify({title,version:1,shots:manifest},null,2)});
    openDialog({title:'导出任务包',body:`<div class="is-form"><b>${esc(title)} · ${plans.length} 张</b><span>包含每张图的提示词、参考图和任务清单。</span>${plans.map(r=>`<div class="is-row"><small>${pad(r.order)}</small>${esc(r.name)} <span class="is-space"></span>${r.refs.length} 张参考</div>`).join('')}</div>`,foot:cancel+'<button class="btn btn-primary" id="plExport">导出 ZIP</button>',onMount(b,f){
      f.querySelector('#plExport').onclick=async e=>{if(await bundle(rows,e.target))onExport?.();};
    }});
  }
  function addVersion(o,img,origin,details={}){
    o.versions.push({img,origin,parent:o.version,recipe:frame(o).recipe||o.recipe,...details});
    if(frame(o).pending)o.picked=true;
    o.version=o.versions.length-1;
    resetView('compare');persist();CS.light?.publish(o,true);CS.render();
  }
  function repair(){
    const o=current(),v=frame(o),r=v.recipe||o.recipe;
    const protect=faceBox(r);
    const problems={
      '局部瑕疵':'仅修正选区内的纹理与明暗，其他像素保持不变。',
      '衣服错':'沿用原姿势和面部，只修正服装面料颜色，保留缝线与拉链。',
      '脸偏了':'根据身份图校正五官与脸型，不改变机位、动作或服装。',
      '姿势错':'仅依据姿势参考校正重心、肩线与遮挡关系，锁定人物与服装。',
      '风格漂移':'恢复基准色调，保留人物、产品和画面结构。'
    };
    openDialog({title:`定向修订 · ${pad(r.order??active)} ${r.name||''} · v${o.version+1}`,wide:true,body:`<div class="pl-fix">
      <div class="pl-crop"><div><img id="plFixImg" src="${v.img}" alt=""><canvas id="plMask"></canvas></div></div>
      <aside class="is-form"><label class="is-field">偏差类型<select class="select" id="plIssue">${Object.keys(problems).map(p=>`<option>${p}</option>`).join('')}</select></label>
      <label class="is-field">修订要求<textarea class="textarea" id="plInstruction" rows="3">${problems['局部瑕疵']}</textarea></label>
      <div class="is-row"><b>修补蒙版</b><span class="is-space"></span><button class="btn btn-secondary btn-xs" id="plErase">清空</button></div>
      <label class="is-field">笔刷大小<input type="range" min="1" max="24" value="7" id="plBrush"></label>
      ${protect?`<label><input type="checkbox" checked id="plProtect"> 保留原脸</label>`:''}
      <div id="plLocal"><label class="is-field">局部曝光<input type="range" min="-70" max="70" value="22" id="plLight"></label>
      <label class="is-row">面料改色<input type="checkbox" id="plDye"><input type="color" id="plColor" value="#456292"></label></div>
      <div class="pl-caption" id="plHint">涂抹后只调整选区，原片保留。</div>
      <label class="btn btn-secondary btn-sm">回传本镜<input type="file" hidden id="plResult" accept="image/png,image/jpeg,image/webp"></label></aside></div>`,
      foot:cancel+'<button class="btn btn-secondary" id="plDeliver">导出修订包</button><button class="btn btn-primary" id="plCommit">应用局修</button>',onMount(b,f){
        const $=q=>b.querySelector(q)||f.querySelector(q);
        const mask=$('#plMask'),g=mask.getContext('2d'),img=$('#plFixImg'),issue=$('#plIssue');
        let painted=false;
        img.decode().then(()=>{mask.width=img.naturalWidth;mask.height=img.naturalHeight;}).catch(()=>toast('原图加载失败'));
        function at(e){const box=mask.getBoundingClientRect();return [(e.clientX-box.left)*mask.width/box.width,(e.clientY-box.top)*mask.height/box.height];}
        mask.onpointerdown=e=>{
          mask.setPointerCapture(e.pointerId);
          g.strokeStyle='#498eff';g.lineWidth=mask.width*$('#plBrush').value/100;g.lineCap='round';
          g.beginPath();g.moveTo(...at(e));
          mask.onpointermove=v=>{g.lineTo(...at(v));g.stroke();guard();painted=true;};
          mask.onpointermove(e);
          mask.onlostpointercapture=()=>mask.onpointermove=null;
        };
        $('#plErase').onclick=()=>{g.clearRect(0,0,mask.width,mask.height);painted=false;};
        issue.onchange=()=>{
          $('#plInstruction').value=problems[issue.value];
          $('#plDye').checked=issue.value==='衣服错';
          const structural=['脸偏了','姿势错'].includes(issue.value);
          $('#plLocal').hidden=structural;
          $('#plCommit').hidden=structural;
          $('#plCommit').style.display=structural?'none':'';
          $('#plHint').textContent=structural?'导出修订包，按原镜头回传修正图。':'涂抹后只调整选区，原片保留。';
        };
        function guard(){
          if(!protect||!$('#plProtect')?.checked)return;
          g.clearRect(...protect.map((v,i)=>v*(i%2?mask.height:mask.width)));
        }
        const info=()=>({issue:issue.value,instruction:$('#plInstruction').value,mask:painted?mask.toDataURL():null});
        $('#plCommit').onclick=async()=>{
          if(!painted)return toast('先在图上涂抹要修的部分');
          try{
            guard();
            const result=await E.process(v.img,{mask,hue:$('#plDye').checked?$('#plColor').value:null,light:+$('#plLight').value,tone:issue.value==='风格漂移'?r.style?.swatches:null,amount:.6});
            closeDialog();addVersion(o,result,'局部修订',info());
          } catch{toast('请通过本地预览打开局修');}
        };
        $('#plDeliver').onclick=()=>{
          guard();const q=info();
          jobPack([{...r,text:r.text+'\n本次仅修订：'+q.instruction+(painted?'\n仅修改 mask.png 中不透明区域。':'')}],
            [{src:v.img,file:'base.'+extension(v.img)},...(painted?[{src:q.mask,file:'mask.png'}]:[])]);
        };
        $('#plResult').onchange=async e=>{
          try{
            const src=await readPhoto(e.target.files[0]);
            if(!document.querySelector('#dialogBackdrop.open')||!mask.isConnected)return;
            closeDialog();addVersion(o,src,'外部回传',info());
          }catch{toast('回传图片无法读取');}
        };
      }});
  }



  function redRecipe(r){
    const red=recipe({...r.input,costumeView:null},'snow-red-robe',r.input.poseIds[0]);
    const next={...r,...red};
    next.refs=continuity.mergeRefs([...red.refs,...r.refs.filter(v=>v.key==='style'||v.key==='baseline')]);
    next.text=CS.reference.compose(next);
    return next;
  }
  function addSnow(){
    const post='https://x.com/yueliangji62497/status/2133128333559042518';
    const first=path('snow-source1'),second=path('snow-source2');
    const ref=n=>path('snow-ref'+n);
    const scenes=[
      ['捧雪','人物','中远景，窗前低头看向掌心。右侧纸伞与左侧灯笼保持原位。','snow-down'],
      ['望雪','人物','坐在窗前向左侧回望，微风拂过脸颊，保持侧脸轮廓。','snow-side'],
      ['垂眸','人物','低头近景，光线掠过睫毛，雪团靠近胸前。','snow-down'],
      ['薄纱','单品','白纱、青色丝绸和伞骨的细节，不出现手和脸。',''],
      ['起身','人物','立在木格门前背向镜头，发丝和裙裾垂下。',''],
      ['余雪','空景','只留空窗、灯笼和纸伞，雪光落在桌角，画面无人。','']
    ].map(([name,type,note,pose],i)=>({name,type,note,pose,base:'',look:'',sample:i,snow:true}));
    const original={sourceUrl:post,source:'X',rights:'待核对'};
    const person={id:'snow',name:'雪宁',avatar:ref(2),anchors:[first,second],...original,
      subtitle:'原片 2 · 推演 3',fixedTraits:['仅用原帖两图确认脸型与五官，半束长发，保留鬓边碎发'],palette:[],
      groups:copy(im.characters[0].groups),stripNativeOutfit:true,slices:{5:ref(0),6:second,8:first,7:ref(1),10:ref(2)}};
    const put=(a,v)=>{if(!a.some(t=>t.id===v.id))a.unshift(v);};
    put(im.characters,person);
    put(im.refs.portrait,{...original,id:'snow-room',name:'木窗 · 飞雪',thumb:ref(5),type:'室内环境',mood:'银灰逆光',prompt:'木格窗、雪庭、侧逆光'});
    put(im.refs.costume,{...original,id:'snow-dress',name:'青衣 · 轻纱披帛',style:'国风',garment:'汉服',category:'中国历代·宋',color:'青白',thumb:ref(3),prompt:'青色交领、透白披帛、毛绒绲边',files:[{img:ref(3),role:'正面推演'},{img:ref(4),role:'细节推演'}]});
    [['snow-down','低头捧雪',first],['snow-side','侧身望雪',second]].forEach(([key,name,img])=>put(im.refs.pose,{...original,id:key,name,thumb:img,body:'半身',action:'坐姿',views:['原机位'],variants:['参考图'],prompt:name}));
    put(im.styles,{...original,id:'snow-light',name:'雪窗银调',prompt:'清冷的银灰色调，雪光勾勒发丝，保留暗部层次。',files:[{img:ref(5),role:'取色'},{img:ref(4),role:'质感'}],swatches:['#16181f','#343941','#606e78','#a0b5bf','#f1f7fc']});
    const title='雪落窗前 · 青衣';
    put(im.cases,{...original,id:'snow-post',title,author:'@yueliangji62497',model:'未注明',category:'人像摄影',tags:['汉服','雪景','逆光'],status:'草稿',cover:first,
      promptOriginal:'雪落窗前，古风美人如画来',promptZh:'窗边青衣，飞雪与日光。',media:[first,second].map((img,i)=>({img,label:['低头捧雪','侧身望雪'][i],promptOverride:scenes[i].note}))});
    const draft={...plan.defaults(),scenes,trialIndex:1,title,mainId:'snow-room',charId:'snow',identity:null,costumeIds:['snow-dress'],poseIds:['snow-side'],poseVariant:'白模',poseView:'原机位',locks:{char:true},mainRole:'场景',styleId:'snow-light',styleMix:0,ratio:'2:3',resolution:'2K',model:'Gemini 2.5 Image',stylePreset:'写实电影',expression:'自然重绘',prompt:'深色木窗框出雪庭，室内压暗两档，保留木纹和纸伞的暗部层次。左后方冬日斜光穿过飞雪，近处雪片虚化，窗外雪粒清晰，远处树影渐隐。银灰冷调里留一线暖光，雪地反光柔和补亮阴影，避免亮部过曝。'};
    continuity.setup(draft);
    const items=combinations(draft).map((r,i)=>{
      const original=i<2;
      const img=original?[first,second][i]:path('snow-shot'+(i-2));
      const versions=[{img,origin:original?'图库参考':'AI 推演',sourceUrl:post}];
      if(i===1)versions.push({img:path('snow-red'),origin:'换色推演',parent:0,recipe:redRecipe(r)});
      return {id:id(),recipe:r,picked:true,version:0,versions};
    });
    Object.assign(s,draft);
    im.activeCharId='snow';
    newBatch(s,items,1);
    const w=archive(title,items,'草稿','人像摄影/汉服',['青衣','雪景','窗边逆光']);
    put(im.works,{...w,...original,id:'snow-work'});
    batch.workId='snow-work';
  }


  lab.init();
  continuity.addSamples();
  for(const pose of im.refs.pose){
    pose.views=['原机位'];
    pose.variants=[pose.thumb.includes('ref')||pose.thumb.includes('pose')?'白模':'参考图'];
  }
  Object.assign(s,plan.defaults(),{task:'matrix',trialIndex:0,styleId:null,prompt:s.prompt});
  const takes=[];
  let batch, compareWith=null, active=0, mode='single', zoom=1, x=0, y=0, split=50, focus=false;
  const current=()=>batch.items[active];
  const frame=o=>o.versions[o.version];
  function resetView(next='single'){ mode=next; compareWith=null; zoom=1; x=0; y=0; split=50; }
  function preview(input,iteration=0) {
    const c=input.costumeIds[0],p=input.poseIds[0];
    const index=Math.max(0,['ref-p1','ref-climb','ref-p2'].indexOf(p));
    if (input.charId==='char-qingyao'||['ref-c2','ref-c6'].includes(c)) return path('series'+(c==='ref-c6'?2:iteration%2));
    if (input.charId==='char-valkyrie'||c==='ref-c5') return path('series'+(3+iteration%2));
    if(c==='ref-c4'||input.mainId==='ref-s3') return path('series6');
    if (input.mainId==='ref-s2') return path('series3');
    if (p==='ref-p5') return path('ref11');
    if(!iteration && index===0) return path(c==='ref-ivory'?'ivory':'hero');
    return path((iteration%2?'alt':'take')+(index+(c==='ref-ivory'?3:0)));
  }
  function newBatch(draft, items,idx=0) {
    batch={id:id(), draft:copy(draft),items:items||combinations(draft).map(r=>({
      id:id(),recipe:r,picked:true,version:0,versions:[{img:preview(r.input),origin:'示例'}]
    }))};
    active=idx;
    takes.unshift(batch);
    resetView();
  }
  newBatch(s);
  function archive(title,items,status,category,features) {
    const shots=copy(items);
    const meta=(frame(shots[0]).recipe||shots[0].recipe).input;
    const names=k=>[...new Set(shots.flatMap(o=>(frame(o).recipe||o.recipe).refs.filter(r=>r.key===k).map(r=>r.name)))];
    const images=shots.map(o=>frame(o).img);
    return {id:'iw-'+id(),title,kind:shots.length>1?'set':'single',count:shots.length,category,features,
      ratio:meta.ratio,cover:images[0],images,model:meta.model,status,updatedAt:'刚刚',
      shots,draft:copy(batch.draft),recipe:{char:names('char').join(' / '),costume:names('costume').join(' / '),poses:names('pose')}};
  }
  im.works.unshift(archive(s.title,batch.items,'草稿','服装穿搭/机能户外',['山脊晨光','机能穿搭','回眸']));
  function reuse(w,index) {
    if(w.draft?.photoSetup)return CS.photos.open(w,index);
    if(!w.shots&&CS.series)return CS.series.fromImages({...w,images:index==null?w.images:[w.images[index]],title:w.title+' · 副本'});
    if(w.draft?.seriesPlan)return CS.series.reopen(w,index);
    if(w.draft?.wire)return CS.wirePlan.reopen(w,index);
    persist();
    const shot=w.shots?.[index];
    const draft=copy(shot?{...w.draft,...(frame(shot).recipe||shot.recipe).input,task:'one',trialIndex:0}:w.draft || {
      ...s,identity:null,mainId:null,charId:null,costumeIds:[],poseIds:[],locks:{},mainRole:'场景',
      prompt:'',ratio:w.ratio,model:w.model
    });
    let missing=false;
    for(const key in keys) {
      const ids=list(key,draft), valid=ids.filter(v=>find(key,v));
      if(valid.length!==ids.length) { missing=true; draft.locks[key]=false; }
      draft[keys[key]]=Array.isArray(draft[keys[key]])?valid:valid[0]||null;
    }
    if (!w.shots) {
      const key=w.id+'-'+(index||0);
      if (!find('main',key)) im.refs.portrait.unshift({transient:true,id:key,name:w.title,type:'作品',mood:w.category,thumb:w.images[index||0],prompt:''});
      draft.mainId=key;
      draft.charId=im.characters.find(c=>c.name===w.recipe.char)?.id||null;
      draft.costumeIds=im.refs.costume.filter(c=>c.name===w.recipe.costume).map(c=>c.id);
      missing=true;
    }
    draft.title=w.title;draft.refOrder||={};
    if(shot){
      const pinned=frame(shot).recipe||shot.recipe;
      draft.refOrder={0:pinned.refs.map(ref=>ref.key+'|'+ref.name)};
      if(draft.charId&&pinned.refs.some(ref=>ref.key==='char')){
        draft.locks.char=true;
        draft.lockedPerson={...draft.identity,id:draft.charId,approvedRefs:pinned.refs.filter(ref=>ref.key==='char').map(ref=>({img:ref.img,label:ref.name,crop:ref.crop}))};
      }
    }
    continuity.setup(draft);
    restoreSettings(draft);
    trial=null;
    newBatch(s,copy(w.shots)||w.images.map(img=>({id:id(),picked:true,version:0,versions:[{img,origin:'示例'}],recipe:combinations(s)[0]})),index||0);
    CS.navigate('img-studio','generate');
    if(missing) toast('配方不完整，缺失参考已留空');
  }
  function save() {
    const items=continuity.audit(batch.items.filter(o=>o.picked)).valid;
    const approved=items.filter(o=>frame(o).review?.result==='通过');
    const total=batch.remaining?.length||batch.items.length;
    if(!items.length) return toast('尚未选片');
    openDialog({title:'保存选片',body:`<div class="is-form">
      <div class="is-row">可用 ${items.length} 张 · 已通过 ${approved.length} / ${total}</div>
      ${CS.hub.byId(batch.workId)?'<label><input id="swFork" type="checkbox"> 另存副本</label>':''}<label class="is-field">作品名称<input class="input" id="swTitle" value="${esc((batch.draft.wire?CS.hub.byId(batch.workId)?.title||batch.draft.title:s.title))}"></label>
      <label class="is-field">作品分类<input class="input" id="swCat" value="${items[0].recipe.input.snow?'人像摄影/汉服':'图像创作'}"></label>
      <label class="is-field">特征标签<input class="input" id="swTags" value="${esc([...new Set([items[0].recipe.input.stylePreset,...items[0].recipe.refs.map(r=>short(r.name))].filter(Boolean))].join('，'))}"></label>
      ${field('swStatus','作品状态',['草稿','定稿'],'草稿')}<div id="swScope"></div></div>`,
      foot:cancel+'<button class="btn btn-primary" id="swConfirm">保存选片</button>',onMount(body,foot){
        const status=body.querySelector('#swStatus'),button=foot.querySelector('#swConfirm'),scope=body.querySelector('#swScope');
        function showScope(){
          const final=status.value==='定稿',partial=approved.length<total;
          button.disabled=final&&partial;
          scope.innerHTML=final?(!approved.length?'暂无通过版本':partial?'<label><input id="swPartial" type="checkbox"> 仅定稿已通过的 '+approved.length+' 张，剩余 '+(total-approved.length)+' 镜待处理</label>':'全组已通过'):'草稿保留当前所选版本与审片记录';
          const partialToggle=scope.querySelector('input');
          if(partialToggle)partialToggle.onchange=()=>button.disabled=!partialToggle.checked;
        }
        status.onchange=showScope;showScope();
        button.onclick=()=>{
          const value=k=>body.querySelector('#sw'+k).value.trim();
          if (!value('Title')) return toast('请填写作品名称');
          const final=status.value==='定稿';
          if(final&&(!approved.length||approved.length<total&&!scope.querySelector('input')?.checked))return;
          const w=archive(value('Title'),final?approved:items,value('Status'),value('Cat')||'未分类',value('Tags').split(/[,，]/).map(t=>t.trim()).filter(Boolean));
          const fork=body.querySelector('#swFork')?.checked;
          if(fork)batch.workspaceId=id();
          CS.hub.storeWork(w,batch,fork);
          closeDialog();
          if(!quick&&!batch.draft.wire&&!batch.draft.series){
            s.title=w.title;batch.draft.title=w.title;batch.updated=Date.now();
            if(!batch.created)batch.created=Date.now();
            persist();
          }
          CS.render();
          toast(`已保存 · ${w.count} 张`);
        };
      }});
  }
  function makeCase(w) {
    const prompt=(w.shots?.length?(frame(w.shots[0]).recipe||w.shots[0].recipe).text:null)||[w.recipe.char,w.recipe.costume,...w.recipe.poses].join(' · ');
    im.cases.unshift({id:'case-'+id(),title:w.title,model:w.model,source:'AI 角色合成台',author:'@StudioOwner',
      sourceUrl:'',status:'草稿',category:w.category.split('/')[0],tags:[...w.features],cover:w.cover,
      promptOriginal:prompt,promptZh:prompt,media:w.images.map((img,i)=>({img,...CS.imageLinks.metadata(w.shots?.[i]),label:`图 ${i+1}`,promptOverride:w.shots?.[i]?(frame(w.shots[i]).recipe||w.shots[i].recipe).text:null}))});
    persist();closeDialog(); CS.render(); toast('已存为参考组');
  }
  function toVideo(w,i) {
    const img=w.images[i],original=w.shots?.[i],filmId='vid-'+id(),shot='sh-'+id();
    state.video.films.unshift({id:filmId,title:w.title+' · 镜头草稿',category:'角色预告',ratio:'16:9 横屏',features:['首帧'],
      cover:img,duration:'00:04',resolution:'1920×1080',fps:24,status:'分镜中',updatedAt:'刚刚',
      mode:'storyboard',activeShotId:shot,playhead:0,shots:[{id:shot,index:1,title:'开场',duration:'4.0s',startFrame:img,
        source:{workId:w.id,shotId:original?.id,index:original?.recipe.order??i,version:original?.version},chainPrev:false,camera:state.video.assets.camera[0].name,
        voice:state.video.assets.voice[0].name,line:'',adoptedTake:0,takes:[{id:'t1',label:'首帧',img,score:'图像作品'}]}]});
    closeDialog(); CS.openEditor('video',filmId);
  }
  async function copyText(text) {
    try {await navigator.clipboard.writeText(text);toast('已复制');}
    catch { openDialog({title:'手动复制',body:`<textarea class="textarea" rows="10">${esc(text)}</textarea>`,onMount:b=>b.querySelector('textarea').select()}); }
  }

  // The prototype's JPEGs are already compressed. Store each unchanged with a UTF-8 ZIP entry.
  async function bundle(rows,button) {
    const parts=[],directory=[],encoder=new TextEncoder();
    let offset=0;
    const u16=n=>[n&255,(n>>>8)&255], u32=n=>[...u16(n),...u16(n>>>16)];
    const crcTable=Uint32Array.from({length:256},(_,n)=>{
      for(let b=0;b<8;b++) n=n&1?(n>>>1)^0xedb88320:n>>>1;
      return n;
    });
    button.disabled=true;
    try{
      for(const [i,row] of rows.entries()){
        if(!button.isConnected||!document.querySelector('#dialogBackdrop.open'))return;
        button.textContent=`${i+1} / ${rows.length}`;
        const response=row.text!==undefined?new Response(row.text):await fetch(row.crop?await CS.portrait.encode(row.src,row.crop):row.src);
        if(!response.ok) throw Error();
        const bytes=new Uint8Array(await response.arrayBuffer());
        const name=encoder.encode(row.file||`${pad(i)}-${row.title.slice(0,70).replace(/[\\/<>?:"*|]/g,'-')}.${extension(row.src)}`);
        let crc=-1;
        for(const byte of bytes)crc=(crc>>>8)^crcTable[(crc^byte)&255];
        const file=[...u16(20),...u16(2048),...u16(0),...u16(0),...u16(33),...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),...u16(0)];
        parts.push(new Uint8Array([...u32(0x04034b50),...file]),name,bytes);
        directory.push(new Uint8Array([...u32(0x02014b50),...u16(20),...file,...Array(10).fill(0),...u32(offset)]),name);
        offset+=30+name.length+bytes.length;
      }
      const size=directory.reduce((n,part)=>n+part.length,0);
      const end=new Uint8Array([...u32(0x06054b50),...u32(0),...u16(rows.length),...u16(rows.length),...u32(size),...u32(offset),...u16(0)]);
      if(!button.isConnected||!document.querySelector('#dialogBackdrop.open'))return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([...parts,...directory,end],{type:'application/zip'}));
      a.download='图像作品.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return true;
    }catch{toast('原图读取失败，请重试');}
    finally{button.disabled=false;button.textContent='打包下载';}
  }
  function extension(src) {
    return src.match(/\.(jpg|png|webp)$/i)?.[1]||src.match(/^data:image\/(\w+)/)?.[1]||'png';
  }
  function download(src,title) {
    if(location.protocol==='file:'&&!src.startsWith('data:')){
      openDialog({title:'右键另存原图',wide:true,body:`<img src="${esc(src)}" class="is-full" alt="${esc(title)}">`});
      return;
    }
    const a=document.createElement('a');
    a.href=src;
    a.download=title.replace(/[/\\:*?"<>|]/g,'-')+'.'+extension(src);
    a.click();
  }
  function downloadOptions(rows) {
    openDialog({title:`下载原图 · ${rows.length} 张`,wide:true,
      body:`<div class="is-picker">${rows.map((r,i)=>`<button data-original="${i}"><img src="${esc(r.src)}" alt=""><span>${esc(r.title)} ↓</span></button>`).join('')}</div>`,
      foot:location.protocol==='file:'?'':cancel+'<button class="btn btn-primary" id="isBundle">打包下载</button>',
      onMount(b,f){
        b.querySelectorAll('[data-original]').forEach((el,i)=>el.onclick=()=>download(rows[i].src,rows[i].title));
        const all=f.querySelector('#isBundle');
        if(all)all.onclick=()=>{
          if(!rows.some(r=>r.bindings))return bundle(rows,all);
          const files=rows.map((row,i)=>({...row,file:`${pad(i)}-${row.title.slice(0,70).replace(/[\\/<>?:"*|]/g,'-')}.${extension(row.src)}`}));
          const shots=files.map(({file,workId,revision,shotId,bindings})=>({file,workId,revision,shotId,bindings}));
          return bundle([...files,{file:'manifest.json',text:JSON.stringify({version:1,album:rows[0]?.album,shots},null,2)}],all);
        };
      }});
  }

  async function readPhoto(file) {
    if(!file || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error('请选择 PNG、JPG 或 WebP 图片');
    const src=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onerror=reject; reader.onload=()=>resolve(reader.result); reader.readAsDataURL(file);
    });
    const check=new Image(); check.src=src; await check.decode(); return src;
  }
  CS.imageTools={useCase,setSlot,unlocked,change,reuse,makeCase,toVideo,copyText,download,downloadOptions,readPhoto,id};

  // Shared preview data is local to this browser origin. Never include service settings.

  const sessionKey='creator-studio.image-session.v2';
  const sharedKey='creator-studio.image-workspace.v4';
  let stale=false,lastSaved;
  window.addEventListener('storage',e=>{if(e.key===sharedKey&&!stale){stale=true;toast('其他标签页已更新，刷新后继续编辑');}});
  let dbPromise=null,tabId,writeVersion=0,opening=false;
  function openDB(){
    return dbPromise||=new Promise((resolve,reject)=>{
      const req=indexedDB.open('studio-image-preview',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('sessions');
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  async function storeSnapshot(value,version){
    try{
      const db=await openDB();
      if(writeVersion!==version||stale)return;
      const tx=db.transaction('sessions','readwrite');
      const store=tx.objectStore('sessions');
      store.put({value,updated:Date.now()},tabId);
      await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
      if(writeVersion!==version||stale)return;
      lastSaved=value;localStorage.setItem(sharedKey,JSON.stringify({tabId,version:id()}));
    }catch{toast('本地存储不足，请下载作品');}
  }
  // Canvas review shares the proofing tools while the quick draft keeps its trial.
  let quick=null;
  function syncReview(){
    const inStudio=state.route==='img-studio'&&!state.activeEditor;
    const board=CS.wirePlan.board();
    if(quick){
      quick.run.active=active;
      const currentBoard=CS.wirePlan.board();
      if(currentBoard?.runs[currentBoard.last]===quick.run){
        const shot=batch.items[active]?.recipe;
        for(const [from,to] of currentBoard.graph.links){
          const node=currentBoard.graph.nodes.find(n=>n.id===to);
          if(from===currentBoard.last&&node?.type==='result'&&shot)node.active=shot.order;
        }
      }
      batch=quick.batch;active=quick.active;quick=null;
    }
    if(inStudio&&state.desk==='board'&&CS.series?.focus){
      const run=CS.series.focus;
      quick={batch,active,run};batch=run;active=run.active;return;
    }
    if(!inStudio||!['wire','review','board'].includes(state.desk)){
      state.wireReview=null;
      return;
    }
    if(state.desk==='wire'||state.desk==='board'||(state.desk==='review'&&state.wireReview===undefined))state.wireReview=board?.last;
    const run=board?.runs[state.wireReview];
    if(['review','board'].includes(state.desk)&&run){
      quick={batch,active,run};batch=run;active=run.active;
    }
  }
  let saveTimer;
  function scheduleSave(){
    clearTimeout(saveTimer);
    saveTimer=setTimeout(persist,300);
  }
  function persist() {
    if(opening||stale)return;
    try {
      if(quick)quick.run.active=active;
      const kept=quick?.batch||batch;
      const inDraft=s.draftId && s.draftId!==kept.draft.draftId;
      if(!inDraft && !quick && kept.workId && !kept.created && state.route==='img-studio' && ['generate','review'].includes(state.desk))kept.created=Date.now();
      if(inDraft){
        const drafts=im.quickDrafts??={};
        const previous=drafts[s.draftId];
        if(!previous||JSON.stringify(previous.draft)!==JSON.stringify(s))drafts[s.draftId]={id:s.draftId,draft:copy(s),updated:Date.now()};
      }else if(kept.created){
        kept.active=quick?.active??active;
        kept.edit=copy(s);
        kept.trialState=trial&&trial.batch===kept.id&&trial.signature===signature()
          ? {anchor:trial.anchor,failed:trial.failed,frozen:trial.frozen}:null;
      }
      if(kept.created){
        im.quickRuns??={};im.quickRuns[kept.id]=kept;
      }
      const originals=new Map();
      const json=JSON.stringify({image:im,quickId:kept.created?kept.id:null,workId:kept.workId,items:kept.items,draft:kept.draft,active:quick?.active??active,approval:kept.approval},(key,value)=>{
        if(value===im.refs.pose||value===im.refs.costume)return value.filter(x=>!x.atlasSeed);
        if(typeof value!=='string'||!value.startsWith('data:image/'))return value;
        if(!originals.has(value))originals.set(value,originals.size);
        return {localImage:originals.get(value)};
      });
      const files=[...originals.keys()];
      if(lastSaved?.json===json&&lastSaved.files.length===files.length&&files.every((v,i)=>v===lastSaved.files[i]))return;
      const version=++writeVersion;
      if(location.protocol!=='file:'){
        tabId||='workspace-v4';
        return storeSnapshot({json,files},version);
      }
      sessionStorage.setItem(sessionKey,JSON.stringify({json,files}));
    }catch{toast('当前会话容量不足，刷新前请下载原图');}
  }
  // Merge older browser snapshots once, before binding the active draft.
  function mergeLegacyImageData(image, active) {
    const ordered = (buckets) => {
      const first = buckets[active] || buckets.drafts;
      return [first, ...Object.values(buckets).filter(v => v !== first)].filter(Boolean);
    };
    if (image.seriesSpaces) {
      const spaces = ordered(image.seriesSpaces);
      const groups = spaces.flatMap(ws => ws.groups || []);
      image.series = {
        groups,
        archiveDemo: spaces.some(ws => ws.archiveDemo),
        lookDemo: spaces.some(ws => ws.lookDemo)
      };
      delete image.seriesSpaces;
    }
    if (!image.wireBoards) return;
    const boards = ordered(image.wireBoards);
    const base = boards.find(b => b.graph) || boards[0];
    if (base) {
      base.canvasId ??= id();
      base.serial = Math.max(...boards.map(b => b.serial || 0));
      base.canvases ??= [];
      base.runs ??= {};
      base.uploads ??= {};
      for (const b of boards) {
        if (b === base) continue;
        // Node numbers used to restart at n1. Keep links and outputs on the same branch.
        const names = new Map();
        function node(key) {
          if (!key) return key;
          if (!names.has(key)) names.set(key, 'n' + ++base.serial);
          return names.get(key);
        }
        const canvasId = b.canvasId || id();
        for (const c of [b, ...(b.canvases || [])]) {
          if (!c.graph) continue;
          for (const n of c.graph.nodes) n.id = node(n.id);
          c.graph.links = c.graph.links.map(edge => edge.map(node));
          base.canvases.push({
            canvasId: c === b ? canvasId : c.canvasId || id(), title: c.title,
            graph: c.graph, view: c.view, last: node(c.last), updated: c.updated
          });
        }
        for (const [key, run] of Object.entries(b.runs || {})) {
          base.runs[node(key)] = {...run, branch: node(key), canvasId: run.canvasId || canvasId};
        }
        for (const run of b.past || []) {
          (base.past ??= []).push({...run, branch: node(run.branch), canvasId: run.canvasId || canvasId});
        }
        Object.assign(base.uploads, b.uploads);
        (base.gallery ??= []).push(...(b.gallery || []));
        (base.recentRefs ??= []).push(...(b.recentRefs || []));
      }
      image.wireBoard = base;
    }
    delete image.wireBoards;
  }

  function resumeTrial(saved){
    trial=null;
    if(!saved || emptyDraft())return;
    const plans=combinations();
    if(!plans[saved.anchor]||!batch.items.some(item=>item.recipe.order===saved.anchor))return;
    trial={...saved,batch:batch.id,plans,signature:signature(),items:[]};
    if(trial.frozen)trial.plans=CS.desks.withBaseline(plans,trial.frozen);
    batch.items.forEach(item=>trial.items[item.recipe.order]=item);
  }
  async function restore() {
    try{
      let data=JSON.parse(localStorage.getItem(sharedKey)||sessionStorage.getItem(sessionKey));
      if(!data)return;
      if(data.tabId){
        opening=true;tabId=data.tabId;
        const db=await openDB();
        data=await new Promise((resolve,reject)=>{
          const req=db.transaction('sessions').objectStore('sessions').get(tabId);
          req.onsuccess=()=>resolve(req.result?.value);req.onerror=()=>reject(req.error);
        });
        if(!data)throw Error('Missing tab');
        lastSaved=data;
      }
      const cached=data.json?JSON.parse(data.json,(k,v)=>Number.isInteger(v?.localImage)?data.files[v.localImage]:v):data;
      mergeLegacyImageData(cached.image,cached.project);
      for(const key of Object.keys(s))delete s[key];
      Object.assign(s,cached.image.studio);
      Object.assign(im,cached.image,{studio:s});continuity.addSamples();continuity.setup(s);
      // Earlier demo sessions stored the red variant without a per-version recipe.
      const restoreRed=o=>{
        if(o.recipe?.input?.snow&&o.recipe.input.sample===1)for(const v of o.versions){
          if(v.img===path('snow-red')&&v.origin==='换色推演'&&!v.recipe)v.recipe=redRecipe(o.recipe);
        }
      };
      for(const w of im.works)for(const version of [w,...(w.releases||[])])version.shots?.forEach(restoreRed);
      cached.items?.forEach(restoreRed);
      for(const run of Object.values(im.quickRuns||{}))run.items?.forEach(restoreRed);
      const savedRun=im.quickRuns?.[cached.quickId];
      if(savedRun){
        batch=savedRun;
        active=cached.active??batch.active??0;
        takes.length=0;
        takes.push(...Object.values(im.quickRuns).sort((a,b)=>b.created-a.created));
      }else if(cached.items?.length)newBatch(cached.draft,copy(cached.items),cached.active);
      batch.approval=cached.approval;
      batch.workId??=cached.workId;
      resumeTrial(batch.trialState||cached.trial);
      if(!emptyDraft())previewIndex=current()?.recipe.order??active;
    }catch{toast('上次会话未恢复');}
    finally{opening=false;}
  }

  function bulk(action) {
    const works=im.works.filter(w=>state.selectedIds.includes(w.id));
    if (!works.length) return;
    if(action==='download'){
      const rows=works.flatMap(w=>w.images.map((src,i)=>({src,title:`${w.title} · ${i+1}`})));
      downloadOptions(rows);
      return;
    }
    if(action!=='delete')return;
    openDialog({title:`删除作品 · ${works.length} 项`,
      body:'将从作品列表移除所选作品。',
      foot:cancel+'<button id="isBulk" class="btn btn-danger">删除</button>',
      onMount(b,f){
        f.querySelector('#isBulk').onclick=()=>{
          im.works=im.works.filter(w=>!works.includes(w));
          for(const album of im.albums||[])album.members=album.members.filter(i=>!works.some(w=>w.id===i));
          state.selectedIds=[];closeDialog();persist();CS.render();
        };
      }});
  }
  addSnow();
  CS.restoreImage=restore;
  CS.imageTools.plan=combinations;
  function blankDraft(title){return {...plan.defaults(),draftId:id(),model:s.model||'Gemini 2.5 Image',resolution:s.resolution||'2K',scenes:[{name:'画面 01',type:'人物',base:'',look:'',pose:'auto',note:''}],supplements:[],refViews:{},poseView:'',poseVariant:'',costumeView:null,expression:'自然重绘',stylePreset:'自由发挥',refOrder:{},task:'one',trialIndex:0,styleId:null,locks:{},title:title||'未命名作品',prompt:'',mainId:null,charId:null,identity:null,poseIds:[],costumeIds:[],ratio:'3:4',mainRole:'场景'};}
  CS.imageTools.blankDraft=blankDraft;
  CS.imageTools.blank=title=>actions.fresh(title);
  CS.imageTools.openDraft=openDraft;
  CS.imageTools.pickAdvanced=pick;
  CS.imageTools.prepareMaterial=()=>{
    if(!batch.created && s.scenes?.some(row=>row.snow) && !changed()){
      restoreSettings(blankDraft('未命名作品'));
      previewIndex=null;
    }
  };
  window.addEventListener('pagehide',persist);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();});
  CS.imageTools.bulk=bulk;
  CS.imageTools.persist=persist;


  function pick(key) {
    if(!unlocked(key)) return;
    if(key==='pose'||key==='costume')return CS.reference.choose(key);
    if(key==='char')return CS.castLibrary.choose({title:'选择角色卡',onSelect:c=>{change({charId:c.id,identity:null,lockedPerson:null,locks:{...s.locks,char:true}})}});
    let ids=list(key), imported=[];
    openDialog({title:`选择${labels[key]}`,wide:true,body:'',foot:`<button class="btn btn-ghost" id="removeSlot">移除参考</button>${cancel}<button id="spDone" class="btn btn-primary">应用</button>`,
      onMount(body,foot) {
        const apply=foot.querySelector('#spDone');
        function draw() {
          apply.textContent=`应用 (${ids.length})`;
          body.innerHTML=`<div class="is-pickhead"><button class="btn btn-primary" id="mkCreate">制作素材</button><label class="btn btn-secondary">${CS.ICONS.upload} 本地图片<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label>
            <span class="muted">单选</span></div>
            <div class="is-picker">${[...imported,...catalog(key)].map(r=>`<button data-pick-id="${esc(r.id)}" aria-pressed="${ids.includes(r.id)}">
            <img src="${esc(photo(r))}" alt="">${ids.includes(r.id)?`<b>${ids.indexOf(r.id)+1}</b>`:''}<span>${esc(r.name)}</span></button>`).join('')}</div>`;
          body.querySelector('#mkCreate').onclick=()=>lab.open(key);
          body.querySelectorAll('[data-pick-id]').forEach(b=>b.onclick=()=>{
            const val=b.dataset.pickId;
            ids=[val];
            draw();
          });
          body.querySelector('input').onchange=async e=>{
            const file=e.target.files[0]; if(!file) return;
            try {
              const thumb=await readPhoto(file);
              const item={id:id(),name:file.name,thumb,prompt:'',type:'本地图片',mood:'自定义'};
              imported.push(item); ids=[item.id]; draw();
            } catch {toast('图片无法读取，请重新选择');}
          };
        }
        draw();
        foot.querySelector('#removeSlot').onclick=()=>{ids=[];draw();};
        apply.onclick=()=>{
          catalog(key).unshift(...imported.filter(r=>ids.includes(r.id)));
          const patch={mainId:ids[0]||null,mainRole:'场景'};
          closeDialog();change(patch);
        };
      }});
  }
  function suggestions() {
    const rows=[
      [ '构图',s.ratio==='16:9'?'主体置于右侧三分线，向左延展背景，预留标题空间。':'人物视线落在上三分线，头顶保留呼吸空间。'],
      ['光线', s.stylePreset==='商业棚拍'?'主光从左上方柔和落下，用背景光分离轮廓。':'沿用场景的主光方向，用柔和轮廓光分开人物和背景。'],
      ['质感',s.costumeIds.length?'保留真实肤质与面料纹理，拉链及接缝连续自然。':'保留面部自然纹理，发丝与背景过渡清晰。']
    ];
    openDialog({title:'润色建议',body:`<div class="is-form"><div class="is-quote">${esc(s.prompt||'暂无描述')}</div>`+
      rows.map(([k,t])=>`<label class="is-tip"><input type="checkbox" ${s.prompt.includes(t)?'checked disabled':''}><span><b>${k}</b>${esc(t)}</span></label>`).join('')+'</div>',
      foot:cancel+'<button class="btn btn-primary" id="isApply">采用所选</button>',onMount(body,foot){
        const apply=foot.querySelector('#isApply');
        const extras=()=>rows.filter((r,i)=>body.querySelectorAll('input')[i].checked&&!s.prompt.includes(r[1])).map(r=>r[1]);
        body.onchange=()=>apply.disabled=!extras().length;
        body.onchange();
        apply.onclick=()=>{const prompt=[s.prompt,...extras()].filter(Boolean).join('\n');closeDialog();change({prompt});};
      }});
  }
  function inspect(recipes,index=0) {
    const chosen=recipes[index];
    openDialog({title:'完整配方',wide:true,body:`<div class="is-form">
      ${recipes.length>1?field('isRecipe','图序',recipes.map((r,i)=>`第 ${i+1} 张`),`第 ${index+1} 张`):''}
      <div class="is-refline">${chosen.refs.map((r,i)=>`<span><img src="${esc(r.img)}" alt="">${i+1} · ${labels[r.key]}</span>`).join('')}</div>
      <div class="img-parts"></div><div class="is-quote">${esc(chosen.text)}</div>
      <small>${esc(chosen.input.model)} · ${esc(chosen.input.resolution)} · ${esc(chosen.input.ratio)}</small></div>`,
      foot:`${cancel}${recipes.length>1?'<button class="btn btn-secondary" id="isAll">复制整套</button>':''}<button class="btn btn-primary" id="isCopy">复制本张</button>`,
      onMount(b,f){
        CS.imageLinks.mount(b,chosen);
        if(recipes.length>1){
          b.querySelector('select').onchange=e=>inspect(recipes,e.target.selectedIndex);
          f.querySelector('#isAll').onclick=()=>copyText(recipes.map((r,i)=>`第 ${i+1} 张\n${r.text}`).join('\n\n'));
        }
        f.querySelector('#isCopy').onclick=()=>copyText(chosen.text);
      }});
  }
  function openQuick(run,i=run.active||0){
    persist();
    if(run===batch&&!emptyDraft()&&active===i){
      CS.navigate('img-studio','generate');
      return;
    }
    batch=run;
    batch.updated=Date.now();
    active=Math.max(0,Math.min(i,run.items.length-1));
    restoreSettings(run.edit||run.draft);
    resumeTrial(run.trialState);
    previewIndex=current().recipe.order??active;
    CS.navigate('img-studio','generate');
  }
  function history() {
    openDialog({title:'生成记录',body:takes.map((r,i)=>`<button class="is-history" data-hist-idx="${i}"><img src="${frame(r.items[0]).img}" alt=""><span>${esc(r.draft.title)} · ${r.items.length} 张<small>${esc(r.draft.model)} · ${r.draft.ratio} · ${esc(r.draft.resolution)}</small></span>${!emptyDraft()&&r===batch?'当前':'恢复'}</button>`).join(''),
      onMount(b){
        b.querySelectorAll('[data-hist-idx]').forEach(el=>el.onclick=()=>{
          closeDialog();openQuick(takes[Number(el.dataset.histIdx)]);
        });
      }});
  }
  const paths={
    single:'M4 3h16v18H4z M4 16l5-5 4 4 3-3 4 4 M15 8h1',
    grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    compare:'M9 4H3v16h6 M15 4h6v16h-6 M12 2v20',
    lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
    unlock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0 M12 14v3',
    undo:'M3 10h11a6 6 0 0 1 0 12h-3 M8 5l-5 5 5 5',
    redo:'M21 10H10a6 6 0 0 0 0 12h3 M16 5l5 5-5 5',
    plus:'M5 12h14 M12 5v14',minus:'M5 12h14',
    expand:'M9 4H4v5 M15 4h5v5 M9 20H4v-5 M15 20h5v-5',
    pen:'M16 4l4 4 M3 21l5-1L21 7l-4-4L4 16z',
    timer:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v6l3 2',
    shuffle:'M3 6h3c5 0 7 12 12 12h3l-3-3 M18 21l3-3 M3 18h3c2 0 3-2 4-4 M14 10c2-4 3-4 7-4l-3-3 M21 6l-3 3',
    check:'M5 12l5 5L20 6',save:'M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6',
    arrow:'M5 12h14 M13 6l6 6-6 6',prev:'M14 5l-7 7 7 7',next:'M10 5l7 7-7 7',
    tune:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h4m4 0h10 M8 4h4v4H8z M13 10h4v4h-4z M7 16h4v4H7z'
  };
  const icon=k=>CS.ICONS[k]||`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const button=(key, title, symbol, text='',disabled=false)=>`<button class="is-tool" data-act="${key}" title="${title}" aria-label="${title}" ${disabled?'disabled':''}>${symbol?icon(symbol):''}${text}</button>`;
  function changed() {
    const fields=['supplements','costumeView','refViews','lockedPerson','refOrder','task','scenes','variants','styleMix','styleId','mainId','mainRole','charId','costumeIds','poseIds','poseView','poseVariant','prompt','stylePreset','expression','ratio','resolution','model','identity'];
    return fields.some(k=>JSON.stringify(s[k])!==JSON.stringify(batch.draft[k]));
  }
  const previewFor = plans=>Math.min(previewIndex??(!emptyDraft()?current()?.recipe.order:null)??s.trialIndex??0,plans.length-1);
  function refCards(recipes){
    const current=recipes[previewFor(recipes)];
    return ['char','costume','pose'].map(k=>{
      const example=current?.refs.find(x=>x.key===k);
      const first=k==='char'?continuity.person(s):selected(k)[0];
      const entry=example;
      const chosen=entry,locked=s.locks[k];
      const title=({char:'角色卡',costume:'服装穿搭',pose:'姿势白模'})[k];
      const desc=entry?.name||'自由发挥';
      return `<div class="ref-slot" data-active="${!!chosen}">
        <div><span>${title}</span>${chosen||first?button('lock-'+k,(locked?'解锁':'锁定')+labels[k],locked?'lock':'unlock')+`<button data-remove="${k}" title="移除${title}" ${locked?'disabled':''}>×</button>`:''}</div>
        <button class="ref-pick" data-slot="${k}" data-studio-node-id="img:${batch.id}:slot-${k}" title="${esc(desc)}">
        ${chosen?`<img ${k==='char'?CS.portrait.style(entry||{}):''} src="${esc(entry?.img||photo(first))}" alt="">`:icon('plus')}<b>${esc(desc)}</b></button>
        ${k!=='char'&&chosen?`<button class="ref-replace" data-similar="${k}" ${locked?'disabled':''}>同类替换</button>`:k==='char'&&first&&entry?'<button class="ref-replace" data-act="anchors">查看肖像</button>':`<button class="ref-replace" data-slot="${k}">选择${labels[k]}</button>`}
      </div>`;
    }).join('');
  }
  function editor() {
    const recipes=combinations(),style=im.styles.find(t=>t.id===s.styleId);
    return `<section class="is-settings">
      <div class="is-head"><input id="isTitle" value="${esc(s.title)}" aria-label="作品名称" maxlength="60">${button('rename','重命名','pen')}<span class="is-space"></span>${button('undo','撤销配方','undo','',!before.length)}${button('redo','重做配方','redo','',!after.length)}${button('fresh','新建自由创作','plus','新建')}</div>
      <div class="pl-switch">${lab.tabs('task',Object.entries(plan.modes),s.task)}${s.task==='matrix'?`<button class="is-tool" data-act="trySet">双色试衣</button>`:''}${button('plan','编辑出图计划','tune','计划')}</div><div class="is-scroll">
      <section><div class="is-row"><h3>参考图组合</h3><span class="is-space"></span>${button('clear','清空未锁定素材','','清空')}</div>
      <div class="ref-slots">${refCards(recipes)}</div>
      <div class="ref-context">${['main','style'].map(k=>{
        const x=k==='main'?find(k,s.mainId):style;
        return `<div><button ${k==='main'?'data-slot="main"':'data-style-slot'}><small>${labels[k]}</small><b>${esc(x?.name||'自由发挥')}</b></button>${k==='main'&&x?button('lock-main','锁定场景',s.locks.main?'lock':'unlock'):''}${x?`<button title="移除${labels[k]}" data-remove="${k}" ${s.locks[k]?'disabled':''}>×</button>`:''}</div>`;
      }).join('')}</div>${CS.reference.extra()}</section>
      <section><div class="is-row"><h3>画面描述</h3><span class="is-space"></span>${button('suggest','润色建议','spark','润色建议')}${button('copy','复制完整配方','copy')}</div>
      <textarea id="stPrompt" class="textarea" placeholder="描写动作、光线与构图…" aria-label="画面描述">${esc(s.prompt)}</textarea>
      </section>
      <section class="pl-params"><div class="is-row"><h3>生成设置</h3><span class="is-space"></span></div>
      <div class="is-models">
       ${field('stModel','模型',[...new Set(['Gemini 2.5 Image','GPT Image 1','Flux.1 Pro','ComfyUI',s.model])],s.model)}
       ${field('stRes','分辨率',['1K','2K','4K'],s.resolution)}
       ${field('stStyle','风格',['自由发挥','写实电影','写实人像','国风工笔','商业棚拍','二次元厚涂'],s.stylePreset)}
       ${field('stExpr','表情',['自然重绘','微笑','冷峻克制','保持原图'],s.expression)}
      </div>
      <div class="is-ratios"><small>画幅</small>${buttons('ratio',['2:3','3:4','1:1','9:16','16:9'].map(r=>[r,`<i style="aspect-ratio:${r.replace(':','/')}"></i>${r}`]),s.ratio)}</div></section></div>
      ${instructions(recipes)}
    </section>`;
  }


  const thumb=(o,i)=>`<div class="is-thumb ${frame(o).pending?'cc-pending':''} ${i===active?'active':''}"><button data-index="${i}" data-studio-node-id="img:${batch.id}:shot-${o.id}" aria-label="第 ${i+1} 张" title="${esc(o.recipe.refs.map(r=>r.name).join(' · '))}"><img src="${frame(o).img}" alt=""><span>${pad(o.recipe.order??i)}</span>${frame(o).review?.result&&frame(o).review.result!=='待审'?`<i class="ws-mark" data-state="${esc(frame(o).review.result)}">${esc(frame(o).review.result)}</i>`:''}</button>
    <button data-pick="${i}" ${frame(o).pending?'disabled':''} aria-pressed="${o.picked}" title="${o.picked?'取消保留':'保留'}">${o.picked?icon('check'):''}</button></div>`;
  function reference() {
    const o=current();
    if(compareWith===null&&o.version===0&&o.versions.length>1)return o.versions[1];
    if(compareWith!==null)return frame(batch.items[compareWith]);
    return o.version>0 ? o.versions[frame(o).parent] : batch.items.length>1?frame(batch.items[(active+Math.ceil(batch.items.length/2))%batch.items.length]):{img:o.recipe.refs[0]?.img || CS.IMG.light};
  }
  function viewer() {
    const o=current(), f=frame(o), r=f.recipe||o.recipe, items=batch.items, keep=continuity.audit(items.filter(item=>item.picked)).valid.length;
    const audit=continuity.audit(items),unique=audit.valid.length;
    const prior=reference();
    const source=compareWith===null&&o.version===0&&o.versions.length>1?'v2':compareWith!==null?'选片 '+pad(compareWith):o.version>0?'v'+(frame(o).parent+1):items.length>1?'选片 '+pad((active+Math.ceil(items.length/2))%items.length):'参考图';
    return `<section class="is-review">
      <div class="is-bar"><div class="is-mode">${buttons('mode',[['single',icon('single')+'单张'],['grid',icon('grid')+'套图'],['compare',icon('compare')+'对比']],mode)}</div>
        <span class="is-space"></span>${button('history','生成记录','timer','记录')}${button('download','下载当前原图','download','下载',f.pending)}
        <button class="btn btn-primary" id="stSaveWork" data-act="save">${icon('save')}保存${keep?` (${keep})`:''}</button></div>
      <div class="is-table"><div class="is-center">
        <div class="is-tray"><b>${pad(items.length===1&&readyTrial()?trial.anchor:active)} <small>/ ${pad((readyTrial()?trial.plans.length:items.length)-1)}</small></b><span class="is-sub">${unique<items.length?`<strong class="cc-warn">${items.length} 项 · ${unique} 张不同 · 待回传</strong>`:""}${esc(r.name||'选片')} · ${esc(f.sourceUrl&&f.origin==='原帖照片'?'图库参考':f.origin||'样片')}</span><span class="is-space"></span>
        ${mode==='compare'&&items.length>1?`<select id="isCompare" aria-label="对照图"><option value="">自动对照</option>${items.map((item,i)=>i===active?'':`<option value="${i}" ${i===compareWith?'selected':''}>选片 ${pad(i)}</option>`).join('')}</select>`:''}
        ${mode!=='grid'?button('minus','缩小','minus','',zoom<=1)+button('fit','重置视图','',Math.round(zoom*100)+'%')+button('plus','放大','plus','',zoom>=4):''}${button('focus',focus?'退出专注':'专注模式','expand')}</div>
        ${mode==='grid'?`<div class="is-grid">${items.map(thumb).join('')}</div>`:`<div class="is-viewport">
          <div class="is-image" style="aspect-ratio:${r.input.ratio.replace(':','/')};--ratio:${r.input.ratio.replace(':',' / ')};--split:${split}%">
            <img class="is-photo" draggable="false" data-studio-node-id="img:${batch.id}:canvas-${o.id}" src="${f.img}" alt="选片 ${pad(active)}">
            ${mode==='compare'?`<div class="is-overlay"><img class="is-photo" draggable="false" src="${prior.img}" alt="对照"></div><div class="is-divider"><i>‹ ›</i></div>
            <label class="is-stamp">A · ${source}</label><label class="is-stamp right">B · ${pad(active)} v${o.version+1}</label>
            <input type="range" id="isWipe" aria-label="卷帘位置" min="0" max="100" value="${split}">`:''}
          </div>
          ${items.length>1?button('prev','上一张','prev')+button('next','下一张','next'):''}
        </div>`}
        <div class="is-dock"><div class="is-actions">
          <select id="isVersion" title="查看版本" aria-label="查看版本">${o.versions.map((v,i)=>`<option ${i===o.version?'selected':''}>v${i+1}</option>`).join('')}</select>
          ${button('repair','只修这一张','pen','定向修订',f.pending)}${button('reroll','另拍一版','refresh','另拍',f.pending)}${button('details','查看本张配方','tune','配方')}${f.pending?button('backfill','回传镜头','upload','去回传'):button('keep',o.picked?'取消保留':'保留','check',o.picked?'已保留':'保留')}
        </div></div>
        <div class="is-info"><span>${esc(f.origin==='原帖照片'?'图库参考':f.origin||'本地演示')}</span><span>${r.input.ratio}</span><button data-act="board">联系表 ↓</button><button data-act="case">存为参考组</button><span class="is-space"></span><span id="isState">${changed()?'配方已改 · 保留上批':'本地演示'}</span></div>
      </div>
      ${mode==='grid'?'':`<aside class="is-film"><div class="is-film-head">选片 <small>${items.length}</small></div><div class="is-strip">${items.map(thumb).join('')}</div>
      ${button('all',keep===items.length?'取消全选':'全选','',keep===items.length?'取消全选':'全选')}</aside>`}</div>
    </section>`;
  }
  function transform() {
    document.querySelectorAll('.is-photo').forEach(el=>el.style.transform=`translate(${x}px,${y}px) scale(${zoom})`);
  }
  function selectNode(el) {
    const node=el?.closest('[data-studio-node-id]');
    if(!node) return;
    const key=node.dataset.slot, shot=batch.items[Number(node.dataset.index)]||current();
    state.selection={studio:'image',spaceId:space(),nodeId:node.dataset.studioNodeId,role:key||'output',assetId:key?list(key)[0]:shot.id,locked:!!s.locks[key],aspect:key?s.ratio:shot.recipe.input.ratio,resolution:key?s.resolution:shot.recipe.input.resolution,prompt:key?s.prompt:shot.recipe.text};
  }
  function select(i) {
    active=(i+batch.items.length)%batch.items.length;
    previewIndex=current().recipe.order??active;
    resetView(mode==='grid'?'single':mode);
    persist();CS.render();
  }
  function setZoom(delta) {
    zoom=Math.max(1,Math.min(4,zoom+delta));
    if(zoom===1) x=y=0;
    CS.render();
  }
  async function roll() {
    const o=current(), r=o.recipe;
    if (r.input.charId==='snow'&&r.input.snow&&r.input.sample===1&&r.input.ratio==='2:3') {
      const img=path(o.version===0?'snow-red':'snow-source2');
      const found=o.versions.findIndex(v=>v.img===img);
      if(found>=0){o.version=found;resetView('compare');CS.render();return;}
      addVersion(o,img,'换色推演',{recipe:redRecipe(r)});return;
    }
    try {
      const src=frame(o).img;
      addVersion(o,await E.process(src,{light:o.versions.length%2?12:-12,contrast:.06}),'曝光候选');
    }catch{toast('请使用本地预览地址');}
  }
  const actions={
    fresh(title){
      persist();
      restoreSettings(blankDraft(title));
      trial=null;
      persist();CS.render();
      document.querySelector('#stPrompt')?.focus({preventScroll:true});
    },
    anchors(){
      const person=continuity.person(s);
      openDialog({title:'人脸基准 · '+person.name,wide:true,body:`<div class="pl-anchors">${continuity.identityRefs(person).map((x,i)=>`<figure><img ${CS.portrait.style(x)} src="${esc(x.img)}" alt=""><figcaption>${i?'辅助图':'身份主图'}</figcaption></figure>`).join('')}</div>`,foot:'<button class="btn btn-secondary" id="plCast">查看角色卡</button><button class="btn btn-primary" data-close-dialog>完成</button>',onMount(b,f){f.querySelector('#plCast').onclick=()=>{closeDialog();im.activeCharId=person.id;CS.desks.nav('character');};}});
    },
    rename(){const el=document.querySelector('#isTitle');el.focus();el.select();},
    undo:()=>rewind(before,after), redo:()=>rewind(after,before),
    clear(){const patch={supplements:[],styleId:null,refOrder:{}};for(const k in keys) if(!s.locks[k]) patch[keys[k]]=Array.isArray(s[keys[k]])?[]:null;if(!s.locks.char)patch.identity=null;change(patch);},
    shuffle(){const patch={};for(const k in keys) if(!s.locks[k]) {
      if(k==='char')patch.identity=null;
      if(k==='main')patch.mainRole='场景';
      const pool=catalog(k).filter(v=>!v.photoOnly&&!v.transient), v=pool[Math.floor(Math.random()*pool.length)].id;
      patch[keys[k]]=Array.isArray(s[keys[k]])?[v]:v;
    }change(patch);},
    inspect:()=>inspect(combinations(),previewFor(combinations())), details:()=>inspect(batch.items.map(item=>frame(item).recipe||item.recipe),active),
    suggest:suggestions,copy:()=>copyText(CS.composeImagePrompt().text),
    models(){state.settings.tab='models';CS.navigate('settings');},
    delta(){const delta=CS.delivery.delta(batch,combinations());if(delta)CS.delivery.changesDialog(delta);else shoot();},
    backfill:()=>CS.desks.nav('review'),trySet:continuity.matrixTest,preflight:()=>CS.desks.checkDialog(),generate:shoot,finish,repair,plan:plan.configure,style:styleDialog,lab:()=>lab.open('char'),
    package:()=>jobPack(combinations()),
    async board(){
      const images=continuity.audit(batch.items.filter(o=>o.picked)).valid.map(o=>frame(o).img);
      if(!images.length)return toast('尚未选片');
      try{download(await E.contact(images,Math.min(3,images.length)),s.title+'-联系表');}catch{toast('请通过本地预览打开');}
    },
    focus(){focus=!focus;CS.render();},
    plus:()=>setZoom(.25), minus:()=>setZoom(-.25),fit:()=>setZoom(-4),
    prev:()=>select(active-1),next:()=>select(active+1),
    all(){const value=!batch.items.every(item=>item.picked);batch.items.forEach(o=>o.picked=value);persist();CS.render();},
    keep(){current().picked=!current().picked;persist();CS.render();},
    case(){const items=continuity.audit(batch.items.filter(o=>o.picked)).valid; if(!items.length) return toast('尚未选片');makeCase(archive(s.title,items,'草稿','人像摄影',[items[0].recipe.input.stylePreset]));},
    save,history,reroll:roll,
    download:()=>download(frame(current()).img,`${s.title}-${pad(active)}-v${current().version+1}`)
  };
  CS.views['img-studio']=function(stage) {
    const scrollKeys=['.is-scroll','.is-strip','.is-grid','.ref-text','.ws-pool','.ws-tags','.ref-film'];
    const positions=scrollKeys.map(selector=>{
      const node=stage.querySelector(selector);return [selector,node?.scrollTop||0,node?.scrollLeft||0];
    });
    const empty=emptyDraft(), plans=combinations(), index=previewFor(plans);
    stage.className='stage no-scroll';
    stage.innerHTML=`<div class="is-studio page-canvas ${focus?'is-focus':''}">${editor()}${empty?CS.quickDesk.emptyStage(plans[index]):viewer()}<aside class="ws-side"></aside></div>`;
    const root=stage.firstElementChild;
    const get=q=>root.querySelector(q);
    CS.quickDesk.mount(root,plans,index,empty);
    if(get('#refFrame'))get('#refFrame').onchange=e=>{
      previewIndex=+e.target.value;
      const linked=empty?-1:batch.items.findIndex(o=>o.recipe.order===previewIndex);
      if(linked!==-1)select(linked);else CS.render();
    };
    if(get('[data-copy-recipe]'))get('[data-copy-recipe]').onclick=()=>copyText(combinations()[index]?.text||'');
    CS.reference.bind(root);
    if(get('[data-add-photo]'))get('[data-add-photo]').onclick=()=>get('[data-add-ref]').click();
    for(const [key,top,left] of positions){
      const el=get(key);if(el){el.scrollTop=top;el.scrollLeft=left;}
    }
    const strip=get('.is-strip'), selectedThumb=strip?.querySelector('.active');
    if(selectedThumb){
      const cell=selectedThumb.getBoundingClientRect(),track=strip.getBoundingClientRect();
      if(cell.left<track.left)strip.scrollLeft+=cell.left-track.left;
      else if(cell.right>track.right)strip.scrollLeft+=cell.right-track.right;
    }
    if(empty)state.selection=null;else selectNode(get('.is-photo')||get('.is-thumb.active [data-index]'));
    root.inert=running;
    root.onclick=e=>{
      selectNode(e.target);
      const b=e.target.closest('button');
      if(!b) return;
      const d=b.dataset;
      if(d.similar)return CS.reference.choose(d.similar,true);
      if(d.remove){
        const k=d.remove;
        if(!unlocked(k))return;
        if(k==='style')return change({styleId:null});
        if(k==='pose'||k==='costume')return CS.reference.apply(k,[]);
        return change({[keys[k]]:null,...(k==='char'?{identity:null,lockedPerson:null}:{})});
      }
      if(d.task)change({task:d.task,trialIndex:d.task==='series'?Math.min(1,s.scenes.length-1):0});
      if(d.slot || d.styleSlot!=null)return CS.quickDesk.toggle(d.slot||'style');
      if(d.act?.startsWith('lock-')) {const k=d.act.slice(5);change({locks:{...s.locks,[k]:!s.locks[k]}});}
      else if(d.act) actions[d.act]();
      if(d.mode){resetView(d.mode);CS.render();}
      if(d.ratio) change({ratio:d.ratio});
      if(d.index!=null) select(Number(d.index));
      if(d.pick!=null){const o=batch.items[Number(d.pick)];o.picked=!o.picked;persist();CS.render();}
    };
    for(const [selector,key] of Object.entries({stModel:'model',stRes:'resolution',stStyle:'stylePreset',stExpr:'expression'})){
      get('#'+selector).onchange=e=>change({[key]:e.target.value});
    }
    for(const [selector,key] of [['#stPrompt','prompt'],['#isTitle','title']]) {
      const el=get(selector);
      let recorded=false;
      el.onfocus=()=>recorded=false;
      el.oninput=()=>{
        if(!recorded){remember();recorded=true;get('[data-act="undo"]').disabled=false;get('[data-act="redo"]').disabled=true;}
        s[key]=el.value;
        if(key==='prompt'){
          const next=combinations()[index];
          const text=get('.ref-text');
          const pos=text.scrollTop;text.textContent=next.text;text.scrollTop=pos;
        }
        scheduleSave();
        if(key==='prompt')get('.is-create').outerHTML=instructions(combinations());
        if(get('#isState'))get('#isState').textContent=changed()?'配方已改 · 仍显示上批样片':'样片预览';
      };
      if (key==='title') el.onblur=()=>{s.title=el.value.trim()||'未命名作品';el.value=s.title;};
    }
    if(get('#isVersion'))get('#isVersion').onchange=e=>{current().version=e.target.selectedIndex;persist();CS.render();};
    if(get('#isCompare'))get('#isCompare').onchange=e=>{compareWith=e.target.value===''?null:Number(e.target.value);CS.render();};
    if(get('#isWipe'))get('#isWipe').oninput=e=>{split=Number(e.target.value);get('.is-image').style.setProperty('--split',split+'%');};
    const board=get('.is-image');
    if(board){
      transform();
      board.ondblclick=()=>setZoom(zoom===1?1:-4);
      board.onpointerdown=e=>{
        if(e.target.matches('input')||zoom===1) return;
        const startX=e.clientX-x,startY=e.clientY-y;
        board.setPointerCapture(e.pointerId);
        board.onpointermove=event=>{
          const dx=board.clientWidth*(zoom-1)/2,dy=board.clientHeight*(zoom-1)/2;
          x=Math.max(-dx,Math.min(dx,event.clientX-startX));y=Math.max(-dy,Math.min(dy,event.clientY-startY));transform();
        };
        board.onlostpointercapture=()=>board.onpointermove=null;
      };
    }
  };
  CS.imageSession={openQuick,syncReview,get batch(){return batch;}, get active(){return active;},get trial(){return readyTrial()?trial:null;},
    get busy(){return running;}, get history(){return takes;},
    choose(index){active=index;previewIndex=current()?.recipe.order??active;resetView();},current,frame,recipe,combinations,id,change,persist,select,archive,validate,
    checkTrial:readyTrial,reviewIndex,shoot,finish,jobPack,repair,addVersion,produce,actions,inspect,space,save,makeCase,toVideo,downloadOptions,bundle,
    showBatch(draft,items,idx=0){newBatch(draft,items,idx);},resetView};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&CS.quickDesk.panel&&state.route==='img-studio'&&state.desk==='generate'&&!document.querySelector('.backdrop.open')){CS.quickDesk.reset();CS.render();return;}
    if(emptyDraft()||(state.desk&&state.desk!=='generate')||running||state.route!=='img-studio'||state.activeEditor||document.querySelector('.backdrop.open')||e.target.closest('input,select,textarea')||e.metaKey||e.ctrlKey) return;
    if(e.key==='ArrowRight') actions.next();
    if(e.key==='ArrowLeft') actions.prev();
    if(e.key==='Escape'&&focus) actions.focus();
  });

})();
