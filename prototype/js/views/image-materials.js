(function () {

  'use strict';
  const {imageEngine:E,imageTools:T,imageSession:A,desks:D,esc,shell,state,optics}=CS;
  const {renderers,nav,btn,choices,input,file,split,src,sources,events,side,segment,field,line,pad}=D;
  const im=state.image,s=im.studio,refresh=()=>CS.render();
  const heading=(title,actions)=>`<h2>${title}</h2><span class="is-space"></span>${actions}`;
  const lab=CS.imageLab;
  const asset=n=>E.path(n);
  const snow=()=>im.characters.find(x=>x.id==='snow');
  const preset=(c,i)=>c.id==='snow'?asset('study'+i):null;
  const base=[5,7,6,0];
  let chosen=7,filter=0,compare=false,lastCard;
  function revision(c,i){
    const stack=c.plateHistory[i];
    return stack?.[c.plateVersion[i]??stack.length-1];
  }
  function pushPlate(c,n,img,origin){
    const stack=c.plateHistory[n]||=[];
    stack.push({img,origin});c.plateVersion[n]=stack.length-1;c.slices[n]=img;
    c.admitted[n]=false;
    if(base.includes(n))c.baseAccepted=false;
    T.persist();
  }
  function use(key,id,extra={}){
    if(CS.series.returnTitle)return CS.series.bring(key,id,extra);
    const apply=()=>{
      if(s.locks[key]&&s[({char:'charId',pose:'poseIds',costume:'costumeIds'})[key]]!==id)s.locks[key]=false;
      if(s.locks[key]&&key==='char'&&s.charId===id){T.change({identity:null,lockedPerson:CS.continuity.snapshot(id)});}
      else T.setSlot(key,id,false,extra);
      T.persist();CS.navigate('img-studio','generate');
    };
    if(s.locks[key]&&!(key==='char'&&s.charId===id)){
      shell.openDialog({title:'替换已锁定参考',body:'当前配方将使用新参考，已生成的图片保持原样。',foot:`<button class="btn btn-secondary" data-close-dialog>取消</button>${btn('replace','替换并用',true)}`,onMount(b,f){events(f,{replace:()=>{shell.closeDialog();apply();}});}});
    }else apply();
  }
  CS.views['img-card']=stage=>{
    stage.className='stage no-scroll';
    stage.innerHTML='<div class="dt-work" data-view="character"></div>';
    const root=stage.firstChild;
    const c=im.characters.find(x=>x.id===im.activeCharId)||snow();
    if(lastCard!==c.id){
      lastCard=c.id;
      const mainSlot=Object.keys(c.slices||{}).find(n=>c.slices[n]===c.approvedRefs?.[0]?.img);
      chosen=Number(mainSlot??(c.slices?.[5]?5:Object.keys(c.slices||{})[0]??5));
      filter=0;compare=false;
    }
    if(c.id==='char-linwan'&&!c.slices){
      const files=['face0','face1','face2','face3','detail0','ref0','ref2','ref1','detail1','detail2','ref3',...Array.from({length:8},(_,i)=>'face'+(4+i)),...Array.from({length:8},(_,i)=>'detail'+(4+i)),'face12','face13','face14','face15','detail3'];
      c.slices=Object.fromEntries(files.map((file,i)=>[i,asset(file)]));
    }
    c.slices||={5:c.avatar};c.admitted||={};c.plateHistory||={};c.plateVersion||={};
    const labels=['fullBody','face','expressions','details','hair'].flatMap(key=>c.groups[key]);
    const categories=['全部','全身','脸部','神态','细节','发型'];
    const group=i=>i<5?1:i<10?2:i<19?3:i<27?4:5;
    const caption=i=>categories[group(i)]+' · '+labels[i];
    for(const [k,img] of Object.entries(c.slices))c.plateHistory[k]||=[{img,origin:c.anchors?.includes(img)?'原帖':c===snow()?'推演':'参考'}];
    if(c===snow()&&!c.initialPlates){
      for(const n of base)if(!c.slices[n])pushPlate(c,n,preset(c,n),'推演');
      c.initialPlates=true;
    }
    const fixed=s.locks.char&&s.charId===c.id?s.lockedPerson:null;
    const pending=fixed&&JSON.stringify(fixed)!==JSON.stringify(CS.continuity.snapshot(c.id,s.identity));
    const stageRef=c.anchors||[c.avatar],stack=c.plateHistory[chosen]||[],v=revision(c,chosen);
    const main=c.approvedRefs||stageRef.map((img,i)=>({img,label:'原始参考 '+(i+1)}));
    const link=v?.sourceUrl||(c.anchors?.includes(v?.img)?c.sourceUrl:null);
    const origin=CS.characters.posts().find(p=>p.sourceUrl===c.sourceUrl);
    const missing=labels.filter((_,i)=>!c.slices[i]).length;
    split(root,heading(esc(c.name),file('导入单格')+btn('exportCard','导出角色卡')+btn('seriesCard','新建组图')+btn('use',CS.series.returnTitle?'加入组图':'用于生成',true)),
      (origin?segment('X 原帖',`<div class="card-originals">${origin.media.map((m,i)=>`<button data-original-photo="${i}"><img alt="${esc(m.label)}" src="${esc(m.img)}"></button>`).join('')}</div><a class="origin-url" href="${esc(origin.sourceUrl)}" rel="noreferrer" target="_blank">${esc(origin.title)} · @yueliangji62497 ↗</a>`):'')+
      segment('角色档案',im.characters.map((p,i)=>side(p.cover||p.avatar,p.name,`${Object.keys(p.slices||{}).length||1} / 32 格`,p===c,`data-person="${i}"`)).join(''))+
      segment('身份参考',`<div class="dt-pair">${main.map(x=>`<figure><img src="${esc(x.img)}" alt=""><figcaption>${esc(x.label)}</figcaption></figure>`).join('')}</div>${btn('original','恢复原参考')}`)+
      segment('身份设置',`<label><input id="stripOutfitChk" type="checkbox" ${c.stripNativeOutfit?'checked':''}> 换装时忽略原穿搭</label>`),
      `<div class="dt-casthead"><b>基础定妆</b>${btn('rename','改名')}<small>${32-missing} / 32 格</small><span class="is-space"></span>${btn('export','导出整板')}</div>
      <div class="dt-four">${base.map(i=>`<button data-plate="${i}" aria-pressed="${i===chosen}">${c.slices[i]?`<img src="${c.slices[i]}" alt="">`:'<i>＋</i>'}<span>${esc(caption(i))}</span></button>`).join('')}</div>
      <div class="dt-tabs">${categories.map((t,i)=>`<button data-cat="${i}" aria-pressed="${i===filter}">${t}</button>`).join('')}</div>
      <div class="dt-plates">${labels.map((label,i)=>!filter||filter===group(i)?`<button data-plate="${i}" aria-pressed="${i===chosen}">${c.slices[i]?`<img src="${c.slices[i]}" alt="">`:preset(c,i)?`<img class="dt-pending" src="${preset(c,i)}" alt="未采纳推演">`:'<i>＋</i>'}<span>${pad(i)} ${esc(label)}</span></button>`:'').join('')}</div>`,
      segment('切片检查',`${link?`<a class="origin-url" href="${esc(link)}" rel="noreferrer" target="_blank">查看原帖 ↗</a>`:''}<div class="dt-title">${esc(caption(chosen))}<small>${v?`${v.origin} · v${stack.indexOf(v)+1}`:preset(c,chosen)?'待补 · 推演预览':'待补'}</small></div><div class="dt-portrait ${compare?'duo':''}">${compare?`<img src="${esc(stageRef[0])}" alt="">`:''}${v?`<img src="${v.img}" alt="">`:preset(c,chosen)?`<img src="${preset(c,chosen)}" alt="待补推演">`:'待补切片'}</div>
      <div class="dt-row">${btn('compare',compare?'单图':'对照原片',false,!v)}${btn('ref','设为参考',false,!v)}${btn('cover','设封面',false,!v||(c.cover||c.avatar)===v.img)}</div>${c===snow()?btn('take','补拍',false,c.anchors?.includes(v?.img)):''}
      ${stack.length>1?`<div class="pm-chips">${stack.map((entry,i)=>`<button data-plate-rev="${i}" aria-pressed="${entry===v}">v${i+1} · ${esc(entry.origin)}</button>`).join('')}</div>`:''}`)+
      segment('基础定妆',line('正面 / 斜侧 / 侧面 / 全身',c.baseAccepted?'已确认':'待确认')+
      `<div class="dt-row">${btn('accept',c.baseAccepted?'已确认':'确认四格',!c.baseAccepted,c.baseAccepted||base.some(i=>!c.slices[i]))}${btn('expand','补齐余格',!!c.baseAccepted,!c.baseAccepted||!missing||c!==snow())}</div>`)+
      segment('固定特征',`<textarea id="dtTraits" class="textarea" rows="3">${esc(c.fixedTraits.join('\n'))}</textarea>${btn('traits','保存特征')}`));
    root.querySelectorAll('[data-original-photo]').forEach(el=>el.onclick=()=>{
      const m=origin.media[+el.dataset.originalPhoto];
      const index=Object.keys(c.slices).find(n=>c.slices[n]===m.img);
      if(index!=null){chosen=+index;filter=0;refresh();return}
      shell.openDialog({title:m.label,body:`<img class="is-full" alt="" src="${esc(m.img)}">`,foot:btn('place','放入此格',true),onMount(b,f){events(f,{place(){pushPlate(c,chosen,m.img,'原帖');c.plateHistory[chosen].at(-1).sourceUrl=origin.sourceUrl;shell.closeDialog();T.persist();refresh()}})}});
    });
    root.querySelectorAll('[data-person]').forEach(el=>el.onclick=()=>{im.activeCharId=im.characters[+el.dataset.person].id;chosen=5;filter=0;refresh();});
    root.querySelectorAll('[data-plate]').forEach(el=>el.onclick=()=>{const y=root.querySelector('section').scrollTop;chosen=+el.dataset.plate;refresh();document.querySelector('.dt-body section').scrollTop=y;});
    root.querySelectorAll('[data-cat]').forEach(el=>el.onclick=()=>{filter=+el.dataset.cat;refresh();});
    root.querySelector('#dsFile').onchange=async e=>{
      try{pushPlate(c,chosen,await T.readPhoto(e.target.files[0]),'用户导入');refresh();}catch{shell.toast('切片文件无法读取');}
    };
    root.querySelector('#stripOutfitChk').onchange=e=>{c.stripNativeOutfit=e.target.checked;T.persist();};
    if(stack.length>1)root.querySelectorAll('[data-plate-rev]').forEach(el=>el.onclick=()=>{c.plateVersion[chosen]=+el.dataset.plateRev;c.slices[chosen]=revision(c,chosen).img;if(base.includes(chosen))c.baseAccepted=false;T.persist();refresh();});
    events(root,{
      rename(){
        shell.openDialog({title:'角色名称',body:`<input class="input" id="rcEditName" maxlength="64" value="${esc(c.name)}">`,
          foot:'<button class="btn btn-secondary" data-close-dialog>取消</button>'+btn('renameSave','保存',true),
          onMount(body,foot){events(foot,{renameSave(){const name=body.querySelector('input').value.trim();if(!name)return shell.toast('填写角色名称');c.name=name;shell.closeDialog();T.persist();refresh()}})}});
      },
      seriesCard:()=>CS.series.fromCharacter(c),exportCard:()=>CS.characters.download(c),original(){delete c.approvedRefs;T.persist();refresh();},
      use(){
        if(CS.series.returnTitle||!pending)return use('char',c.id);
        shell.openDialog({title:'更新本次身份基准',body:'新参考只用于接下来的试拍，已存作品保持原样。',foot:'<button class="btn btn-secondary" data-close-dialog>取消</button>'+btn('adopt','确认更新',true),onMount(b,f){
          events(f,{adopt(){shell.closeDialog();use('char',c.id);}});
        }});
      },
      cover(){c.cover=v.img;T.persist();refresh();},
      compare(){compare=!compare;refresh();},traits(){c.fixedTraits=root.querySelector('#dtTraits').value.split('\n').filter(Boolean);T.persist();shell.toast('已更新身份特征');},
      accept(){c.baseAccepted=true;T.persist();refresh();},
      expand(){for(let i=0;i<32;i++)if(!c.slices[i])pushPlate(c,i,preset(c,i),'推演');filter=0;refresh();},
      async take(){const img=preset(c,chosen);pushPlate(c,chosen,v?.img===img?await E.process(img,{light:8}):img,'推演');refresh();},
      ref(){
        shell.openDialog({title:'选择身份参考',body:`<div class="dt-pair"><img src="${esc(main[0].img)}" alt=""><img src="${v.img}" alt=""></div><p>将${esc(v.origin)}切片「${esc(caption(chosen))}」用于后续人物镜头。</p>`,foot:`<button class="btn btn-secondary" data-close-dialog>取消</button>${btn('assist','用作辅助')}${btn('primary','设为主图',true)}`,onMount(b,f){
          const update=primary=>{
            const entry={img:v.img,label:caption(chosen)+' · '+v.origin,sourceUrl:link};
            c.approvedRefs=primary?[entry,...main.filter(x=>x.img!==entry.img).slice(0,1)]:main[0].img===v.img?[entry]:[main[0],entry];
            shell.closeDialog();T.persist();refresh();
          };
          events(f,{assist:()=>update(false),primary:()=>update(true)});
        }});
      },
      async export(){T.download(await E.contact(Object.values(c.slices),Math.min(8,Math.ceil(Math.sqrt(Object.keys(c.slices).length)))),c.name+'-角色设定');}
    });
  };

  const rig={action:'站立',yaw:0,lift:0,markers:{},points:null,pass:'白模',src:src('source2'),selected:'lw',flag:'',snapshots:[]};
  const jointNames={head:'头部',neck:'颈部',ls:'右肩',le:'右肘',lw:'右腕',lh:'右髋',lk:'右膝',la:'右踝',rs:'左肩',re:'左肘',rw:'左腕',rh:'左髋',rk:'左膝',ra:'左踝'};
  const channels=['白模','骨架','深度'];
  const cameraLabel=p=>p.yaw+'°'+(p.pitch?' · '+(p.pitch>0?'俯视':'仰视')+Math.abs(p.pitch)+'°':'');
  const otherAngle=p=>cameraLabel(p)!==cameraLabel(rig);
  function shotFiles(){
    return channels.map(role=>({role,view:cameraLabel(rig),img:E.figure(rig.action,rig.yaw,rig.lift,role,720,rig.points,null,rig.pitch)}));
  }
  CS.poseRig={start(item,photo){
    shell.closeDialog();
    Object.assign(rig,{id:item?.editable?item.id:null,title:item?.editable?item.name:'',action:item?.action||'站立',
      yaw:item?.yaw??0,pitch:item?.pitch??0,lift:0,points:structuredClone(item?.rig||null),original:structuredClone(item?.original||null),
      src:photo||item?.photo||src('source2'),selected:'lw',flag:'',pass:item?.pass||'白模',snapshots:structuredClone(item?.snapshots||[])});
    CS.navigate('img-pose');
  }};
  CS.views['img-pose']=stage=>{
    stage.className='stage no-scroll';stage.innerHTML='<div class="dt-work" data-view="pose"></div>';
    const root=stage.firstChild;
    const sources=CS.characters.posts().flatMap(p=>p.media.map(m=>m.img));
    split(root,heading(`<input id="poseName" class="input" maxlength="52" aria-label="白模名称" placeholder="白模名称" value="${esc(rig.title||'')}">`,btn('snapshot','记录机位')+btn('use',CS.series.returnTitle?'保存并带回':'存入并用')+btn('savePose','保存白模',true)),
    segment('姿态来源',`<img class="dt-src" src="${rig.src}" alt=""><div class="dt-row">${file('换照片')}${btn('detect','提取姿态',true)}</div><p class="dt-hint" id="poseHint">${esc(rig.flag)}</p>`)+
    segment('基础动作',`<div class="dt-row">${['站立','平举','疾跑','攀登'].map(k=>btn(k,k,rig.action===k&&!rig.points)).join('')}</div>`)+
    segment('X 原帖',CS.characters.sourceWall(rig.src)),
    `<div class="dt-stagebar">${lab.tabs('channel',channels.map(t=>[t,t]),rig.pass)}<span class="is-space"></span>${btn('download','下载通道')}</div>
    <div class="dt-rig"><div><img id="dsRig" alt="三维人台"><div id="dsPins"></div></div></div>
    <div class="dt-row dt-cameras">${[0,-45,90,180].map((n,i)=>btn('yaw'+n,['正面','斜侧','侧面','背面'][i])).join('')}${btn('reset','复位')}</div>`,
    segment('相机',input('dsYaw','水平机位',rig.yaw,-180,180,'°')+input('dsPitch','俯仰角',rig.pitch,-60,60,'°'))+
    segment('骨骼校正',`<div id="dsJoint" class="pm-chips">${Object.entries(jointNames).map(([id,name])=>`<button data-joint="${id}">${name}</button>`).join('')}</div>`+'<div id="dsAxis"></div>'+btn('resetPose','恢复动作'))+
    segment('机位记录',`<div class="dt-row">${rig.snapshots.map((v,i)=>btn('pos'+i,cameraLabel(v))).join('')||'尚未记录'}</div><p class="dt-hint">每个机位含白模、骨架和深度图。</p>`),'dt-posed');
    const q=k=>root.querySelector('#'+k);
    function paint(size=650){
      const m={};
      q('dsRig').src=E.figure(rig.action,rig.yaw,rig.lift,rig.pass,size,rig.points,m,rig.pitch);
      rig.markers=m;
      q('dsPins').innerHTML=Object.entries(m).map(([k,{xy}])=>`<button data-pin="${k}" aria-pressed="${k===rig.selected}" class="${rig.points?.[k]?.[3]===0?'uncertain':''}" title="${jointNames[k]}" style="left:${xy[0]/size*100}%;top:${xy[1]/size*100}%"></button>`).join('');
    }
    function clonePose(){
      rig.points??={};for(const [k,x] of Object.entries(rig.markers))rig.points[k]??=x.p.slice();
    }
    function updateConfidence(){
      if(!rig.original)return;
      const uncertain=Object.values(rig.points).filter(p=>p[3]===0).length;
      rig.flag=uncertain?`已定位 ${13-uncertain} 处 · ${uncertain} 处需校正`:'13 处关节已确认';
      q('poseHint').textContent=rig.flag;
    }
    function axes(){
      const p=rig.markers[rig.selected].p;
      root.querySelectorAll('[data-joint]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.joint===rig.selected));
      q('dsAxis').innerHTML=['水平 X','垂直 Y','纵深 Z'].map((name,i)=>input('axis'+i,name,Math.round(p[i]),i===1?0:-96,i===1?196:96)).join('');
      q('dsAxis').querySelectorAll('input').forEach((el,i)=>{
        el.oninput=()=>{clonePose();rig.points[rig.selected][i]=+el.value;rig.points[rig.selected][3]=1;updateConfidence();el.parentElement.querySelector('output').textContent=el.value;paint(350);};
        el.onchange=()=>paint();
      });
    }
    paint();axes();updateConfidence();
    q('dsPins').onpointerdown=e=>{
      if(!e.target.dataset.pin)return;
      rig.selected=e.target.dataset.pin;clonePose();paint();axes();
      const surface=q('dsPins'),rect=surface.getBoundingClientRect(),start=rig.points[rig.selected].slice();
      surface.setPointerCapture(e.pointerId);
      surface.onpointermove=ev=>{
        const dx=(ev.clientX-e.clientX)*219/rect.width,dy=(ev.clientY-e.clientY)*219/rect.height,a=rig.yaw*Math.PI/180;
        const b=rig.pitch*Math.PI/180,dz=dy*Math.sin(b);
        rig.points[rig.selected]=[start[0]+dx*Math.cos(a)-dz*Math.sin(a),start[1]+dy*Math.cos(b),start[2]+dx*Math.sin(a)+dz*Math.cos(a),1];updateConfidence();paint(340);axes();
      };
      surface.onlostpointercapture=()=>{surface.onpointermove=null;paint();};
    };
    q('poseName').oninput=e=>rig.title=e.target.value;
    root.querySelectorAll('[data-joint]').forEach(el=>el.onclick=()=>{rig.selected=el.dataset.joint;paint();axes()});
    q('dsYaw').oninput=e=>{rig.yaw=+e.target.value;paint(360);};q('dsYaw').onchange=()=>paint();
    q('dsPitch').oninput=e=>{rig.pitch=+e.target.value;paint(360)};q('dsPitch').onchange=()=>paint();
    const source=img=>{rig.src=img;rig.flag='';rig.points=null;rig.original=null;rig.snapshots=[];refresh();};
    q('dsFile').onchange=async e=>{try{source(await T.readPhoto(e.target.files[0]));}catch{shell.toast('图片读取失败');}};
    root.querySelectorAll('[data-sourcepic]').forEach(el=>el.onclick=()=>source(sources[+el.dataset.sourcepic]));
    root.querySelectorAll('[data-channel]').forEach(el=>el.onclick=()=>{rig.pass=el.dataset.channel;refresh();});
    const handlers={
      savePose(){handlers.use(false)},
      async detect(){
        const photo=rig.src;
        q('poseHint').textContent='正在本地识别…';
        try{
          const pts=await optics.detect(photo);
          if(photo!==rig.src||!root.isConnected)return;
          if(!pts){q('poseHint').textContent='没有识别到姿势，请换图或手动调整。';return;}
          const uncertain=Object.values(pts).filter(p=>p[3]===0).length;
          rig.points=pts;rig.original=structuredClone(pts);rig.yaw=rig.pitch=0;rig.snapshots=[];
          rig.flag=uncertain?`已定位 ${13-uncertain} 处 · ${uncertain} 处需校正`:'已定位 13 处关节';
          refresh();
        }catch{q('poseHint').textContent='本地检测器不可用，可手动调整。';}
      },
      download:()=>T.download(q('dsRig').src,'人台-'+rig.yaw+'-'+rig.pass),
      reset(){rig.yaw=rig.pitch=0;refresh();},resetPose(){rig.points=structuredClone(rig.original||null);refresh();},
      snapshot(){rig.snapshots=rig.snapshots.filter(otherAngle);rig.snapshots.push({yaw:rig.yaw,pitch:rig.pitch,files:shotFiles(),points:structuredClone(rig.points)});refresh();},
      use(apply=true){
        const files=[...shotFiles(),...rig.snapshots.filter(otherAngle).flatMap(v=>v.files)];
        const id=rig.id||T.id(),view=cameraLabel(rig);
        const item={id,poseAsset:true,editable:true,name:rig.title?.trim()||(rig.original?'照片校正':rig.action)+' · '+view,body:'全身',action:rig.action,views:[...new Set(files.map(f=>f.view))],variants:channels,files,thumb:files[0].img,rig:structuredClone(rig.points),yaw:rig.yaw,pitch:rig.pitch,photo:rig.src,original:structuredClone(rig.original||null),snapshots:structuredClone([...rig.snapshots.filter(otherAngle),{yaw:rig.yaw,pitch:rig.pitch,files:files.slice(0,3),points:rig.points}]),origin:rig.original?'照片校正':'手动创作',source:'白模创作',prompt:'按选中机位与姿势确定人体空间关系。'};
        CS.poses.store(item);
        if(apply)use('pose',id,{poseVariant:rig.pass,poseView:view});
      }
    };
    for(const k of ['站立','平举','疾跑','攀登'])handlers[k]=()=>{Object.assign(rig,{action:k,points:null,original:null,flag:'',snapshots:[]});refresh();};
    for(const n of [0,-45,90,180])handlers['yaw'+n]=()=>{rig.yaw=n;refresh();};
    rig.snapshots.forEach((v,i)=>handlers['pos'+i]=()=>{rig.yaw=v.yaw;rig.pitch=v.pitch||0;rig.points=structuredClone(v.points);refresh();});
    events(root,handlers);
  };
  CS.materialUse=use;

})();
