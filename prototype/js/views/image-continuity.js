(function () {

  'use strict';
  const {state,esc,shell,imageEngine:E}=CS, im=state.image;
  const copy=structuredClone;
  const clean=t=>String(t||'').trim().replace(/[。；]+$/,'');
  const charById=id=>im.characters.find(c=>c.id===id);
  function originalRefs(c){
    const source=c.anchors?.length?c.anchors:[c.avatar];
    // The original snow post lists the wider shot before the profile.
    const order=c.id==='snow'&&source[0]===E.path('snow-source1')?[1,0]:[0,1];
    return order.filter(n=>source[n]).map(n=>{
      const img=source[n];
      const entry=Object.values(c.plateHistory||{}).flat().find(v=>v.img===img);
      const sourceUrl=entry?.sourceUrl||((!entry||entry.origin==='原帖')?c.sourceUrl:undefined);
      return {img,label:c.name,sourceUrl};
    });
  }
  const identityRefs=c=>c.approvedRefs?.length?c.approvedRefs:originalRefs(c);
  function snapshot(id,manual=null){
    const c=charById(id);
    if(!c)return null;
    const record={id,name:c.name,avatar:c.avatar,fixedTraits:[...c.fixedTraits],stripNativeOutfit:c.stripNativeOutfit,sourceUrl:c.sourceUrl};
    if(CS.actor){record.fixedTraits=CS.actor.characteristics(c);Object.assign(record,CS.actor.setting(c))}
    if(manual?.id===id){
      Object.assign(record,copy(manual));
      record.approvedRefs=copy(identityRefs(manual));
    }else record.approvedRefs=copy(identityRefs(c));
    record.avatar=record.approvedRefs[0].img;
    return record;
  }
  function setup(draft){
    const fixed=draft.lockedPerson;
    if(!draft.locks?.char||!draft.charId)draft.lockedPerson=null;
    else if(fixed?.id!==draft.charId)draft.lockedPerson=snapshot(draft.charId,draft.identity);
  }
  function person(draft){
    const value=draft.locks?.char&&draft.lockedPerson?.id===draft.charId?draft.lockedPerson:snapshot(draft.charId,draft.identity);
    if(value?.id==='snow'&&value.name==='雪落窗前 · 青衣')return {...value,name:charById('snow')?.name||'雪宁'};
    return value;
  }
  function refs(c,pose,costume){
    if(!c)return [];
    const rule=['锁定脸型、五官间距、发际线、发色与年龄感，保持自然肤质',...c.fixedTraits.map(clean).map(x=>x.replace('仅用原帖两图确认脸型与五官，','')),c.look?.text,c.stripNativeOutfit?'肖像仅作身份参考，忽略原有穿搭、姿态和背景':''].filter(Boolean).join('。')+'。';
    const picks=identityRefs(c);
    return picks.slice(0,2).map((v,i)=>({key:'char',id:c.id,img:v.img,crop:CS.portrait.region(v),portraitRole:i?'auxiliary':'primary',name:c.name,rule:i?'只补充角度、轮廓与发型。身份以主参考为准。':rule,source:v.sourceUrl}));
  }
  const baseGrade=()=>({mix:0,light:0,contrast:0,texture:0});
  function gradeOf(style,mix){
    const value=Number(mix??style?.grade?.mix??0);
    const roles=new Set(style?.files.map(f=>f.role)||[]);
    return {...baseGrade(),contrast:roles.has('光影')?Math.round(value*.2):0,texture:roles.has('质感')||roles.has('颗粒')?Math.round(value*.3):0,...(style?.grade||{}),mix:value};
  }
  function settings(style,grade){
    const roles=new Set(style?.files.map(f=>f.role)||[]);
    return {tone:style?.swatches,amount:roles.has('取色')?grade.mix/100:0,light:grade.light,contrast:grade.contrast/100,texture:grade.texture};
  }
  function styleRefs(style){
    return (style?.files||[]).map((v,i)=>({key:'style',id:style.id+'-'+i,img:v.img,name:style.name,rule:`仅参考${v.role}，排除主体与文字。`,purpose:v.role,source:v.sourceUrl||style.sourceUrl}));
  }
  function directive(r){
    const d=r.input;
    return [d.prompt,r.textVariant,r.style?`${clean(r.style.name)}。${clean(r.style.prompt)}。只借用指定视觉特征，不继承人物和商品。`:'',
      [d.stylePreset==='自由发挥'?'':d.stylePreset,d.charId?d.expression:'',d.ratio,d.resolution].filter(Boolean).join(' · '),r.correction].filter(Boolean).join('\n');
  }
  function mergeRefs(refs){
    const result=[];
    for(const item of refs){
      const prior=result.find(x=>x.img===item.img&&JSON.stringify(x.crop||null)===JSON.stringify(item.crop||null));
      if(!prior){result.push({...item,roles:[item.key],parts:[item]});continue;}
      prior.parts.push(item);prior.roles.push(item.key);
      if(item.key==='char')Object.assign(prior,item);
      prior.rule=prior.parts.map(v=>v.rule).join(' ');
    }
    return result;
  }
  function replace(r,key,values){
    const parts=r.refs.flatMap(x=>x.parts||[x]),i=parts.findIndex(v=>v.key===key);
    const next=parts.filter(v=>v.key!==key);
    next.splice(i<0?next.length:i,0,...values);
    r.refs=mergeRefs(next);
  }
  const styles=['mix','light','contrast','texture'];
  const styleSame=(a,b)=>a&&b&&styles.every(k=>a[k]===b[k]);
  const snowPoses=['snow-down','snow-side','snow-stand'];
  function addSamples(){
    if(!im.refs.pose.some(r=>r.id==='snow-stand')){
      im.refs.pose.push({id:'snow-stand',name:'背身起立',body:'全身',action:'站立',views:['背面'],variants:['参考图'],thumb:E.path('snow-shot2'),prompt:'背向镜头站在窗前，重心在左腿。',source:'推演'});
    }
    if(!im.refs.costume.some(r=>r.id==='snow-red-robe')){
      const files=['正面','侧面','背面'].map((role,i)=>({img:E.path('robe'+(3+i)),role}));
      im.refs.costume.push({id:'snow-red-robe',name:'绛红 · 轻纱披帛',category:'中国历代·宋',style:'国风',color:'绛红',garment:'汉服',robe:1,thumb:files[0].img,files,prompt:'保留交领与披帛，丝绸改为绛红色，保持领缘和绒边。',source:'推演',rights:'待核对'});
    }
  }
  function matrixTest(){
    const s=im.studio;
    if(s.locks.char&&s.charId!=='snow'||s.locks.costume||s.locks.pose||s.locks.main)return shell.toast('先解锁与试衣冲突的参考');
    CS.imageTools.change({task:'matrix',trialIndex:0,title:'雪落窗前 · 双色试衣',charId:'snow',identity:null,mainId:'snow-room',mainRole:'场景',ratio:'2:3',poseIds:[...snowPoses],costumeIds:['snow-dress','snow-red-robe'],poseVariant:'参考图',poseView:'原机位',refOrder:{},styleId:'snow-light',styleMix:0,stylePreset:'写实电影',prompt:'同一窗前，保持人物、姿势、光线与构图，只改变衣料色彩。',locks:{...s.locks,char:true}});
  }
  // Art-directed holdouts are registered only for the three supplied compositions.
  function protectProps(ctx,source){
    const shapes=source.endsWith('snow-source1.jpg')?
      [[[.575,.52],[1,.52],[1,.82],[.59,.82],[.575,.74]],
       [[0,.65],[.3,.65],[.34,.76],[.37,.79],[.31,.89],[0,.89]],
       [[.29,.73],[.58,.68],[.65,.78],[.34,.835]]]:
      source.endsWith('snow-source2.jpg')?
      [[[.44,.428],[.67,.448],[.757,.492],[.69,.521],[.592,.619],[.463,.667],[.29,.636],[.36,.57]],
       [[.795,.67],[.906,.589],[1,.61],[1,.897],[.785,.86]],
       [[0,.672],[.254,.705],[.298,.762],[.219,.92],[0,.92]]]:
      source.endsWith('snow-shot2.jpg')?
      [[[.32,.314],[.687,.360],[.75,.458],[.626,.451],[.33,.40]]]:[];
    if(!shapes.length)return;
    ctx.save();
    ctx.globalCompositeOperation='destination-out';
    ctx.fillStyle='#000';ctx.filter='blur(2px)';
    for(const area of shapes){
      ctx.beginPath();
      for(const [x,y] of area)ctx.lineTo(x*ctx.canvas.width,y*ctx.canvas.height);
      ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  const masks=new Map();
  async function fabric(source,color,opacity=.84){
    if(!masks.has(source)){
      if(masks.size>=4)masks.delete(masks.keys().next().value);
      masks.set(source,CS.optics.segment(source).then(mask=>{if(mask)protectProps(mask.getContext('2d'),source);return mask;}).catch(e=>{masks.delete(source);throw e;}));
    }
    const mask=await masks.get(source);
    if(!mask)throw Error('没有识别到衣物，请到服装制作修正蒙版');
    const img=await E.load(source),c=E.canvas(img.width,img.height),g=c.getContext('2d');
    g.drawImage(img,0,0);
    const m=mask.getContext('2d').getImageData(0,0,c.width,c.height).data,d=g.getImageData(0,0,c.width,c.height);
    const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    const top=source.endsWith('snow-source1.jpg')?.555:source.endsWith('snow-source2.jpg')?.412:.25;
    for(let i=Math.ceil(c.height*top)*c.width*4;i<d.data.length;i+=4){
      if(!m[i+3])continue;
      const y=.299*d.data[i]+.587*d.data[i+1]+.114*d.data[i+2];
      const strength=opacity*m[i+3]/255*Math.min(1,(255-y)/105,y/42);
      for(let j=0;j<3;j++)d.data[i+j]+=(rgb[j]*y/126-d.data[i+j])*strength;
    }
    g.putImageData(d,0,0);
    return c.toDataURL();
  }
  const proofSource=pose=>E.path(['snow-source1','snow-source2','snow-shot2'][snowPoses.indexOf(pose)]);
  function canTry(d){
    return d.charId==='snow'&&snowPoses.includes(d.poseIds[0])&&d.task==='matrix'&&['snow-dress','snow-red-robe'].includes(d.costumeIds[0]);
  }
  async function renderLook(d){
    const source=proofSource(d.poseIds[0]);
    return d.costumeIds[0]==='snow-dress'?source:fabric(source,'#86263f');
  }
  function audit(items){
    const seen=new Map(),duplicates=new Map(),valid=[],pending=[];
    for(const item of items){
      const v=item.versions[item.version];
      if(v.pending){pending.push(item);continue;}
      if(seen.has(v.img)){duplicates.set(item,seen.get(v.img));continue;}
      valid.push(item);seen.set(v.img,item);
    }
    return {valid,duplicates,pending};
  }

  async function applyLook(style,variant){
    const {imageSession:A,imageTools:T,desks:D}=CS;
    const batch=A.batch,items=batch.items;
    const grade=gradeOf(style,variant.mix);
    const signature=JSON.stringify([style.swatches,grade]);
    const rows=items.map((o,i)=>{
      const v=A.frame(o),r=v.recipe||o.recipe;
      const ok=v.review?.result==='通过',same=v.pending||v.toneKey===signature;
      const base=v.gradeBase??o.version;
      return {o,v,r,i,base,same,ok,apply:!same&&!ok};
    });
    shell.openDialog({title:'批量调色 · '+style.name,wide:true,body:`<div class="cc-import"><div class="dt-line">同一底片重复调色，沿用调色前版本。<span>仅本地处理 · 不调用模型</span></div>${rows.map(row=>`<label>
      <input data-grade="${row.i}" type="checkbox" ${row.apply?'checked':''} ${row.same?'disabled':''}><img src="${esc(row.v.img)}" alt=""><b>${D.pad(row.r.order)} · ${esc(row.r.name)}</b><span>底片 v${row.base+1}</span><small>${row.v.pending?'待回传':row.same?'已应用':row.ok?'已通过 · 默认保留':'新建调色版本'}</small></label>`).join('')}</div>`,
      foot:`<span class="is-space" id="ccTotal"></span><button class="btn btn-secondary" data-close-dialog>取消</button>${D.btn('grade','应用调色',true)}`,
      onMount(body,foot){
        const total=foot.querySelector('#ccTotal'),button=foot.querySelector('[data-do="grade"]');
        const summary=()=>{
          const n=rows.filter(row=>row.apply).length;
          total.textContent=`处理 ${n} 张 · 保留 ${items.length-n} 张`;button.disabled=!n;
        };
        body.querySelectorAll('[data-grade]').forEach(box=>box.onchange=()=>{rows[+box.dataset.grade].apply=box.checked;summary();});
        summary();
        button.onclick=async()=>{
          const queue=rows.filter(row=>row.apply);
          button.disabled=true;body.inert=true;
          try{
            const versions=[];
            for(const row of queue){
              if(!button.isConnected||!document.querySelector('#dialogBackdrop.open')||batch!==A.batch)return;
              total.textContent=`调色中 · ${versions.length+1} / ${queue.length}`;
              const base=row.o.versions[row.base],img=await E.process(base.img,settings(style,grade));
              if(img===row.v.img)continue;
              const recipe=copy(row.r);
              recipe.input.styleId=style.id;recipe.input.styleMix=grade.mix;recipe.style=copy(style);
              replace(recipe,'style',styleRefs(style));
              recipe.directive=directive(recipe);
              D.compile(recipe);
              versions.push([row,{img,gradeBase:row.base,toneKey:signature,origin:'本地调色',recipe,parent:row.o.version}]);
            }
            if(!button.isConnected||!document.querySelector('#dialogBackdrop.open')||batch!==A.batch)return;
            if(!versions.length){shell.toast('所选画面没有变化');return;}
            for(const [row,version] of versions){
              row.o.versions.push(version);row.o.version=row.o.versions.length-1;
            }
            shell.closeDialog();A.choose(versions[0][0].i);await T.persist();D.nav('review');shell.toast(`已新增 ${versions.length} 个调色版本`);
          }catch{shell.toast('调色中断，原版本已保留');}
          finally{body.inert=false;summary();}
        };
      }});
  }


  CS.continuity={identityRefs,originalRefs,applyLook,protectProps,snapshot,setup,person,refs,styleRefs,gradeOf,baseGrade,settings,styleSame,directive,mergeRefs,replace,addSamples,matrixTest,canTry,renderLook,audit};

})();
