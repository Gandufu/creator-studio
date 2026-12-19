(function () {

  'use strict';
  const {imageEngine:E,imageTools:T,imageSession:A,desks:D,esc,shell,state,optics}=CS;
  const {renderers,nav,btn,choices,input,file,split,src,sources,events,side,segment,field,line,pad}=D;
  const im=state.image,s=im.studio,refresh=()=>CS.render();
  const heading=(title,actions)=>`<h2>${title}</h2><span class="is-space"></span>${actions}`;
  const lab=CS.imageLab;
  function use(key,id,extra={}){
    if(CS.series.returnTitle)return CS.series.bring(key,id,extra);
    CS.photos.use(key,id,extra);
  }
  CS.useCharacter = c=>use('char',c.id);

  const rig={action:'站立',yaw:0,lift:0,markers:{},points:null,pass:'白模',src:null,selected:'lw',flag:'',snapshots:[]};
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
      src:photo||null,auto:!!photo,selected:'lw',flag:'',pass:item?.pass||'白模',snapshots:structuredClone(item?.snapshots||[])});
    CS.navigate('img-pose');
  }};
  CS.views['img-pose']=stage=>{
    stage.className='stage no-scroll';stage.innerHTML='<div class="dt-work" data-view="pose"></div>';
    const root=stage.firstChild;

    split(root,heading(`<input id="poseName" class="input" maxlength="52" aria-label="白模名称" placeholder="白模名称" value="${esc(rig.title||'')}">`,btn('snapshot','记录机位')+btn('use',CS.series.returnTitle?'保存并带回':'存入并用')+btn('savePose','保存白模',true)),
    segment('基础动作',`<div class="dt-row">${['站立','平举','疾跑','攀登'].map(k=>btn(k,k,rig.action===k&&!rig.points)).join('')}</div>`)+
    segment('照片提取',`${rig.src?`<img class="dt-src" src="${esc(rig.src)}" alt="">`:''}<div class="dt-row">${btn('photo',rig.src?'更换照片':'选择照片')}${rig.src?btn('detect','重新提取'):''}</div><p class="dt-hint" id="poseHint">${esc(rig.flag)}</p>`),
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
    root.querySelectorAll('[data-channel]').forEach(el=>el.onclick=()=>{rig.pass=el.dataset.channel;refresh();});
    const handlers={
      photo(){CS.pick.photo('提取姿势',img=>CS.poseRig.start(null,img));},
      savePose(){handlers.use(false)},
      async detect(){
        const photo=rig.src;
        const saveButtons=[...root.querySelectorAll('[data-do="use"],[data-do="savePose"]')];
        saveButtons.forEach(el=>el.disabled=true);
        q('poseHint').textContent='正在本地识别…';
        try{
          const pts=await optics.detect(photo);
          if(photo!==rig.src||!root.isConnected)return;
          if(!pts){q('poseHint').textContent='没有识别到姿势，请换图或手动调整。';return;}
          const uncertain=Object.values(pts).filter(p=>p[3]===0).length;
          rig.points=pts;rig.original=structuredClone(pts);rig.yaw=rig.pitch=0;rig.snapshots=[];
          rig.flag=uncertain?`已定位 ${13-uncertain} 处 · ${uncertain} 处需校正`:'已定位 13 处关节';
          refresh();
        }catch{q('poseHint').textContent='本地检测器不可用，可手动调整。';}finally{saveButtons.forEach(el=>el.disabled=false);}
      },
      download:()=>T.download(q('dsRig').src,'人台-'+rig.yaw+'-'+rig.pass),
      reset(){rig.yaw=rig.pitch=0;refresh();},resetPose(){rig.points=structuredClone(rig.original||null);refresh();},
      snapshot(){rig.snapshots=rig.snapshots.filter(otherAngle);rig.snapshots.push({yaw:rig.yaw,pitch:rig.pitch,files:shotFiles(),points:structuredClone(rig.points)});refresh();},
      use(apply=true){
        const files=[...shotFiles(),...rig.snapshots.filter(otherAngle).flatMap(v=>v.files)];
        const id=rig.id||T.id(),view=cameraLabel(rig);
        const item={id,poseAsset:true,editable:true,name:rig.title?.trim()||(rig.original?'照片校正':rig.action)+' · '+view,body:'全身',action:rig.action,views:[...new Set(files.map(f=>f.view))],variants:channels,files,thumb:files[0].img,rig:structuredClone(rig.points),yaw:rig.yaw,pitch:rig.pitch,original:structuredClone(rig.original||null),snapshots:structuredClone([...rig.snapshots.filter(otherAngle),{yaw:rig.yaw,pitch:rig.pitch,files:files.slice(0,3),points:rig.points}]),origin:rig.original?'照片校正':'手动创作',source:'白模创作',prompt:'按选中机位与姿势确定人体空间关系。'};
        CS.poses.store(item);
        if(apply)use('pose',id,{poseVariant:rig.pass,poseView:view});
      }
    };
    for(const k of ['站立','平举','疾跑','攀登'])handlers[k]=()=>{Object.assign(rig,{action:k,src:null,points:null,original:null,flag:'',snapshots:[]});refresh();};
    for(const n of [0,-45,90,180])handlers['yaw'+n]=()=>{rig.yaw=n;refresh();};
    rig.snapshots.forEach((v,i)=>handlers['pos'+i]=()=>{rig.yaw=v.yaw;rig.pitch=v.pitch||0;rig.points=structuredClone(v.points);refresh();});
    events(root,handlers);
    if(rig.auto){rig.auto=false;handlers.detect();}
  };
  CS.materialUse=use;

})();
