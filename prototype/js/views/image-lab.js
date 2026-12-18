(function () {

  'use strict';
  const {state,esc,shell,imageEngine:E}=CS, im=state.image, s=im.studio;
  const {openDialog,closeDialog,toast}=shell;
  const names={char:'角色卡',pose:'姿势白模',costume:'服装',main:'场景',style:'风格'};
  const kinds={char:['林晚 · 高马尾','许川 · 短发','小岚 · 齐刘海','安娜 · 卷发','雪落窗前 · 青衣'],pose:['站立','攀登','疾跑','平举'],costume:['冲锋衣','双排扣风衣','针织衫','青衣披帛'],main:['山脊晨雾','雨夜街景','木质书屋','松林逆光','雪窗'],style:['晨光胶片','雾蓝冷调','钨丝暖光','霓虹夜色']};
  const castLabels=['正面','四分之三','侧面','全身'];
  const types={char:castLabels,pose:['白模','骨架','深度','参考图'],costume:['正面','背面','细节','斜侧'],main:['场景','构图'],style:['取色','光影','质感','构图','笔触','颗粒','空间层次']};
  const itemGroups=structuredClone(im.characters[0].groups);
  const slots=[5,7,6,0];
  const angleNames=['正面','侧面','背面','斜前','斜后','脸部正面','脸部侧面','脸部45°','俯视','仰视',...itemGroups.expressions,...itemGroups.details,...itemGroups.hair];
  const tabs=(tag,options,value)=>`<div class="mk-tabs">${options.map(([k,v])=>`<button data-${tag}="${k}" aria-pressed="${k===value}">${v}</button>`).join('')}</div>`;
  const select=(id,arr,value)=>`<select id="${id}" class="select">${arr.map((t,i)=>`<option value="${i}" ${i===value?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const mkButton=(key,text,cls='secondary')=>`<button class="btn btn-${cls} btn-sm" id="${key}">${text}</button>`;
  const imageFiles='image/png,image/jpeg,image/webp';
  const pack=()=>im.styles ||= [];
  const stylePresets=[
    ['#202b38','#505964','#897666','#d29460','#fbe1b8'],
    ['#122235','#304763','#567ca3','#9bbbd0','#dde9f3'],
    ['#301d20','#70412d','#ae623a','#dda65e','#ffebc2'],
    ['#15152b','#342058','#8f366c','#619ab6','#f8c8ed']
  ];
  const stylePhotos=['shot0','alt1','series7','series5'];
  function styleSeed(n){
    return {id:'tone'+n,name:kinds.style[n],swatches:stylePresets[n],files:[{img:E.path(stylePhotos[n]),role:'取色'}],
      prompt:['冷灰山影，金色轮廓光，柔和高光过渡','低饱和蓝灰阴影，薄雾漫射，压低黄橙色','暖褐中间调，柔和逆光，保留纸张肌理','青色环境光，洋红点光源，深色低调'][n]};
  }
  function init(){
    im.styles??=stylePresets.map((_,i)=>styleSeed(i));
  }
  const paletteHTML=p=>`<span class="mk-palette">${p.map(v=>`<i style="background:${v}"></i>`).join('')}</span>`;
  const tagsHTML=key=>Object.entries(names).map(([k,v])=>`<button data-kind="${k}" aria-pressed="${k===key}">${v}</button>`).join('');
  function open(key='char',source='create',seed=null){
    init();
    const tools=CS.imageTools;
    let index=0,yaw=26,lift=0,pass=0,view=0,shade='',note='',title='',files=[],sheet='',cols=2,rows=2,cutBox=null;
    let kind=key,method=source, tone,job=0;
    const preferred=()=>s.charId==='snow'?({char:4,costume:3,main:4}[kind]||0):0;
    index=preferred();
    const defaults=()=>kinds[kind][index];
    const allWorks=()=>im.works.flatMap(w=>w.images.map((img,i)=>({img,name:w.title+' · '+(i+1),workId:w.id})));
    const refFor=(img,i)=>({img,role:types[kind][i]||types[kind][0]});
    const assignChars=()=>{if(kind==='char') files.forEach((f,i)=>f.slot=files.length<=4?slots[i]:i);};
    const prevent=()=>kind!=='style'&&s.locks[kind];
    if(seed){files=(Array.isArray(seed)?seed:[seed]).map((entry,i)=>typeof entry==='string'?refFor(entry,i):{...entry,role:entry.role==='场景'?'构图':entry.role});assignChars();}
    openDialog({title:'制作素材',wide:true,body:'',foot:' ',onMount(b,f){
      const get=q=>b.querySelector(q),on=(q,fn)=>{const el=get(q);if(el)el.onclick=fn;};
      const alive=()=>b.firstElementChild===root&&document.querySelector('#dialogBackdrop.open');
      let root;
      const redraw=()=>{if(alive())draw();};
      function reset(){
        index=preferred();view=pass=0;files=[];title=note=sheet=shade='';tone=null;cutBox=null;job++;
      }
      function createFiles() {
        if(kind==='char'){
          if(index===4){
            files=['snow-source2','snow-source1','snow-ref2','snow-ref1','snow-ref0'].map((k,i)=>({img:E.path(k),slot:[6,8,10,7,5][i],role:i<2?'原片':'推演'}));
            return;
          }
          const list=index===0?['ref0','ref1','ref2','face0']:Array.from({length:4},(_,i)=>'cast'+((index-1)*4+i));
          files=list.map((src,i)=>refFor(E.path(src),i));assignChars();
        } else if(kind==='pose'){
          files=['白模','骨架','深度'].map((role,i)=>({role,img:E.figure(defaults(),yaw,lift,role)}));view=pass;
        } else if(kind==='costume'&&index===3)files=['snow-ref3','snow-ref4','snow-shot1'].map((k,i)=>({img:E.path(k),role:i?'细节':'正面'}));
        else if(kind==='costume')files=types.costume.map((_,i)=>refFor(E.path('wear'+(4*index+i)),i));
        else if(kind==='main')files=[refFor(['assets/atelier/shot5.jpg',E.path('series5'),E.path('series7'),CS.IMG.light,E.path('snow-ref5')][index],0)];
        else {const t=styleSeed(index);files=t.files;tone=t.swatches;}
      }
      async function generate(){
        const ticket=++job;
        if(method==='create'){
          const match=kind==='char'?[/马尾/,/男生|男士|男性|男子/,/刘海|波波头/,/卷发/,/青衣|雪窗/]:kind==='costume'?[/冲锋/,/风衣/,/针织|毛衣/,/青衣|汉服/]:kind==='main'?[/晨雾/,/夜/,/书屋|室内/,/松林/]:[];
          const n=match.findIndex(re=>re.test(note));
          if(n>=0)index=n;
          if(kind==='pose'){const action=kinds.pose.findIndex(x=>note.includes(x));if(action>=0)index=action;}
          createFiles();
          if(shade&&kind==='costume'){
            const updated=await Promise.all(files.map(async file=>({...file,img:await E.process(file.img,{hue:shade})})));
            if(ticket!==job)return;files=updated;
          }
        }
        if(kind==='style'&&files.length&&method!=='create'){
          const colors=await Promise.all(files.filter(v=>v.role==='取色').map(v=>E.palette(v.img)));
          if(ticket!==job)return;
          tone=colors[0]||['#111111','#555555','#888888','#bbbbbb','#eeeeee'];
          if(colors.length>1)tone=tone.map((_,i)=>'#'+[1,3,5].map(k=>Math.round(colors.reduce((sum,p)=>sum+parseInt(p[i].slice(k,k+2),16),0)/colors.length).toString(16).padStart(2,'0')).join(''));
        }
        if(kind!=='style'&&kind!=='pose')view=0;
        redraw();
      }
      const attempt=fn=>async()=>{try{await fn();}catch{toast('图片处理失败，请检查文件或通过本地预览打开');}};
      function importUI(){
        return `<label class="mk-upload">${CS.ICONS.upload} ${method==='sheet'?'选择设定板':'添加图片'}<input type="file" accept="${imageFiles}" ${method==='sheet'?'':'multiple'} hidden id="mkFiles"></label>
          ${method==='sheet'?`<div class="mk-fields"><label>列数<input class="input" type="number" min="1" max="32" id="mkCols" value="${cols}"></label><label>行数<input class="input" type="number" min="1" max="32" id="mkRows" value="${rows}"></label>${mkButton('mkCut','切片')}</div>`:''}`;
      }
      function generateUI(){
        return `<label class="is-field">${kind==='pose'?'动作':'样板'}${select('mkPreset',kinds[kind],index)}</label>
          ${kind==='pose'?`<label class="is-field">水平机位　${yaw}°<input type="range" min="-180" max="180" id="mkYaw" value="${yaw}"></label>
          <label class="is-field">手臂外展　${lift}°<input type="range" min="0" max="60" id="mkLift" value="${lift}" ${[1,2].includes(index)?'disabled':''}></label>`:''}
          ${kind==='costume'?`<div class="is-row">配色 ${['','#bc331e','#576780','#e5d8b4','#2e4640','#31333d'].map(v=>`<button aria-label="${v||'原色'}" data-dye="${v}" style="background:${v||'var(--bg-subtle)'}" aria-pressed="${v===shade}">${v?'':'原'}</button>`).join('')}</div>`:''}`;
      }
      function draw(){
        const m=method, ready=files.length, current=files[view];
        const preview=sheet&&m==='sheet'&&!ready?sheet:current?.img;
        b.innerHTML=`<div class="mk-root"><div class="mk-kinds">${tagsHTML(kind)}</div><div class="mk-body"><aside>
          ${tabs('source',[['create','生成'],['upload','导入'],['sheet','整板'],['extract','取材']],method)}
          <label class="is-field">素材名<input class="input" id="mkTitle" value="${esc(title)}" placeholder="${esc(m==='create'?defaults():'未命名'+names[kind])}"></label>
          ${m==='create'?generateUI():m==='extract'?`<label class="is-field">取自作品${select('mkWork',['选择一张作品',...allWorks().map(w=>w.name)],0)}</label>${preview?mkButton('mkCrop','裁取选区'):''}`:importUI()}
          ${kind==='main'&&method==='extract'&&current?.img.includes('snow-source')?mkButton('mkEmpty','推演空景'):''}
          <label class="is-field">${kind==='char'?'身份特征':kind==='style'?'风格描述':'素材描述'}<textarea class="textarea" id="mkNote" rows="3" placeholder="${esc(kind==='style'?styleSeed(index).prompt:'补充特征或生成要求')}">${esc(note)}</textarea></label>
          ${m==='create'?`<div class="is-row">${mkButton('mkGen',kind==='pose'?'渲染通道':'生成样稿','primary')}<small>${kind==='pose'?'本地三维人台':'本地样板演示'}</small></div>`:''}
          ${kind==='style'&&tone?paletteHTML(tone):''}
          ${mkButton('mkCopy','复制生成词','ghost')}
        </aside><main>
          <div class="mk-top"><b>${esc(title||(m==='create'?defaults():names[kind]))}</b><small>${ready?ready+' 张':''} ${kind==='char'&&index===4&&m==='create'?current?.role||'':''}</small><span class="is-space"></span>
          ${current&&kind==='pose'&&m==='create'?tabs('pass',types.pose.slice(0,3).map((v,i)=>[String(i),v]),String(view)):''}
          ${current?mkButton('mkDownload','下载'):''}</div>
          <div class="mk-view ${kind==='pose'?'rig':''}">${preview?`<img id="mkImage" alt="" src="${esc(preview)}">`:`<div class="mk-empty">${CS.ICONS.image}<br>${m==='extract'?'选择作品后框取区域':m==='sheet'?'导入规则网格设定板':'PNG · JPEG · WebP'}</div>`}</div>
          ${current?`<div class="mk-rail">${files.map((v,i)=>`<button data-file="${i}" aria-pressed="${view===i}"><img src="${esc(v.img)}" alt=""><span>${esc(kind==='char'?angleNames[v.slot]:v.role)}</span></button>`).join('')}</div>
          <div class="is-row"><small>用途</small>${kind==='char'?select('mkRole',angleNames,current.slot):select('mkRole',types[kind],types[kind].indexOf(current.role))}
          <span class="is-space"></span>${m!=='create'?mkButton('mkRemove','移除','ghost'):''}${kind==='char'&&files.length>1?mkButton('mkBoard','导出整板'):''}</div>`:''}
          </main></div></div>`;
        root=b.firstElementChild;
        f.innerHTML=`<small class="mk-hint">${kind==='pose'&&m==='create'?`正交投影 · ${yaw}° · 3 通道`:kind==='char'?`${ready} / 32 格`:kind==='costume'?'同一款式 · 多视图':''}</small><span class="is-space"></span><button class="btn btn-secondary" data-close-dialog>取消</button>${mkButton('mkSave','存入库')}${mkButton('mkUse','存入并用','primary')}`;
        if(prevent())f.querySelector('.mk-hint').textContent+=' · '+names[kind]+'已锁定';
        f.querySelector('#mkUse').disabled=!ready||prevent();f.querySelector('#mkSave').disabled=!ready;
        f.querySelector('#mkSave').onclick=()=>save(false);f.querySelector('#mkUse').onclick=()=>save(true);
        get('#mkTitle').oninput=e=>{title=e.target.value;get('.mk-top b').textContent=title;};
        get('#mkNote').oninput=e=>note=e.target.value;
        b.querySelectorAll('[data-kind]').forEach(el=>el.onclick=()=>{kind=el.dataset.kind;method='create';reset();createFiles();draw();});
        b.querySelectorAll('[data-source]').forEach(el=>el.onclick=()=>{if(method===el.dataset.source)return;method=el.dataset.source;reset();if(method==='create')createFiles();draw();});
        b.querySelectorAll('[data-file],[data-pass]').forEach(el=>el.onclick=()=>{view=+(el.dataset.file??el.dataset.pass);if(kind==='pose')pass=view;draw();});
        get('[data-file][aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
        on('#mkGen',attempt(generate));
        on('#mkEmpty',()=>{current.img=E.path('snow-shot3');current.role='场景';title='雪落窗前 · 空景推演';note='去人物空景样片，保留窗框、灯笼与纸伞。';draw();});
        if(get('#mkPreset'))get('#mkPreset').onchange=e=>{index=+e.target.value;note='';shade='';view=pass=0;createFiles();draw();};
        b.querySelectorAll('[data-dye]').forEach(el=>el.onclick=attempt(async()=>{shade=el.dataset.dye;await generate();}));
        for(const sel of ['#mkYaw','#mkLift'])if(get(sel)){
          const slider=get(sel);
          slider.oninput=()=>{if(sel==='#mkYaw')yaw=+slider.value;else lift=+slider.value;slider.parentNode.firstChild.nodeValue=(sel==='#mkYaw'?'水平机位　':'手臂外展　')+slider.value+'°';get('#mkImage').src=E.figure(defaults(),yaw,lift,types.pose[pass],280);};
          slider.onchange=()=>{createFiles();draw();};
        }
        if(get('#mkFiles'))get('#mkFiles').onchange=attempt(async()=>{
          const chosen=Array.from(get('#mkFiles').files);
          if(!chosen.length)return;
          if(chosen.length+files.length>32&&m!=='sheet')return toast('一次最多导入 32 张');
          const inputs=await Promise.all(chosen.map(tools.readPhoto));
          if(!title)title=chosen[0].name.replace(/\.[^.]+$/,'');
          if(m==='sheet'){sheet=inputs[0];files=[];view=0;redraw();return;}
          const start=files.length;
          files.push(...inputs.map((img,i)=>refFor(img,start+i)));assignChars();view=start;
          if(kind==='style')await generate();else redraw();
        });
        on('#mkCut',attempt(async()=>{
          cols=+get('#mkCols').value;rows=+get('#mkRows').value;
          if(!sheet)return toast('请先导入设定板');
          if(![cols,rows].every(v=>Number.isInteger(v)&&v>0)||cols*rows>32)return toast('切片数量应在 1–32 格');
          files=(await E.cut(sheet,cols,rows)).map(refFor);assignChars();view=0;
          if(kind==='style')await generate();else redraw();
        }));
        if(get('#mkWork'))get('#mkWork').onchange=async e=>{
          const work=allWorks()[+e.target.value-1];if(!work)return;
          title=work.name;files=[{...refFor(work.img,0),origin:work.workId}];assignChars();view=0;
          if(kind==='style')await generate();else redraw();
        };
        if(current&&get('#mkRole')){
          get('#mkRole').disabled=kind==='pose'&&method==='create';
          get('#mkRole').onchange=async e=>{
            const n=+e.target.value;
            if(kind==='char'){
              const other=files.find(file=>file.slot===n);
              if(other)other.slot=current.slot;
              current.slot=n;
            }else current.role=types[kind][n];
            if(kind==='style')await generate();else draw();
          };
        }
        on('#mkRemove',async()=>{files.splice(view,1);view=0;if(kind==='style'&&files.length)await generate();else draw();});
        on('#mkBoard',attempt(async()=>tools.download(await E.contact(files.map(x=>x.img),Math.min(4,files.length)),title||'角色卡')));
        on('#mkDownload',()=>tools.download(current.img,(title||defaults())+'-'+(view+1)));
        on('#mkCopy',()=>{
          const prompt={char:'同一人物，正面、四分之三、侧面、全身四张独立定妆照。相同发际线、五官、肩宽和身高比例，中灰影棚。',pose:'只提取重心、肩胯旋转和机位，生成无面部特征的灰色人台。',costume:'同一款式依次输出正面、背面、细节与斜侧图。保持门襟、缝线和口袋一致。',main:'环境空镜，保持空间层次，画面无人。',style:'提取参考的色调、光向和质感，排除其中的人物身份和产品。'}[kind];
          tools.copyText([title||defaults(),note,prompt,shade].filter(Boolean).join('\n'));
        });
        if(m==='extract'&&preview){
          cutBox=null;
          const image=get('#mkImage'),parent=get('.mk-view');
          image.onpointerdown=e=>{
            e.preventDefault();image.setPointerCapture(e.pointerId);
            const r=image.getBoundingClientRect(),p=parent.getBoundingClientRect();
            parent.querySelector('i')?.remove();
            const rect=parent.appendChild(document.createElement('i'));
            image.onpointermove=v=>{
              const x=Math.min(Math.max(v.clientX,r.left),r.right),y=Math.min(Math.max(v.clientY,r.top),r.bottom);
              const left=Math.min(x,e.clientX),top=Math.min(y,e.clientY),w=Math.abs(x-e.clientX),h=Math.abs(y-e.clientY);
              rect.style.cssText=`left:${left-p.left}px;top:${top-p.top}px;width:${w}px;height:${h}px`;
              cutBox=[(left-r.left)/r.width,(top-r.top)/r.height,w/r.width,h/r.height];
            };
            image.onlostpointercapture=()=>image.onpointermove=null;
          };
          on('#mkCrop',attempt(async()=>{
            if(!cutBox||Math.min(...cutBox.slice(2))<.03)return toast('请在画面上拖出选区');
            const [x,y,w,h]=cutBox.map((v,i)=>Math.round(v*(i%2?image.naturalHeight:image.naturalWidth)));
            const c=E.canvas(w,h);c.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);current.img=E.jpeg(c);
            if(kind==='style')await generate();else redraw();
          }));
        }
      }
      function save(use){
        if(!files.length||!alive())return;
        const name=title.trim()||(method==='create'?defaults():'未命名'+names[kind]);
        const base={id:tools.id(),name,thumb:files[0].img,files:structuredClone(files),prompt:note||name,source:method,rights:'待核对'};
        if(kind==='char'){
          const slices=Object.fromEntries(files.map(v=>[v.slot,v.img]));
          const anchored=method==='create'&&index===4;
          im.characters.unshift({...base,...(anchored?{anchors:[E.path('snow-source1'),E.path('snow-source2')],sourceUrl:im.characters.find(c=>c.id==='snow').sourceUrl}:{}),avatar:anchored?E.path('snow-ref2'):slices[5]||base.thumb,slices,groups:structuredClone(itemGroups),subtitle:`${files.length} 格 · ${method==='create'?'样板':'导入'}`,fixedTraits:note?[note]:[],stripNativeOutfit:true,palette:[]});
          im.activeCharId=base.id;
        }else if(kind==='style'){
          pack().unshift({...base,prompt:note|| (method==='create'?styleSeed(index).prompt:name),swatches:tone||stylePresets[0]});
        }else{
          const type=kind==='main'?'portrait':kind;
          const item=kind==='pose'?{...base,body:'全身',action:method==='create'?defaults():'自定义',views:[method==='create'?yaw+'°':'原机位'],variants:[...new Set(files.map(v=>v.role))],rig:method==='create'?{yaw,lift,action:defaults()}:null}:
            kind==='costume'?{...base,style:'自定义',category:'现代穿搭',garment:name,color:shade||'原色',tint:shade}:{...base,type:'外景环境',mood:'自定义'};
          im.refs[type].unshift(item);im.refsTab=type;im.refsCat=im.refsTag='all';im.refsQuery='';im.refsPage=1;
        }
        closeDialog();
        if(use){
          if(kind==='style') tools.change({styleId:base.id,styleMix:45});
          else tools.setSlot(kind,base.id,false,kind==='pose'?{poseVariant:files[view].role,poseView:method==='create'?yaw+'°':'原机位'}:{});
          state.desk='generate';CS.navigate('img-studio');
        }else{tools.persist();CS.render();toast(name+' 已入库');}
      }
      if(method==='create')createFiles();
      draw();
      if(seed&&kind==='style')attempt(generate)();
    }});
  }
  CS.imageLab={open,init,paletteHTML,tabs,names,styleSeed};

})();
