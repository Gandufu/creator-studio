(function () {

  'use strict';
  const {desks:D,state,imageSession:A,esc,imageEngine:E,imageTools:T,imageLab:lab,shell,optics}=CS,im=state.image,s=im.studio;
  const {segment,side,btn,field,input,choices,line,events,file,nav,renderers,src,split}=D;
  const draw=()=>CS.render();
  const closet={src:src('source2'),side:0,color:'#56797c',mask:null,mode:'garment',width:5,opacity:72,erase:false,wear:0};
  const cuts=['正面','侧面','背面','细节'];
  function collection(n){
    return cuts.map((role,i)=>({role,img:i===3?src('ref4'):E.path('robe'+(n*3+i)),inferred:true}));
  }
  function setStatus(root,message){
    const el=root.querySelector('#dsProgress');if(el)el.textContent=message;
  }
  const top=(name,tail)=>`<h2>${name}</h2><span class="is-space"></span>${tail}`;
  CS.startWardrobe=()=>{
    Object.assign(closet,{src:src('source2'),side:0,color:'#56797c',mask:null,prev:null,mode:'garment',wear:0,name:'',erase:false});
    CS.navigate('img-wardrobe');
  };
  CS.views['img-wardrobe']=stage=>{
    stage.className='stage no-scroll';stage.innerHTML='<div class="dt-work" data-view="wardrobe"></div>';
    const root=stage.firstChild;
    const sources=CS.characters.posts().flatMap(p=>p.media.map(m=>({img:m.img,title:p.title,link:p.sourceUrl})));
    const w=closet;
    const files=collection(w.wear);
    const current=files[w.side];
    const image=w.mode==='garment'?current.img:w.src;
    split(root,top('服装制作',file('导入照片')+btn('use',CS.series.returnTitle?'保存并带回':'存入并用')+btn('save','保存服装',true)),
      segment('照片取材',`<img class="dt-src" src="${esc(w.src)}" alt="">`+
      `<div class="dt-row">${btn('mask','提取服装',true)}${btn('clear','清除蒙版')}</div><p id="dsProgress">${w.mask?'衣物区域已提取，可继续修边。':''}</p>`)+
      segment('同款多视图',[0,1].map(i=>side(collection(i)[0].img,i?'绛红 · 披帛':'青瓷 · 披帛','立体推演 · 3 视角',i===w.wear&&w.mode==='garment',`data-wear="${i}"`)).join(''))+
      segment('X 原帖',CS.characters.sourceWall(w.src)),
      `<div class="dt-stagebar">${lab.tabs('wearmode',[['garment','款式'],['mask','修蒙版'],['piece','透明底'],['try','试色']],w.mode)}<span class="is-space"></span>${btn('download','下载本图')}</div>
      <div class="dt-fabric ${w.mode==='piece'?'alpha':''}"><div><img src="${esc(image)}" id="dsFabric" alt=""><canvas id="dsPaint"></canvas></div></div>
      ${w.mode==='garment'?`<div class="dt-films">${files.map((v,i)=>`<button data-angle="${i}" aria-pressed="${w.side===i&&w.mode==='garment'}"><img src="${v.img}" alt="">${v.role}</button>`).join('')}</div>`:'<div class="dt-row dt-cameras">'+btn('original','查看原图')+'</div>'}`,
      segment('配色试样',`<div class="dt-fcolors">${['#56797c','#7f2938','#454765','#d5bd97','#355043'].map((v,i)=>`<button data-color="${v}" title="${['青瓷','绛红','黛蓝','浅金','松绿'][i]}" style="background:${v}" aria-pressed="${w.color===v}"></button>`).join('')}<input aria-label="自定色" type="color" id="dsColor" value="${w.color}"></div>`+
      input('dsOpacity','染色强度',w.opacity,0,100,'%')+btn('try','原片试色',true))+
      segment('修边',lab.tabs('paint',[['add','增加'],['remove','擦除']],w.erase?'remove':'add')+input('dsWidth','笔刷',w.width,1,24,'%')+`<div class="dt-row">${btn('undo','撤销',false,!w.prev)}${btn('isolate','保留主体',false,!w.mask)}${btn('piece','提取预览')}</div>`)+
      segment('存档',field('款式名',`<input id="dsName" class="input" value="${esc(w.name||'雪落窗前 · 披帛')}">`)+line('来源',w.mode==='garment'?'AI 推演':'本地处理')+line('当前配色',['mask','piece'].includes(w.mode)?'原色':w.color.toUpperCase())),'dt-posed');
    const q=k=>root.querySelector('#'+k),img=q('dsFabric'),mask=q('dsPaint');
    let ticket=0,task=null;
    function ensureMask(){
      if(!w.mask)w.mask=E.canvas(img.naturalWidth,img.naturalHeight);
      return w.mask;
    }
    async function preview(){
      const t=++ticket;
      if(w.mode==='garment')return;
      const original=await E.load(w.src);
      if(!root.isConnected||t!==ticket)return;
      const area=w.mask;
      if(w.mode==='mask'){
        mask.width=original.width;mask.height=original.height;
        if(area){const g=mask.getContext('2d');g.drawImage(area,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#358bff';g.fillRect(0,0,mask.width,mask.height);}
        return;
      }
      if(!area)return;
      const c=E.canvas(original.width,original.height),g=c.getContext('2d');
      g.drawImage(original,0,0);
      if(w.mode==='piece'){g.globalCompositeOperation='destination-in';g.drawImage(area,0,0);}
      else{
        // Protect bright props only in the dye preview. The cutout keeps the complete editable mask.
        const dye=E.canvas(c.width,c.height).getContext('2d');
        dye.drawImage(area,0,0);CS.continuity.protectProps(dye,w.src);
        const d=g.getImageData(0,0,c.width,c.height),m=dye.getImageData(0,0,c.width,c.height).data;
        const target=[1,3,5].map(i=>parseInt(w.color.slice(i,i+2),16));
        for(let i=0;i<d.data.length;i+=4){
          if(!m[i+3])continue;
          const y=.3*d.data[i]+.59*d.data[i+1]+.11*d.data[i+2];
          const strength=m[i+3]/255*w.opacity/100*Math.min(1,(255-y)/48);
          for(let k=0;k<3;k++)d.data[i+k]+=(target[k]*y/114-d.data[i+k])*strength;
        }
        g.putImageData(d,0,0);
      }
      img.src=w.mode==='piece'?(cropCutout(c)||c.toDataURL()):c.toDataURL();
    }
    const refresh=()=>{task=preview().catch(()=>setStatus(root,'处理失败，请检查图片'));};
    refresh();
    async function change(mode){
      if(['try','piece'].includes(mode)&&!w.mask)return extract(mode);
      w.mode=mode;draw();
    }
    async function extract(next){
      const source=w.src;
      setStatus(root,'正在本地分割衣物…');
      try{
        const layer=await optics.segment(source);
        if(!root.isConnected||w.src!==source)return;
        if(!layer)return setStatus(root,'未找到衣物，可手动绘制蒙版。');
        w.mask=layer;w.prev=null;w.mode=next;draw();
      }catch{setStatus(root,'分割不可用，可手动绘制蒙版。');}
    }
    const choose=(source,title='新款式')=>{Object.assign(w,{src:source,name:title,mask:null,prev:null,mode:'mask'});draw();};
    q('dsFile').onchange=async e=>{try{choose(await T.readPhoto(e.target.files[0]));}catch{shell.toast('图片读取失败');}};
    q('dsPaint').hidden=w.mode!=='mask';
    q('dsName').oninput=e=>w.name=e.target.value;
    q('dsWidth').oninput=e=>w.width=+e.target.value;
    q('dsOpacity').oninput=e=>{w.opacity=+e.target.value;if(w.mode==='try')refresh();};
    q('dsColor').onchange=e=>{w.color=e.target.value;change('try');};
    root.querySelectorAll('[data-color]').forEach(el=>el.onclick=()=>{w.color=el.dataset.color;change('try');});
    root.querySelectorAll('[data-sourcepic]').forEach(el=>el.onclick=()=>{const v=sources[+el.dataset.sourcepic];choose(v.img,v.title+' · 服装');});
    root.querySelectorAll('[data-wear]').forEach(el=>el.onclick=()=>{w.wear=+el.dataset.wear;w.name=(w.wear?'绛红':'青瓷')+' · 披帛';w.color=w.wear?'#7f2938':'#56797c';change('garment');});
    root.querySelectorAll('[data-angle]').forEach(el=>el.onclick=()=>{w.side=+el.dataset.angle;change('garment');});
    root.querySelectorAll('[data-wearmode]').forEach(el=>el.onclick=()=>change(el.dataset.wearmode));
    root.querySelectorAll('[data-paint]').forEach(el=>el.onclick=()=>{w.erase=el.dataset.paint==='remove';change('mask');});
    mask.onpointerdown=e=>{
      const r=mask.getBoundingClientRect(),c=ensureMask(),g=c.getContext('2d');
      w.prev=g.getImageData(0,0,c.width,c.height);root.querySelector('[data-do=undo]').disabled=false;
      const pt=ev=>[(ev.clientX-r.left)*c.width/r.width,(ev.clientY-r.top)*c.height/r.height];
      g.lineWidth=c.width*w.width/100;g.lineCap='round';g.globalCompositeOperation=w.erase?'destination-out':'source-over';
      g.beginPath();g.moveTo(...pt(e));mask.setPointerCapture(e.pointerId);root.querySelector('[data-do=isolate]').disabled=false;
      mask.onpointermove=ev=>{g.lineTo(...pt(ev));g.stroke();refresh();};
      mask.onpointermove(e);mask.onlostpointercapture=()=>mask.onpointermove=null;
    };
    // Keep the largest connected garment region only on request. Preserve the editable mask for undo.
    function isolate(){
      if(!w.mask)return;
      const {width,height}=w.mask,ctx=w.mask.getContext('2d');
      const pixels=ctx.getImageData(0,0,width,height),data=pixels.data;
      const count=width*height,queue=new Uint32Array(count),seen=new Uint8Array(count);
      let head=0,tail=0,start=0,size=0;
      function visit(i){
        if(!seen[i]&&data[i*4+3]){
          seen[i]=1;
          queue[tail++]=i;
        }
      }
      for(let i=0;i<count;i++){
        if(seen[i]||!data[i*4+3])continue;
        const begin=tail;
        visit(i);
        while(head<tail){
          const n=queue[head++],x=n%width;
          if(x)visit(n-1);
          if(x<width-1)visit(n+1);
          if(n>=width)visit(n-width);
          if(n+width<count)visit(n+width);
        }
        if(tail-begin>size){start=begin;size=tail-begin;}
      }
      if(size===tail)return shell.toast('没有分离的碎片');
      w.prev=ctx.getImageData(0,0,width,height);
      for(let i=0;i<tail;i++)if(i<start||i>=start+size)data[4*queue[i]+3]=0;
      ctx.putImageData(pixels,0,0);
      change('piece');
    }
    function cropCutout(c){
      const {width,height}=c;
      const pixels=c.getContext('2d').getImageData(0,0,width,height).data;
      let left=width,top=height,right=-1,bottom=-1;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        if(pixels[4*(y*width+x)+3]===0)continue;
        left=Math.min(left,x);top=Math.min(top,y);
        right=Math.max(right,x);bottom=Math.max(bottom,y);
      }
      if(right<left)return null;
      const out=E.canvas(right-left+1,bottom-top+1);
      out.getContext('2d').drawImage(c,-left,-top);
      return out.toDataURL();
    }
    async function save(apply){
      await task;
      const fromPhoto=w.mode!=='garment';
      if(fromPhoto&&!w.mask)return shell.toast('请先提取或绘制服装区域');
      const id=T.id(),name=w.name||'雪落窗前 · 披帛';
      let thumb=files[0].img;
      if(fromPhoto){
        const c=E.canvas(w.mask.width,w.mask.height),g=c.getContext('2d');
        g.drawImage(await E.load(w.mode==='try'?img.src:w.src),0,0);g.globalCompositeOperation='destination-in';g.drawImage(w.mask,0,0);
        thumb=cropCutout(c);
        if(!thumb)return shell.toast('服装区域为空');
        files.splice(0,files.length,{img:thumb,role:'已提取'});
      }
      im.refs.costume.unshift({id,name,files,thumb,style:fromPhoto?'':'国风',category:fromPhoto?'未分类':'中国历代·宋',garment:fromPhoto?'服装':'披帛',color:fromPhoto&&w.mode!=='try'?'原色':w.color,source:fromPhoto?'衣物分割':'推演',sourceUrl:fromPhoto?sources.find(x=>x.img===w.src)?.link:null,rights:'待核对',prompt:fromPhoto?'保持原款剪裁、图案与材质。':`保持交领、披帛与绒边，主色 ${w.color}。`,tryOn:w.mode==='try'?img.src:null,sourceImage:fromPhoto?w.src:null,robe:w.mode==='garment'?w.wear:null});
      if(apply)CS.materialUse('costume',id);else CS.wardrobes.saved(name);
    }
    events(root,{isolate,
      original:()=>shell.openDialog({title:'来源照片',wide:true,body:`<img class="is-full" alt="" src="${esc(w.src)}">`}),
      mask:()=>extract('mask'),piece:()=>change('piece'),try:()=>change('try'),save:()=>save(false),use:()=>save(true),
      undo(){if(w.prev){w.mask.getContext('2d').putImageData(w.prev,0,0);w.prev=null;change('mask');}},
      clear(){w.mask=null;w.prev=null;change('mask');},
      async download(){await task;T.download(w.mode==='mask'&&w.mask?w.mask.toDataURL():img.src,(w.name||'服装')+'-'+({piece:'透明底',mask:'蒙版',try:'试色',garment:current.role})[w.mode]);}
    });
  };
  const C=CS.continuity;
  const variant=(t,value)=>({style:t.id,direction:t.prompt,name:'',...C.gradeOf(t,value)});
  renderers.style=root=>{
    const styles=im.gradingSession||={selection:1,variants:[variant(im.styles[0],0),variant(im.styles.find(t=>t.id==='tone1')||im.styles[0],56)]};
    const o=A.current(),v=A.frame(o);
    const raw=o.versions[v.gradeBase??o.version].img;
    const {variants,selection}=styles,current=variants[selection];
    const style=v=>im.styles.find(t=>t.id===v.style)||im.styles[0];
    const t=style(current);
    const options=A.batch.items.map((o,i)=>[i,D.pad(o.recipe.order??i)+' · '+o.recipe.name]);
    split(root,top('风格实验',btn('new','新建风格')+btn('export','导出对照')+btn('batch','批量调色')+btn('use','用于生成',true)),
      segment('风格库',im.styles.map((ref,i)=>side(ref.files[0].img,ref.name,ref.files.map(x=>x.role).join(' · '),t.id===ref.id,`data-palette="${i}"`)).join(''))+
      segment('风格来源',`<div class="dt-photo4">${t.files.map(x=>`<img title="${esc(x.role)}" src="${esc(x.img)}" alt="">`).join('')}</div><textarea class="textarea" id="dtDirection" rows="3" aria-label="风格描述">${esc(current.direction)}</textarea>`),
      `<div class="dt-stagebar"><b>同图试色</b>${choices(options,A.active,"ccStyleShot")}<span class="is-space"></span>${btn('swap','交换 A/B')}</div>
      <div class="dt-compare">${variants.map((v,i)=>`<button data-ab="${i}" aria-pressed="${i===selection}"><img src="${raw}" alt=""><span><b>${i?'B':'A'}</b>${esc(style(v).name)} · ${v.mix}%</span></button>`).join('')}</div>
      <div class="dt-row dt-cameras">${btn('copy','复制到另一侧')}${btn('reset','还原本侧')}</div>`,
      segment('当前方案 · '+(selection?'B':'A'),`<h3>${esc(t.name)}</h3>${lab.paletteHTML(t.swatches)}
        ${input('mix','参考强度',current.mix,0,100,'%')}${input('light','曝光偏移',current.light,-45,45)}
        ${input('contrast','对比度',current.contrast,-40,40)}${input('texture','颗粒',current.texture,0,42)}`)+
      segment('影调分析',`<div id="dtStats"></div>`)+segment('保存预设',`<input class="input" id="dsToneName" value="${esc(current.name)}" placeholder="自定名称">${btn('save','保存风格')}`),'dt-posed');
    const images=[...root.querySelectorAll('[data-ab] img')];
    let ticket=0,pending;
    async function paint(){
      const token=++ticket;
      const outputs=await Promise.all(variants.map(v=>E.process(raw,C.settings(style(v),v))));
      if(token!==ticket||!root.isConnected)return;
      outputs.forEach((out,i)=>{images[i].src=out;images[i].nextElementSibling.lastChild.textContent=style(variants[i]).name+' · '+variants[i].mix+'%';});
      const values=await Promise.all(outputs.map(optics.metrics));
      if(token!==ticket||!root.isConnected)return;
      root.querySelector('#dtStats').innerHTML=[['平均亮度','mean'],['高光占比','high'],['深黑占比','dark']].map(([label,k])=>line(label,values.map(v=>v[k]+(k==='mean'?'':'%')).join(' → '))).join('');
    }
    const update=()=>pending=paint().catch(()=>shell.toast('无法预览，请使用本地服务'));
    update();
    root.querySelector('#ccStyleShot').onchange=e=>{A.choose(+e.target.value);draw();};
    root.querySelector('#dtDirection').oninput=e=>current.direction=e.target.value;
    root.querySelector('#dsToneName').oninput=e=>current.name=e.target.value;
    root.querySelectorAll('[data-ab]').forEach(el=>el.onclick=()=>{styles.selection=+el.dataset.ab;draw();});
    root.querySelectorAll('[data-palette]').forEach(el=>el.onclick=()=>{const chosen=im.styles[+el.dataset.palette];variants[selection]=variant(chosen,chosen.grade?.mix??50);draw();});
    root.querySelectorAll('input[type=range]').forEach(el=>el.oninput=()=>{current[el.id]=+el.value;update();});
    function store(){
      const prompt=current.direction.trim()||t.prompt;
      const name=current.name.trim();
      const {mix,light,texture,contrast}=current;
      const grade={mix,light,texture,contrast};
      if(t.grade&&C.styleSame(t.grade,grade)&&t.prompt===prompt&&(!name||name===t.name))return t;
      const n={...structuredClone(t),id:T.id(),parentId:t.id,prompt,name:name||t.name+' · '+mix+'%',grade};
      const stored=CS.pick.saveLook(n).look;
      variants[selection]=variant(stored);T.persist();return stored;
    }
    events(root,{
      new:()=>lab.open('style','upload'),save(){store();draw();shell.toast('已保存风格');},
      batch(){const style=store();CS.continuity.applyLook(style,current);},
      use(){const style=store();T.change({styleId:style.id,styleMix:current.mix});nav('generate');},
      copy(){variants[1-selection]=structuredClone(current);draw();},swap(){variants.reverse();styles.selection=1-selection;draw();},
      reset(){Object.assign(current,{mix:0,light:0,contrast:0,texture:0});draw();},
      async export(){await pending;T.download(await E.contact(images.map(img=>img.src),2),'同图试色');}
    });
  };

})();
