(function () {

  'use strict';
  const {imageEngine:E,imageLab:lab,state,esc,shell}=CS;
  const im=state.image,s=im.studio;
  const modes={one:'单图',candidates:'候选',matrix:'组合',series:'系列'};
  const sceneTypes=['人物','单品','空景'];
  const templates=[
    ['定场','人物','山脊大全景，人物在右下角，占画面高度六分之一。',''],
    ['行进','人物','侧向全身，左脚踏高，脚底接触岩面。','ref-climb'],
    ['定妆','人物','半身回望，眼睛先转向身后，衣领接住侧逆光。','ref-p1'],
    ['细节','单品','胸袋拉链微距，水珠沿面料褶皱分布。无手、无脸。',''],
    ['侧颜','人物','侧脸特写，抬头看向山谷，碎发被晨光照亮。','ref-p2'],
    ['收束','空景','无人山谷，薄雾延伸到远山，上方留白。','']
  ];
  const defaults=()=>({
    task:'series',styleId:'tone0',styleMix:32,trialIndex:2,variants:3,
    scenes:templates.map(([name,type,note,pose],i)=>({name,type,note,pose,look:'',base:'',sample:i})),
    prompt:'雨后日出，山脊间薄雾流动。保留冷灰色山影和金色轮廓光，暗部仍有细节。'
  });
  const field=(arr,value)=>arr.map(([v,t])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`).join('');
  const optionList=items=>items.map(item=>[item.id,item.name]);
  const getStyle=draft=>im.styles.find(x=>x.id===draft.styleId);
  const option=(k,arr,v)=>`<select class="select" data-col="${k}" aria-label="${k}">${field(arr,v)}</select>`;
  const dialogButton=(name,title,primary)=>`<button class="btn btn-${primary?'primary':'secondary'}" id="${name}">${title}</button>`;
  const cancel='<button class="btn btn-secondary" data-close-dialog>取消</button>';
  const C=CS.continuity;
  function build(draft,recipe){
    const {scenes, ...input}=draft;
    const looks=draft.costumeIds.length?draft.costumeIds:[null];
    const poses=draft.poseIds.length?draft.poseIds:[null];
    const make=(c,p,scene,i)=>{
      const d={...input};
      if(scene){
        if(scene.type!=='人物'){d.charId=null;d.identity=null;d.lockedPerson=null;p=null;d.expression='';}
        if(scene.type==='空景')c=null;
        if(scene.type==='单品')d.mainId=null;
        if(scene.base&&scene.type!=='空景'&&(!scene.role||['场景','构图'].includes(scene.role))){
          d.mainId=scene.base;d.mainRole=scene.role||'构图';
        }
        if(scene.type==='空景'&&d.mainRole==='构图')d.mainId=null;
        d.prompt=[scene.override?'':d.prompt,scene.note].filter(Boolean).join('\n');
        d.shotName=scene.name;d.shotType=scene.type;d.sample=scene.sample;d.snow=!!scene.snow;
      }
      const r=recipe(d,c,p);
      if(d.task==='candidates')r.textVariant=['中性曝光，按原图色调','高调柔光，略提亮暗部','低调侧光，压低高光','加强明暗反差，保护皮肤质感'][i];
      r.name=scene?.name|| (d.task==='candidates'?`候选 ${i+1}`:r.refs.filter(x=>['pose','costume'].includes(x.key)).map(x=>x.name).join(' · ')||'自由创作');
      r.type=scene?.type||(d.charId?'人物':c?'单品':p?'白模':'空景');
      r.order=i;
      if(scene?.source)r.caseSource=structuredClone(scene.source);
      if(scene?.base&&['光影','取色','质感','笔触','空间层次'].includes(scene.role)){
        const material=im.refs.portrait.find(t=>t.id===scene.base);
        if(material)r.refs.push({key:'style',id:material.id,img:material.thumb,name:material.name,source:material.sourceUrl,purpose:scene.role,rule:`仅取${scene.role}，排除原图人物、服装与构图。`});
      }
      const style=getStyle(d);
      if(style){
        r.style=structuredClone(style);
        r.refs.push(...C.styleRefs(style));
      }
      r.refs=C.mergeRefs([...r.refs,...CS.reference.additions(d)]);
      if(draft.refOrder?.[i]){
        const order=draft.refOrder[i];
        const position=x=>{const n=order.indexOf(x.key+'|'+x.name);return n<0?order.length:n;};
        r.refs.sort((a,b)=>position(a)-position(b));
      }
      r.directive=C.directive(r);
      r.text=CS.reference.compose(r);
      return r;
    };
    if(draft.task==='series')return scenes.map((scene,i)=>make(scene.look||looks[0],scene.pose==='auto'?poses[0]:scene.pose||null,scene,i));
    if(draft.task==='candidates')return Array.from({length:draft.variants},(_,i)=>make(looks[0],poses[0],null,i));
    if(draft.task==='matrix')return looks.flatMap((c,x)=>poses.map((p,y)=>make(c,p,null,x*poses.length+y)));
    return [make(looks[0],poses[0],null,0)];
  }
  function configure(){
    const d=structuredClone(s);
    shell.openDialog({title:'出图计划',wide:true,body:'',foot:`${cancel}${dialogButton('planApply','应用计划',true)}`,onMount(b,f){
      function draw(){
        const rows=d.scenes;
        const plans=CS.imageTools.plan(d);
        b.innerHTML=`<div class="pl-head">${lab.tabs('plan',Object.entries(modes),d.task)}<span class="is-space"></span><b>${plans.length} 张</b></div>`+
          (d.task==='series'?`<div class="pl-grid pl-label"><span>试拍</span><span>镜头 / 要求</span><span>画面</span><span>服装</span><span>姿势</span><span></span></div>`+
          rows.map((r,i)=>`<div class="pl-grid" data-row="${i}">
            <label><input type="radio" name="master" aria-label="试拍第 ${i+1} 镜" ${d.trialIndex===i?'checked':''}> ${i+1}</label>
            <div><input class="input" aria-label="镜头名" data-col="name" value="${esc(r.name)}"><textarea class="textarea" rows="2" aria-label="镜头要求" data-col="note">${esc(r.note)}</textarea></div>
            ${option('type',sceneTypes.map(t=>[t,t]),r.type)}
            ${r.type!=='空景'?option('look',[['','沿用首款'],...optionList(im.refs.costume.filter(x=>!x.photoOnly))],r.look):'<span>—</span>'}
            ${r.type==='人物'?option('pose',[['','不指定'],['auto','沿用首个'],...optionList(im.refs.pose.filter(x=>!x.photoOnly))],r.pose):'<span>—</span>'}
            <div><button data-up title="上移" ${i?'':'disabled'}>↑</button><button data-remove title="移除" ${rows.length===1?'disabled':''}>×</button></div>
          </div>`).join('')+`<button class="btn btn-secondary" id="plAdd" ${rows.length>=20?'disabled':''}>＋ 加镜头</button>`:
          `${d.task==='candidates'?`<label>候选数量　${option('variants',[2,3,4].map(n=>[n,n+' 张']),d.variants)}</label>`:''}
            <p class="pl-note">${{one:'按首个服装和姿势生成一张。清空参考后可直接输入描述。',matrix:'每一款衣服分别匹配每个姿势，同款多视图只计一次。',candidates:'沿用同一组参考，分别比较曝光与色彩方案。'}[d.task]}</p>
            ${plans.map((r,i)=>`<div class="pl-summary"><input type="radio" name="master" aria-label="先试第 ${i+1} 张" ${d.trialIndex===i?'checked':''}>${r.refs.map(ref=>`<img src="${esc(ref.img)}" alt="">`).join('')}<span>${esc(r.name)}</span></div>`).join('')}`);
        b.querySelectorAll('[data-plan]').forEach(btn=>btn.onclick=()=>{d.task=btn.dataset.plan;d.trialIndex=d.task==='series'?Math.min(2,rows.length-1):0;draw();});
        b.querySelectorAll('[name=master]').forEach((el,i)=>el.onchange=()=>d.trialIndex=i);
        b.querySelectorAll('[data-row]').forEach((row,i)=>{
          const r=rows[i];
          row.querySelectorAll('[data-col]').forEach(el=>{
            el.oninput=()=>{r[el.dataset.col]=el.value;};
            if(el.dataset.col==='type')el.onchange=()=>{r.type=el.value;draw();};
          });
          function adjust(fn){
            const anchor=rows[d.trialIndex],ordering=new Map(rows.map((row,n)=>[row,d.refOrder?.[n]]));
            fn();d.refOrder={};rows.forEach((r,n)=>{if(ordering.has(r))d.refOrder[n]=ordering.get(r);});
            d.trialIndex=Math.max(0,rows.indexOf(anchor));draw();
          }
          row.querySelector('[data-remove]').onclick=()=>adjust(()=>rows.splice(i,1));
          row.querySelector('[data-up]').onclick=()=>adjust(()=>rows.splice(i-1,2,rows[i],rows[i-1]));
        });
        const add=b.querySelector('#plAdd');
        if(add)add.onclick=()=>{rows.push({name:'镜头 '+(rows.length+1),type:'人物',note:'',base:'',pose:'auto',look:''});draw();b.scrollTop=b.scrollHeight;};
        const count=b.querySelector('[data-col="variants"]');
        if(count)count.onchange=()=>{d.variants=+count.value;d.trialIndex=0;draw();};
      }
      draw();
      f.querySelector('#planApply').onclick=()=>{
        if(d.task==='series'&&d.scenes.some(v=>!v.name.trim()))return shell.toast('请填写镜头名');
        shell.closeDialog();CS.imageTools.change(d);
      };
    }});
  }
  async function render(r,base,step=0,override=null) {
    const d=r.input, refs=r.refs;
    const get=key=>refs.find(v=>v.key===key);
    const jacket=im.refs.costume.find(t=>t.id===get('costume')?.id);
    let src=base;
    if(!d.snow&&d.task==='series'&&Number.isInteger(d.sample)&&get('char')?.id!=='char-valkyrie'&&get('char')?.id!=='char-qingyao'){
      src=E.path('shot'+d.sample);
      if(d.sample===2)src=E.path(d.costumeIds[0]==='ref-ivory'?'ivory':'hero');
    }
    if(r.type==='空景')src=get('main')?.img||E.path(/雨|夜|街|霓虹/.test(d.prompt)?'series5':/图书|书屋|室内/.test(d.prompt)?'series7':'shot5');
    if(r.type==='单品')src=jacket?.files?.find(f=>f.role==='细节')?.img||get('costume')?.img||E.path('shot3');
    if(r.type==='白模')src=get('pose')?.img||E.path('ref8');
    if(r.type==='人物'&&get('char')?.id!=='char-linwan'&&get('char')?.img)src=get('char').img;
    if(get('main')?.img?.startsWith('data:')&&r.type==='人物'&&d.mainRole!=='构图')src=get('main').img;
    if(!refs.some(v=>v.key!=='style')&&/雪|汉服|木窗/.test(d.prompt))src=E.path('snow-shot3');
    if(d.task==='one'&&!refs.some(v=>v.key!=='style')){
      if(/人像|人物|女孩|肖像/.test(d.prompt))src=E.path('cast4');
      if(/衣服|外套|风衣/.test(d.prompt))src=E.path('wear4');
    }
    if(d.snow&&d.task==='series'&&(d.charId==='snow'||!d.charId)&&Number.isInteger(d.sample)&&d.shotType===(d.sample===3?'单品':d.sample===5?'空景':'人物')){
      src=d.sample<2?E.path('snow-source'+(d.sample+1)):E.path('snow-shot'+(d.sample-2));
      if(d.shotType==='单品'&&jacket?.id!=='snow-dress')src=get('costume')?.img||src;
      if(d.shotType==='空景'&&d.mainId!=='snow-room')src=get('main')?.img||src;
    }else if(d.charId==='snow')src=get('char').img;
    if(d.charId==='snow'&&d.task==='matrix'&&d.poseIds[0]==='snow-down')src=E.path('snow-source1');
    if(d.charId==='snow'&&d.task==='matrix'&&d.poseIds[0]!=='snow-down')src=E.path('snow-source2');
    if(jacket?.robe===1&&d.charId==='snow'&&d.sample===1)src=E.path('snow-red');
    if(jacket?.tryOn&&d.charId==='snow'&&((d.sample===1&&jacket.sourceImage===E.path('snow-source2'))||(d.sample===0&&jacket.sourceImage===E.path('snow-source1'))))src=jacket.tryOn;
    if(C.canTry(d))src=await C.renderLook(d);
    if(override)src=override;
    const options={ratio:d.ratio};
    if(r.style)Object.assign(options,C.settings(r.style,C.gradeOf(r.style,d.styleMix)));
    if(!r.style?.grade&&/夜景|夜晚|夜色|蓝调/.test(d.prompt))Object.assign(options,{tone:lab.styleSeed(1).swatches,amount:.72,light:-22});
    if(!r.style?.grade&&d.stylePreset==='国风工笔')Object.assign(options,{tone:lab.styleSeed(2).swatches,amount:.56,light:18,texture:15});
    if(!r.style?.grade&&d.stylePreset==='商业棚拍')Object.assign(options,{light:15,contrast:.12});
    if(d.task==='candidates')Object.assign(options,{light:[0,14,-12,3][r.order],contrast:[0,-.08,.1,.24][r.order]});
    if(jacket?.tint&&r.type==='人物'&&d.charId!=='snow')options.hue=jacket.tint;
    if(d.charId==='snow'&&src.endsWith('snow-source2.jpg')&&jacket?.tint){
      const base=await E.load(src);
      const mask=E.canvas(base.width,base.height),g=mask.getContext('2d');
      g.scale(mask.width,mask.height);g.beginPath();g.moveTo(.16,.7);g.lineTo(.48,.47);g.lineTo(.69,.45);g.lineTo(.84,.55);g.lineTo(.95,.99);g.lineTo(.37,.96);g.fill();
      src=await E.process(src,{hue:jacket.tint,mask});
    }
    if(C.canTry(d)&&d.ratio==='2:3'&&!options.light&&!options.amount&&!options.contrast&&!options.texture) return src;
    if(location.protocol==='file:'&&!src.startsWith('data:'))return src;
    return await E.process(src,options);
  }
  function sheet(c) {
    const rows=c.media.map((v,i)=>({role:v.role||'构图',source:{caseId:c.id,imageIndex:i+1,url:c.sourceUrl,original:v.promptOverride||(v.inherit===false?'':c.promptOriginal),translation:v.promptZh||(v.inherit===false||v.promptOverride?'':c.promptZh),custom:v.custom||'',role:v.role||'构图'},name:v.label||`镜头 ${i+1}`,type:'人物',note:v.custom||v.promptZh||v.promptOverride||'',override:!!(v.custom||v.promptOverride||v.promptZh||v.inherit===false),pose:'',snow:c.id==='snow-post',sample:i,look:'',base:`${c.id}-${i}`}));
    if(!CS.imageTools.unlocked('main'))return;
    rows.forEach((r,i)=>{
      if(!im.refs.portrait.some(x=>x.id===r.base))im.refs.portrait.unshift({transient:true,id:r.base,sourceUrl:c.sourceUrl,name:c.title+' · '+(i+1),type:'案例',mood:c.category,thumb:c.media[i].img,prompt:r.note});
    });
    shell.closeDialog();
    CS.imageTools.change({task:'series',scenes:rows,trialIndex:0,title:c.title,mainRole:'构图',prompt:c.promptZh||c.promptOriginal,refOrder:{}});
    CS.navigate('img-studio');configure();
  }
  CS.imagePlan={defaults,modes,configure,build,render,sheet};

})();
