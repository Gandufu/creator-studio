window.CS = window.CS || {};
window.CS.views = window.CS.views || {};

(function () {
  var esc = function (s) { return window.CS.esc(s); };
  var toast = function (m) { window.CS.shell.toast(m); };


  function manifest(type){
    const {shell,imageTools:tools,state,esc}=window.CS;
    const im=state.image, cases=type==='cases';
    const samples={pose:'ref8',costume:'wear0',portrait:'snow-ref5'};
    const key=cases?'cases':'items';
    const example=cases?{externalId:'window-study',title:'雪窗 · 光影练习',prompt:{original:'木窗下的冬日逆光'},images:[{url:'assets/atelier/snow-source1.jpg'},{url:'assets/atelier/snow-source2.jpg',prompt:'侧脸望向飞雪，保留鬓边的发丝。',inheritCasePrompt:false}]}:
      {externalId:type+'-01',name:'参考 · 01',library:type,images:[{url:`assets/atelier/${samples[type]}.jpg`,variant:'reference',view:'front'}]};
    const initial={version:1,source:{key:'demo',name:'本地清单'},[key]:[example]};
    const prefix=cases?'cj':'refJson';
    const text=v=>typeof v==='string'?v:v?.original||'';
    shell.openDialog({title:'导入素材清单',body:`<div class="is-form"><textarea class="textarea mono" rows="11" id="${prefix}Txt">${esc(JSON.stringify(initial,null,2))}</textarea><label class="is-field">清单与配套图片<input type="file" id="manifestFiles" multiple accept=".json,image/png,image/webp,image/jpeg"></label><span id="manifestState"></span></div>`,
      foot:`<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="${prefix}Go">预检</button>`,
      onMount(b,f){
        const src=b.querySelector('textarea'),files=b.querySelector('input'),status=b.querySelector('#manifestState'),btn=f.querySelector('.btn-primary');
        let pending=null;
        function clear(){pending=null;btn.textContent='预检';status.textContent='';}
        src.oninput=clear;
        files.onchange=async()=>{
          clear();const doc=Array.from(files.files).find(v=>v.name.endsWith('.json'));
          if(doc)src.value=await doc.text();
        };
        async function read(v) {
          const name=v.file||v.url||'';
          const local=Array.from(files.files).find(x=>x.name===name.split('/').pop());
          if(local)return await tools.readPhoto(local);
          const link=new URL(name,location.href);
          if(link.origin!==location.origin||!/^\/assets\/[a-z0-9_/-]+\.(jpg|png|webp)$/i.test(link.pathname))throw Error('请同时选择清单中的图片文件');
          const path=link.pathname.slice(1);
          await window.CS.imageEngine.load(path);return path;
        }
        btn.onclick=async()=>{
          if(pending){
            pending.forEach(x=>x.list.unshift(x.item));
            tools.persist();shell.closeDialog();window.CS.render();shell.toast(`已导入 ${pending.length} 项`);return;
          }
          btn.disabled=true;
          try{
            const data=JSON.parse(src.value),seen=new Set(),result=[];
            if(!Array.isArray(data[key])||!data[key].length)throw Error('清单没有素材');
            let duplicates=0,count=0;
            for(const rec of data[key]){
              const target=cases?'cases':rec.library||type;
              const list=cases?im.cases:im.refs[target];
              if(!Array.isArray(list))throw Error('未知参考类型');
              const slug=JSON.stringify([target,data.source?.key,rec.externalId||rec.code||rec.title||rec.name]);
              if(seen.has(slug)||list.some(v=>v.importId===slug)){duplicates++;continue;}
              seen.add(slug);
              if(!Array.isArray(rec.images)||!rec.images.length||rec.images.length>20)throw Error('每项需提供 1–20 张图片');
              const images=await Promise.all(rec.images.map(read));
              count+=images.length;
              const common={id:tools.id(),importId:slug,sourceUrl:String(rec.sourceUrl||''),rights:'待核对'};
              let item;
              if(cases){
                const media=rec.images.map((v,i)=>({img:images[i],label:String(v.alt||'图 '+(i+1)),promptOverride:text(v.prompt)||null,promptZh:String(v.promptZh||v.prompt?.chinese||''),inherit:v.inheritCasePrompt!==false}));
                item={...common,title:String(rec.title||'未命名'),author:String(rec.author||''),model:String(rec.model?.name||rec.model||'未注明'),status:'草稿',source:String(data.source?.name||'清单'),cover:images[0],media,
                  tags:(rec.tags||[]).map(v=>String(v.name||v)),category:String(rec.categoryName||rec.category||'未分类'),promptOriginal:text(rec.prompt),promptZh:String(rec.prompt?.chinese||'')};
              }else{
                const group=rec.images.map((v,i)=>({img:images[i],role:String(({mannequin:'白模',depth:'深度',reference:'参考图'})[v.variant]||v.variant||v.view||'参考图'),view:String(v.view||'原机位')}));
                item={...common,name:String(rec.name||rec.title||'未命名'),files:group,thumb:images[0],body:'全身',action:'自定义',views:[...new Set(group.map(v=>v.view))],variants:[...new Set(group.map(v=>v.role))],style:'自定义',category:'现代穿搭',garment:'单品',color:'原色',type:'外景环境',mood:'自定义',prompt:text(rec.prompt)};
              }
              result.push({list,item});
            }
            status.textContent=`可导入 ${result.length} 项 · ${count} 张 · 重复 ${duplicates}`;
            if(result.length){pending=result;btn.textContent='确认导入';}
          }catch(e){status.textContent=e instanceof SyntaxError?'清单格式有误':e.message;}
          finally{btn.disabled=false;}
        };
      }});
  }


  function uniqueTags(items, key) {
    var map = {};
    items.forEach(function (it) {
      (it[key] || []).forEach(function (t) { map[t] = (map[t] || 0) + 1; });
    });
    return Object.keys(map).sort(function (a, b) { return map[b] - map[a]; }).map(function (t) {
      return { value: t, label: t + ' · ' + map[t], raw: t };
    });
  }

  function buildCategoryNodes(items, activeCat) {
    var foldMap = window.CS.state.treeFoldMap || {};
    var parents = {};
    items.forEach(function (it) {
      var parts = (it.category || '未分类').split('/');
      var p = parts[0];
      var c = parts[1] || null;
      if (!parents[p]) parents[p] = { count: 0, children: {} };
      parents[p].count++;
      if (c) parents[p].children[c] = (parents[p].children[c] || 0) + 1;
    });
    var nodes = [{ id: 'all', label: '全部分类', count: items.length, active: activeCat === 'all' }];
    Object.keys(parents).forEach(function (p) {
      var childKeys = Object.keys(parents[p].children);
      var folded = !!foldMap[p];
      nodes.push({ id: p, label: p, count: parents[p].count, active: activeCat === p, hasChildren: childKeys.length > 0, folded: folded });
      childKeys.forEach(function (c) {
        var full = p + '/' + c;
        nodes.push({ id: full, label: c, count: parents[p].children[c], child: true, hidden: folded, active: activeCat === full });
      });
    });
    return nodes;
  }

  // ── 1. 我的作品与套图 (img-works) ────────────────────────────────────────
  window.CS.views['img-works'] = function (stage) {
    var st = window.CS.state;
    var im = st.image;
    var all = im.works.filter(window.CS.matchProject);
    var q = (im.worksQuery || '').trim().toLowerCase();

    var filtered = all.filter(function (w) {
      if (im.worksTab === 'set' && w.kind !== 'set') return false;
      if (im.worksTab === 'single' && w.kind !== 'single') return false;
      if (im.worksTab === 'final' && w.status !== '定稿') return false;
      if (im.worksTab === 'draft' && w.status !== '草稿') return false;
      if (im.worksCat !== 'all' && !(w.category === im.worksCat || (w.category || '').indexOf(im.worksCat + '/') === 0)) return false;
      if (im.worksModel !== 'all' && (w.model || '').indexOf(im.worksModel) < 0) return false;
      if (im.worksTag !== 'all' && (w.features || []).indexOf(im.worksTag) < 0) return false;
      if (q && (w.title + w.model + (w.category || '') + (w.features || []).join(' ') + w.recipe.char + w.recipe.costume).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    var models = Array.from(new Set(all.map(w=>w.model)));
    var tags = uniqueTags(all, 'features').map(function (t) {
      return { value: t.raw, label: t.raw, active: im.worksTag === t.raw };
    });

    var activeChips = [];
    if (im.worksCat !== 'all') activeChips.push({ key: 'cat', label: '分类：' + im.worksCat });
    if (im.worksModel !== 'all') activeChips.push({ key: 'model', label: '模型：' + im.worksModel });
    if (im.worksTag !== 'all') activeChips.push({ key: 'tag', label: '特征：#' + im.worksTag });

    var pageSize = 15;
    im.worksPage=Math.min(im.worksPage,Math.max(1, Math.ceil(filtered.length/pageSize)));
    var pageItems = filtered.slice((im.worksPage - 1) * pageSize, im.worksPage * pageSize);

    stage.className = 'stage image-library';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            tabBtn('all', '全部', all.length, im.worksTab) +
            tabBtn('set', '成组套图', all.filter(function (x) { return x.kind === 'set'; }).length, im.worksTab) +
            tabBtn('single', '单图', all.filter(function (x) { return x.kind === 'single'; }).length, im.worksTab) +
            tabBtn('final', '定稿', all.filter(function (x) { return x.status === '定稿'; }).length, im.worksTab) +
            tabBtn('draft', '草稿', all.filter(function (x) { return x.status === '草稿'; }).length, im.worksTab) +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            '<button class="btn btn-secondary btn-sm" id="iwToggleTree">' + (im.worksTreeOpen ? '收起分类树' : '展开分类树') + '</button>' +
            '<button class="btn btn-secondary btn-sm" id="iwUploadBtn">导入本地图</button>' +
            '<button class="btn btn-primary btn-sm" id="iwNewBtn">+ 打开合成台</button>' +
          '</div>' +
        '</div>' +

        '<div class="facet-shell">' +
          window.CS.shell.renderFacetTree({
            visible: im.worksTreeOpen,
            groups: [
              { title: '作品分类', nodes: buildCategoryNodes(all, im.worksCat) },
              {
                title: '生图模型',
                nodes: [{ id: 'model:all', label: '全部模型', count: all.length, active: im.worksModel === 'all' }].concat(
                  models.map(function (m) {
                    return { id: 'model:' + m, label: m, count: all.filter(function (w) { return (w.model || '').indexOf(m) >= 0; }).length, active: im.worksModel === m };
                  })
                )
              }
            ],
            tagGroups: [{ title: '特征标签', tags: tags, expandKey: 'works' }]
          }) +

          '<div class="facet-main">' +
            '<div class="filter-bar">' +
              '<div class="filter-left">' +
                '<input class="input search-input" id="iwSearch" value="' + esc(im.worksQuery) + '" placeholder="搜索作品标题、分类、特征或模型">' +
              '</div>' +
              '<div class="filter-right">' +
                '<span class="muted" style="font-size:12.5px;">共 ' + filtered.length + ' 项</span>' +
              '</div>' +
            '</div>' +

            window.CS.shell.renderActiveFilterBar(activeChips) +

            (pageItems.length ? (
              '<div class="media-grid">' +
                pageItems.map(function (w) {
                  var checked = st.selectedIds.indexOf(w.id) >= 0;
                  var catShort = (w.category || '未分类').split('/').pop();
                  return '<div class="media-card" data-open-work="' + w.id + '">' +
                    '<div class="media-thumb">' +
                      '<img src="' + w.cover + '" alt="' + esc(w.title) + '">' +
                      '<button class="card-check' + (checked ? ' checked' : '') + '" data-check="' + w.id + '" aria-label="勾选">' + (checked ? '✓' : '') + '</button>' +
                      (w.kind === 'set' ? '<span class="thumb-corner">' + w.count + ' 张套图</span>' : '') +
                      '<div class="thumb-hover">' +
                        '<button class="thumb-action" data-dl-work="' + w.id + '">下载</button>' +
                        '<button class="thumb-action primary" data-reuse-work="' + w.id + '">'+(w.shots?'复用配方':'带入合成台')+'</button>' +
                      '</div>' +
                    '</div>' +
                    '<div class="media-meta">' +
                      '<div class="media-row-1">' +
                        '<div class="media-title">' + esc(w.title) + '</div>' +
                        '<span class="status-chip' + (w.status === '草稿' ? ' draft' : '') + '">• ' + esc(w.status) + '</span>' +
                      '</div>' +
                      '<div class="media-sub"><span>' + esc(catShort) + ' · ' + esc(w.model) + '</span><span>' + esc(w.updatedAt) + '</span></div>' +
                      '<div class="media-tags">' +
                        (w.features || []).slice(0, 3).map(function (f) { return '<span class="mtag">' + esc(f) + '</span>'; }).join('') +
                      '</div>' +
                    '</div>' +
                  '</div>';
                }).join('') +
              '</div>'
            ) : '<div class="empty-box"><div>当前分类或特征下暂无作品</div><button class="btn btn-secondary" id="iwEmptyReset">清空筛选</button></div>') +

            window.CS.shell.renderPager({ total: filtered.length, page: im.worksPage, pageSize: pageSize }) +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { im.worksTab = b.getAttribute('data-tab'); im.worksPage = 1; window.CS.render(); });
    });
    stage.querySelector('#iwToggleTree').addEventListener('click', function () { im.worksTreeOpen = !im.worksTreeOpen; window.CS.render(); });
    bindSearch(stage,'#iwSearch','worksQuery','worksPage');
    stage.querySelector('#iwNewBtn').addEventListener('click', function () { window.CS.navigate('img-studio'); });
    stage.querySelector('#iwUploadBtn').addEventListener('click', function () {
      window.CS.shell.openDialog({
        title: '导入本地成图',
        body:
          '<input type="file" accept="image/jpeg,image/png,image/webp" id="iwFile" style="margin-bottom:14px">' +
          '<div class="field" style="margin-bottom:12px;"><label>作品名称</label><input class="input" id="upWorkName" placeholder="例如：外拍精修人像"></div>' +
          '<div class="fs-form-grid">' +
            '<div class="field"><label>作品分类</label><select class="select" id="upWorkCat"><option>人像摄影/现代都市</option><option>服装穿搭/中国历代·唐</option><option>服装穿搭/机能户外</option><option>角色设定/三视图</option></select></div>' +
            '<div class="field"><label>特征标签（逗号分隔）</label><input class="input" id="upWorkTags" value="本地导入, 实拍参考"></div>' +
          '</div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="upWorkGo">确认入库</button>',
        onMount: function (body, foot) {
          foot.querySelector('#upWorkGo').addEventListener('click', async function () {
            var img;
            try { img=await window.CS.imageTools.readPhoto(body.querySelector('#iwFile').files[0]); }
            catch {toast('请选择有效图片');return;}
            var title = (body.querySelector('#upWorkName').value || '').trim() || '本地导入作品';
            var cat = body.querySelector('#upWorkCat').value;
            var tags = body.querySelector('#upWorkTags').value.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
            im.works.unshift({
              id: 'iw-' + window.CS.imageTools.id(), title: title, kind: 'single', count: 1, category: cat, ratio: '3:4',
              features: tags, projectId: st.projectFilter === 'all' ? 'drafts' : st.projectFilter,
              cover: img, images: [img], model: '本地上传', status: '定稿', updatedAt: '刚刚',
              recipe: { char: '未指定', costume: '未指定', poses: ['原图'] }
            });
            window.CS.shell.closeDialog();
            window.CS.render();
            window.CS.imageTools.persist();toast('已入库并归入「' + cat + '」');
          });
        }
      });
    });

    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) {
      b.addEventListener('click', function () {
        var val = b.getAttribute('data-tree-cat');
        if (val.indexOf('model:') === 0) im.worksModel = val.slice(6);
        else im.worksCat = val;
        im.worksPage = 1;
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) {
      b.addEventListener('click', function () {
        var val = b.getAttribute('data-tree-tag');
        im.worksTag = (im.worksTag === val) ? 'all' : val;
        im.worksPage = 1;
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-clear-chip');
        if (k === 'cat') im.worksCat = 'all';
        if (k === 'model') im.worksModel = 'all';
        if (k === 'tag') im.worksTag = 'all';
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-clear-all-filters],#iwEmptyReset').forEach(clearAll=>clearAll.addEventListener('click', function () {
      im.worksCat = 'all'; im.worksModel = 'all'; im.worksTag = 'all'; im.worksQuery = ''; im.worksTab='all';
      window.CS.render();
    }));

    stage.querySelectorAll('[data-check]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = b.getAttribute('data-check');
        var i = st.selectedIds.indexOf(id);
        if (i >= 0) st.selectedIds.splice(i, 1); else st.selectedIds.push(id);
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-dl-work]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); var w=im.works.find(x=>x.id===b.dataset.dlWork); window.CS.imageTools.downloadOptions(w.images.map((src,i)=>({src,title:w.title+' · '+(i+1)}))); });
    });
    stage.querySelectorAll('[data-reuse-work]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var w = im.works.find(function (x) { return x.id === b.getAttribute('data-reuse-work'); });
        if (w) window.CS.imageTools.reuse(w);
      });
    });
    stage.querySelectorAll('[data-open-work]').forEach(function (card) {
      card.addEventListener('click', function () {
        var w = im.works.find(function (x) { return x.id === card.getAttribute('data-open-work'); });
        if (w) openWorkModal(w);
      });
    });
    stage.querySelectorAll('[data-pg]').forEach(function (b) {
      b.addEventListener('click', function () { im.worksPage = Number(b.getAttribute('data-pg')); window.CS.render(); });
    });
  };


  function openWorkModal(w) {
    let i=0;
    const {imageTools:tools,shell}=window.CS;
    shell.openDialog({title:w.title,wide:true,body:`<div class="is-detail"><div><img id="workImage" alt=""><div class="is-minis">${w.images.map((img,n)=>`<button data-wimg="${n}"><img src="${esc(img)}" alt="第 ${n+1} 张"></button>`).join('')}</div></div>
      <div class="is-form"><div class="is-row"><b>${esc(window.CS.projectName(w.projectId))}</b> · ${esc(w.status)}</div>
        <small>${esc(w.model)} · ${esc(w.ratio)} · ${w.count} 张</small>
        <div id="workRecipe"></div>
        <label class="is-field">分类<input class="input" id="wmCat" value="${esc(w.category)}"></label>
        <label class="is-field">标签<input class="input" id="wmTags" value="${esc(w.features.join('，'))}"></label>
        <div class="is-row"><button class="btn btn-secondary btn-sm" id="wmSaveMeta">保存修改</button><button class="btn btn-ghost btn-sm" id="wmSaveCase">存为案例</button></div>
      </div></div>`,
      foot:`<button class="btn btn-secondary" id="wmDownload">下载本张</button><button class="btn btn-secondary" id="wmFilm">用作首帧</button><button class="btn btn-primary" id="wmReuse">${w.shots?'复用本张':'带入合成台'}</button>`,
      onMount(b,f){
        const show=()=>{
          b.querySelector('#workImage').src=w.images[i];
          b.querySelectorAll('[data-wimg]').forEach(el=>{
            el.setAttribute('aria-pressed',Number(el.dataset.wimg)===i);
            el.onclick=()=>{i=Number(el.dataset.wimg);show();};
          });
          const shot=w.shots?.[i],current=shot&&(shot.versions[shot.version].recipe||shot.recipe);
          b.querySelector('#workRecipe').innerHTML=shot?
            `<b>第 ${(current.order??i)+1} 镜 · v${shot.version+1}</b><div class="is-refline">${current.refs.map(r=>`<span title="${esc(r.name)}"><img src="${esc(r.img)}" alt=""></span>`).join('')}</div><div class="is-quote">${esc(current.input.prompt)}</div>`:
            `<div class="is-quote">${esc([w.recipe.char,w.recipe.costume,w.recipe.poses[i]].filter(Boolean).join(' · '))}</div>`;
        };
        show();
        b.querySelector('#wmSaveMeta').onclick=()=>{
          w.category=b.querySelector('#wmCat').value.trim()||'未分类';
          w.features=b.querySelector('#wmTags').value.split(/[,，]/).map(v=>v.trim()).filter(Boolean);
          tools.persist();window.CS.render();toast('已保存修改');
        };
        b.querySelector('#wmSaveCase').onclick=()=>tools.makeCase(w);
        f.querySelector('#wmDownload').onclick=()=>tools.download(w.images[i],w.title+'-'+(i+1));
        f.querySelector('#wmFilm').onclick=()=>tools.toVideo(w,i);
        f.querySelector('#wmReuse').onclick=()=>{shell.closeDialog();tools.reuse(w,i);};
      }});
  }
  window.CS.openImageWork=openWorkModal;
  function bindSearch(stage,selector,key,page) {
    const el=stage.querySelector(selector);
    if(!el)return;
    el.oninput=e=>{
      if(e.isComposing)return;
      const cursor=el.selectionStart;
      window.CS.state.image[key]=el.value;
      if(page)window.CS.state.image[page]=1;
      window.CS.render();
      const input=stage.querySelector(selector);
      input.focus();input.setSelectionRange(cursor,cursor);
    };
  }
  function bindPage(stage,key) {
    stage.querySelectorAll('[data-pg]').forEach(el=>el.onclick=()=>{window.CS.state.image[key]=Number(el.dataset.pg);window.CS.render();});
  }
  function paginate(pageKey,items) {
    const im=window.CS.state.image;
    im[pageKey]=Math.min(im[pageKey]||1,Math.max(1,Math.ceil(items.length/18)));
    return items.slice((im[pageKey]-1)*18,im[pageKey]*18);
  }


  window.CS.views['img-chars']=function(stage) {
    const {state,shell,imageTools:tools,render,navigate}=window.CS, im=state.image;
    const person=im.characters.find(c=>c.id===im.activeCharId)||im.characters[0];
    const groups=['全身','脸部','神态','细节','发型'];
    const names=['fullBody','face','expressions','details','hair'].flatMap((k,i)=>person.groups[k].map(v=>groups[i]+' · '+v));
    if(!person.slices){
      const files=person.id==='char-linwan'?
        {0:'face0',1:'face1',2:'face2',3:'face3',5:'ref0',6:'ref2',7:'ref1',10:'ref3',11:'face4',12:'face5',13:'face6',14:'face7',15:'face8',16:'face9',17:'face10',18:'face11',27:'face12',28:'face13',29:'face14',30:'face15',4:'detail0',8:'detail1',9:'detail2',31:'detail3',19:'detail4',20:'detail5',21:'detail6',22:'detail7',23:'detail8',24:'detail9',25:'detail10',26:'detail11'}:{};
      person.slices={5:person.avatar};
      for(const [key,file] of Object.entries(files))person.slices[key]='assets/atelier/'+file+'.jpg';
    }
    const group=person.filter||'已有';
    const rows=names.map((label,index)=>({label,index,src:person.slices[index]})).filter(r=>group==='已有'?r.src:group==='待补'?!r.src:r.label.startsWith(group));
    stage.className='stage image-library';
    stage.innerHTML=`<div class="page-wide">
      <div class="page-head"><h1 class="page-title">角色库</h1><div class="head-actions"><button class="btn btn-secondary" id="charNewBtn">制作角色卡</button><button class="btn btn-primary" id="charUseBtn">带入合成台</button></div></div>
      <div class="is-cast">
      <div class="master-list">${im.characters.map(c=>`<button class="master-item ${c===person?'active':''}" data-char-id="${c.id}"><span class="master-ico"><img src="${c.avatar}" alt=""></span><span class="master-meta"><span class="master-name">${esc(c.name)}</span><span class="master-sub">${esc(c.subtitle)}</span></span></button>`).join('')}</div>
      <div><div class="is-row"><h2>${esc(person.name)}</h2><small>${Object.keys(person.slices).length} / 32</small></div>
      <div class="is-groups">${['已有',...groups,'待补'].map(k=>`<button data-group="${k}" class="pill ${k===group?'active':''}">${k}</button>`).join('')}</div>
      <div class="is-portraits">${rows.map(r=>`<button data-slice="${r.index}">${r.src?`<img src="${r.src}" alt="">`:'<span>＋</span>'}${esc(r.label)}${r.src&&person.anchors?(person.anchors.includes(r.src)?' · 原片':' · 推演'):''}</button>`).join('')||'暂无切片'}</div></div>
      <aside><img class="is-cover" src="${person.avatar}" alt="">${person.anchors?`<div class="snow-anchors"><a href="${person.sourceUrl}" target="_blank" rel="noreferrer">X 原帖 · 双图基准 ↗</a><div>${person.anchors.map(src=>`<img src="${src}" alt="">`).join('')}</div></div>`:''}<div class="is-row"><h3>身份特征</h3><span class="is-space"></span><button class="btn btn-ghost btn-xs" id="addTraitBtn">编辑</button></div>
      <p>${person.fixedTraits.map(t=>esc(t)).join('<br>')}</p>
      <div class="is-swatches">${person.palette.map(p=>`<i style="background:${p.hex}" title="${esc(p.label+' '+p.hex)}"></i>`).join('')}</div>
      <label><input id="stripOutfitChk" type="checkbox" ${person.stripNativeOutfit?'checked':''}> 换装时忽略原穿搭</label></aside>
      </div></div>`;
    stage.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>{person.filter=b.dataset.group;render();});
    stage.querySelectorAll('[data-char-id]').forEach(b=>b.onclick=()=>{im.activeCharId=b.dataset.charId;render();});
    stage.querySelector('#stripOutfitChk').onchange=e=>person.stripNativeOutfit=e.target.checked;
    stage.querySelector('#charUseBtn').onclick=()=>{
      if(im.studio.charId===person.id){navigate('img-studio');return;}
      if(tools.setSlot('char',person.id))navigate('img-studio');
    };
    const upload='<input type="file" accept="image/png,image/jpeg,image/webp">';
    const cancel='<button class="btn btn-secondary" data-close-dialog>取消</button>';
    stage.querySelectorAll('[data-slice]').forEach(b=>b.onclick=()=>{
      const n=Number(b.dataset.slice),src=person.slices[n];
      shell.openDialog({title:names[n],body:`<div class="is-form">${src?`<img class="is-full" src="${src}" alt="">`:''}${upload}</div>`,
        foot:(src?'<button class="btn btn-secondary" id="slUse">用此切片</button>':cancel)+(src?'<button class="btn btn-secondary" id="slCover">设为封面</button>':'')+'<button class="btn btn-primary" id="slReplace">上传切片</button>',
        onMount(body,foot) {
          if(src)foot.querySelector('#slUse').onclick=()=>{
            const identity={id:person.id,name:person.name+' · '+names[n],avatar:src,fixedTraits:[...person.fixedTraits],stripNativeOutfit:person.stripNativeOutfit};
            if(tools.setSlot('char',person.id,false,{identity})){shell.closeDialog();navigate('img-studio');}
          };
          if(person.anchors&&[6,8].includes(n))foot.querySelector('#slReplace').remove();
          if(src)foot.querySelector('#slCover').onclick=()=>{person.avatar=src;shell.closeDialog();render();};
          if(foot.querySelector('#slReplace'))foot.querySelector('#slReplace').onclick=async()=>{
            try{person.slices[n]=await tools.readPhoto(body.querySelector('input').files[0]);}
            catch{return toast('请选择有效图片');}
            shell.closeDialog();person.filter='已有';render();
          };
        }});
    });
    stage.querySelector('#charNewBtn').onclick=()=>CS.imageLab.open('char');
    stage.querySelector('#addTraitBtn').onclick=()=>shell.openDialog({title:'身份特征',body:`<textarea class="textarea" rows="6">${esc(person.fixedTraits.join('\n'))}</textarea>`,
      foot:cancel+'<button class="btn btn-primary" id="saveTraits">保存</button>',onMount(b,f){
        f.querySelector('#saveTraits').onclick=()=>{person.fixedTraits=b.querySelector('textarea').value.split('\n').map(v=>v.trim()).filter(Boolean);shell.closeDialog();render();};
      }});
  };

  // ── 4. 参考图库 (img-refs — 三库专属左侧垂直特征树 + 真实新增 + 多视角详情) ─
  window.CS.views['img-refs'] = function (stage) {
    var im = window.CS.state.image;
    var tab = im.refsTab;
    var list = im.refs[tab] || [];
    var q = (im.refsQuery || '').trim().toLowerCase();

    var treeGroups = [];
    var tagGroups = [];
    if (tab === 'pose') {
      treeGroups.push({
        title: '景别与动作',
        nodes: [
          { id: 'all', label: '全部姿势', count: list.length, active: im.refsCat === 'all' },
          { id: 'body:全身', label: '全身', count: list.filter(function (x) { return x.body === '全身'; }).length, active: im.refsCat === 'body:全身' },
          { id: 'body:半身', label: '半身', count: list.filter(function (x) { return x.body === '半身'; }).length, active: im.refsCat === 'body:半身' },
          { id: 'act:站立', label: '站立', count: list.filter(function (x) { return x.action === '站立'; }).length, child: true, active: im.refsCat === 'act:站立' },
          { id: 'act:坐姿', label: '坐姿', count: list.filter(function (x) { return x.action === '坐姿'; }).length, child: true, active: im.refsCat === 'act:坐姿' },
          { id: 'act:行走', label: '行走', count: list.filter(function (x) { return x.action === '行走'; }).length, child: true, active: im.refsCat === 'act:行走' },
          { id: 'act:回眸', label: '回眸', count: list.filter(function (x) { return x.action === '回眸'; }).length, child: true, active: im.refsCat === 'act:回眸' }
        ]
      });
      tagGroups.push({
        title: '视角与白模形态',
        tags: ['素体白模', '深度图', '正面', '斜前', '侧面', '背面', '仰视'].map(function (v) {
          return { value: v, label: v, active: im.refsTag === v };
        }),
        expandKey: 'ref-pose'
      });
    } else if (tab === 'costume') {
      var cats = ['现代穿搭', '中国历代·唐', '中国历代·宋', '机能战甲'];
      treeGroups.push({
        title: '服装品类树',
        nodes: [{ id: 'all', label: '全部服装', count: list.length, active: im.refsCat === 'all' }].concat(
          cats.map(function (c) {
            return { id: 'cat:' + c, label: c, count: list.filter(function (x) { return x.category === c; }).length, active: im.refsCat === 'cat:' + c };
          })
        )
      });
      tagGroups.push({
        title: '风格与色系特征',
        tags: ['写实', '国风', '赛博', '朱红', '米白', '曜石黑', '月白'].map(function (v) {
          return { value: v, label: v, active: im.refsTag === v };
        }),
        expandKey: 'ref-costume'
      });
    } else {
      treeGroups.push({
        title: '场景分类',
        nodes: [{ id: 'all', label: '全部场景', count: list.length, active: im.refsCat === 'all' }].concat(
          ['外景环境', '室内环境', '影棚背景'].map(function (t) {
            return { id: 'type:' + t, label: t, count: list.filter(function (x) { return x.type === t; }).length, active: im.refsCat === 'type:' + t };
          })
        )
      });
      tagGroups.push({
        title: '光影氛围特征',
        tags: ['冷暖交错', '电影氛围', '暖调柔和', '商业干净'].map(function (v) {
          return { value: v, label: v, active: im.refsTag === v };
        }),
        expandKey: 'ref-scene'
      });
    }

    var filtered = list.filter(function (it) {
      if (im.refsCat !== 'all') {
        if (im.refsCat.indexOf('body:') === 0 && it.body !== im.refsCat.slice(5)) return false;
        if (im.refsCat.indexOf('act:') === 0 && it.action !== im.refsCat.slice(4)) return false;
        if (im.refsCat.indexOf('cat:') === 0 && it.category !== im.refsCat.slice(4)) return false;
        if (im.refsCat.indexOf('type:') === 0 && it.type !== im.refsCat.slice(5)) return false;
      }
      if (im.refsTag !== 'all' && JSON.stringify(it).indexOf(im.refsTag) < 0) return false;
      if (q && (it.name + it.prompt).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    var activeChips = [];
    if (im.refsCat !== 'all') activeChips.push({ key: 'cat', label: '分类：' + im.refsCat.split(':').pop() });
    if (im.refsTag !== 'all') activeChips.push({ key: 'tag', label: '特征：' + im.refsTag });

    stage.className = 'stage image-library';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            tabBtn('pose', '动作姿势库', im.refs.pose.length, tab) +
            tabBtn('costume', '服装穿搭库', im.refs.costume.length, tab) +
            tabBtn('portrait', '人像与场景', im.refs.portrait.length, tab) +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            '<button class="btn btn-secondary btn-sm" id="refToggleTree">' + (im.refsTreeOpen ? '收起分类树' : '展开分类树') + '</button>' +
            '<button class="btn btn-secondary btn-sm" id="refImportJson">JSON 导入</button>' +
            '<button class="btn btn-primary btn-sm" id="refAddBtn">＋ 制作素材</button>' +
          '</div>' +
        '</div>' +

        '<div class="facet-shell">' +
          window.CS.shell.renderFacetTree({ visible: im.refsTreeOpen, groups: treeGroups, tagGroups: tagGroups }) +
          '<div class="facet-main">' +
            '<div class="filter-bar">' +
              '<div class="filter-left"><input class="input search-input" id="refSearch" value="' + esc(im.refsQuery) + '" placeholder="搜索名称、朝代、单品或提示词片段"></div>' +
              '<div class="filter-right"><span class="muted" style="font-size:12.5px;">共 ' + filtered.length + ' 条</span></div>' +
            '</div>' +
            window.CS.shell.renderActiveFilterBar(activeChips) +

            '<div class="media-grid">' +
              (filtered.length?'':'<div class="empty-box">没有匹配的参考图<button class="btn btn-secondary" id="refReset">清空筛选</button></div>') +
              paginate('refsPage',filtered).map(function (it) {
                var sub = tab === 'pose' ? (it.body + ' · ' + it.action + ' · ' + it.views.length + ' 视角') :
                          tab === 'costume' ? (it.category + ' · ' + it.garment + ' · ' + it.color) :
                          (it.type + ' · ' + it.mood);
                var corner = tab === 'pose' ? it.variants.join(' / ') : (tab === 'costume' ? it.style : it.type);
                return '<div class="media-card" data-ref-detail="' + it.id + '">' +
                  '<div class="media-thumb square">' +
                    '<img src="' + it.thumb + '" alt="' + esc(it.name) + '">' +
                    '<span class="thumb-corner">' + esc(corner) + '</span>' +
                    '<div class="thumb-hover"><button class="thumb-action primary" data-ref-use="' + it.id + '">加入配方</button></div>' +
                  '</div>' +
                  '<div class="media-meta">' +
                    '<div class="media-row-1"><div class="media-title">' + esc(it.name) + '</div></div>' +
                    '<div class="media-sub"><span>' + esc(sub) + '</span></div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
            window.CS.shell.renderPager({ total: filtered.length, page: im.refsPage, pageSize: 18 }) +
          '</div>' +
        '</div>' +
      '</div>';

    stage.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { im.refsTab = b.getAttribute('data-tab'); im.refsCat = 'all'; im.refsTag = 'all'; window.CS.render(); });
    });
    stage.querySelector('#refToggleTree').addEventListener('click', function () { im.refsTreeOpen = !im.refsTreeOpen; window.CS.render(); });
    bindSearch(stage,'#refSearch','refsQuery','refsPage');
    bindPage(stage,'refsPage');
    const reset=stage.querySelector('#refReset');
    if(reset) reset.onclick=()=>{im.refsTag='all';im.refsCat='all';im.refsQuery='';window.CS.render();};
    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) {
      b.addEventListener('click', function () { im.refsCat = b.getAttribute('data-tree-cat'); window.CS.render(); });
    });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-tree-tag');
        im.refsTag = (im.refsTag === v) ? 'all' : v;
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-clear-chip') === 'cat') im.refsCat = 'all';
        else im.refsTag = 'all';
        window.CS.render();
      });
    });
    var ca = stage.querySelector('[data-clear-all-filters]');
    if (ca) ca.addEventListener('click', function () { im.refsCat = 'all'; im.refsTag = 'all'; window.CS.render(); });

    stage.querySelectorAll('[data-ref-use]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = b.getAttribute('data-ref-use');
        if(!window.CS.imageTools.setSlot(tab==='portrait'?'main':tab,id,true))return;
        window.CS.shell.renderTopbar();
        toast('已加入配方');
      });
    });

    stage.querySelectorAll('[data-ref-detail]').forEach(function (c) {
      c.addEventListener('click', function () {
        var it = list.find(function (x) { return x.id === c.getAttribute('data-ref-detail'); });
        if (!it) return;
        if(it.files?.length){
          var active=0;
          window.CS.shell.openDialog({title:it.name,wide:true,body:'',foot:'<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="rdUse">带入生成台</button>',onMount(b,f){
            function draw(){
              b.innerHTML=`<img class="is-full" src="${it.files[active].img}" alt=""><div class="mk-rail">${it.files.map((file,n)=>`<button data-view="${n}" aria-pressed="${n===active}"><img src="${file.img}" alt="">${esc(file.role)}</button>`).join('')}</div>`;
              b.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{active=+el.dataset.view;draw();});
            }
            draw();
            f.querySelector('#rdUse').onclick=()=>{
              if(!window.CS.imageTools.setSlot(tab==='portrait'?'main':tab,it.id,false,tab==='pose'?{poseView:it.files[active].view||it.views[0],poseVariant:it.files[active].role}:{}))return;
              window.CS.shell.closeDialog();window.CS.navigate('img-studio');
            };
          }});
          return;
        }
        var chosenView = it.views ? it.views[0] : '斜前';
        var chosenVar = it.variants ? it.variants[0] : '参考图';

        function drawDetail(body) {
          var filterCss = 'none';
          body.innerHTML =
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">' +
              '<div style="border-radius:10px;overflow:hidden;border:1px solid var(--border);"><img src="' + it.thumb + '" style="width:100%;aspect-ratio:4/3;object-fit:cover;filter:' + (tab === 'pose' ? filterCss : 'none') + ';"></div>' +
              '<div style="display:flex;flex-direction:column;gap:12px;">' +
                (tab === 'pose' ? (
                  '<div><div class="od-spec-label">切换视角</div><div class="pill-row">' + it.views.map(function (v) { return '<button class="pill' + (v === chosenView ? ' active' : '') + '" data-dv="' + v + '">' + v + '</button>'; }).join('') + '</div></div>' +
                  '<div><div class="od-spec-label">切换图种</div><div class="pill-row">' + it.variants.map(function (v) { return '<button class="pill' + (v === chosenVar ? ' active' : '') + '" data-dvar="' + v + '">' + v + '</button>'; }).join('') + '</div></div>'
                ) : '') +
                '<div><div class="od-spec-label">参考描述</div><div class="code-box" style="white-space:pre-wrap;">' + esc(it.prompt) + '</div></div>' +
              '</div>' +
            '</div>';
          body.querySelectorAll('[data-dv]').forEach(function (b) { b.addEventListener('click', function () { chosenView = b.getAttribute('data-dv'); drawDetail(body); }); });
          body.querySelectorAll('[data-dvar]').forEach(function (b) { b.addEventListener('click', function () { chosenVar = b.getAttribute('data-dvar'); drawDetail(body); }); });
        }

        window.CS.shell.openDialog({
          title: it.name,
          wide: true,
          body: '',
          foot: '<button class="btn btn-secondary" data-close-dialog>关闭</button><button class="btn btn-primary" id="rdUse">带入合成台</button>',
          onMount: function (body, foot) {
            drawDetail(body);
            foot.querySelector('#rdUse').addEventListener('click', function () {
              if(!window.CS.imageTools.setSlot(tab==='portrait'?'main':tab,it.id,false,tab==='pose'?{poseView:chosenView,poseVariant:chosenVar}:{}))return;
              window.CS.shell.closeDialog();
              window.CS.navigate('img-studio');
            });
          }
        });
      });
    });

    stage.querySelector('#refImportJson').onclick=()=>manifest(tab);
    stage.querySelector('#refAddBtn').onclick=()=>window.CS.imageLab.open(tab==='portrait'?'main':tab);
  };

  // ── 5. 案例与提示词 (img-cases — 完整还原帧集分类 + 来源 + 特征树 + 上下架确认)
  window.CS.views['img-cases'] = function (stage) {
    var im = window.CS.state.image;
    var q = (im.casesQuery || '').trim().toLowerCase();
    var allCases = im.cases;

    var cases = allCases.filter(function (c) {
      if (im.casesStatus !== 'all' && c.status !== im.casesStatus) return false;
      if (im.casesCat !== 'all' && c.category !== im.casesCat) return false;
      if (im.casesSource !== 'all' && c.source !== im.casesSource) return false;
      if (im.casesTag !== 'all' && (c.tags || []).indexOf(im.casesTag) < 0) return false;
      if (q && (c.title + c.model + c.category + (c.tags || []).join(' ') + c.promptOriginal + c.promptZh).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    var catNames = [];
    allCases.forEach(function (c) { if (catNames.indexOf(c.category) < 0) catNames.push(c.category); });
    var srcNames = ['X', 'AI 角色合成台', 'OpenNana', '手动录入'];
    var caseTags = uniqueTags(allCases, 'tags').map(function (t) {
      return { value: t.raw, label: t.raw, active: im.casesTag === t.raw };
    });

    var activeChips = [];
    if (im.casesCat !== 'all') activeChips.push({ key: 'cat', label: '分类：' + im.casesCat });
    if (im.casesSource !== 'all') activeChips.push({ key: 'src', label: '来源：' + im.casesSource });
    if (im.casesTag !== 'all') activeChips.push({ key: 'tag', label: '标签：#' + im.casesTag });

    stage.className = 'stage image-library';
    stage.innerHTML =
      '<div class="page-wide">' +
        '<div class="tab-bar">' +
          '<div class="tabs">' +
            tabBtn('cases', '图文案例', allCases.length, im.casesTab) +
            tabBtn('prompts', '纯提示词', im.purePrompts.length, im.casesTab) +
          '</div>' +
          '<div class="head-actions" style="padding-bottom:8px;">' +
            (im.casesTab === 'cases' ? '<button class="btn btn-secondary btn-sm" id="caseToggleTree">' + (im.casesTreeOpen ? '收起分类树' : '展开分类树') + '</button>' : '') +
            '<button class="btn btn-secondary btn-sm" id="caseXBtn">从 X 导入</button>' +
            '<button class="btn btn-secondary btn-sm" id="caseJsonBtn">清单导入</button>' +
            '<button class="btn btn-primary btn-sm" id="caseNewBtn">+ 新增案例</button>' +
          '</div>' +
        '</div>' +

        (im.casesTab === 'cases' ? (
          '<div class="facet-shell">' +
            window.CS.shell.renderFacetTree({
              visible: im.casesTreeOpen,
              groups: [
                {
                  title: '案例分类',
                  nodes: [{ id: 'all', label: '全部分类', count: allCases.length, active: im.casesCat === 'all' }].concat(
                    catNames.map(function (cn) {
                      return { id: cn, label: cn, count: allCases.filter(function (x) { return x.category === cn; }).length, active: im.casesCat === cn };
                    })
                  )
                },
                {
                  title: '采集来源',
                  nodes: [{ id: 'src:all', label: '全部来源', count: allCases.length, active: im.casesSource === 'all' }].concat(
                    srcNames.map(function (sn) {
                      return { id: 'src:' + sn, label: sn, count: allCases.filter(function (x) { return x.source === sn; }).length, active: im.casesSource === sn };
                    })
                  )
                }
              ],
              tagGroups: [{ title: '特征标签', tags: caseTags, expandKey: 'cases' }]
            }) +

            '<div class="facet-main">' +
              '<div class="filter-bar">' +
                '<div class="filter-left">' +
                  '<input class="input search-input" id="caseSearch" value="' + esc(im.casesQuery) + '" placeholder="搜索标题、模型、标签或提示词">' +
                  '<div class="pill-row">' +
                    ['all', '已上架', '草稿', '已下架'].map(function (s) {
                      return '<button class="pill' + (im.casesStatus === s ? ' active' : '') + '" data-cs="' + s + '">' + (s === 'all' ? '全部状态' : s) + '</button>';
                    }).join('') +
                  '</div>' +
                '</div>' +
                '<div class="filter-right"><span class="muted" style="font-size:12.5px;">共 ' + cases.length + ' 条</span></div>' +
              '</div>' +

              window.CS.shell.renderActiveFilterBar(activeChips) +

              '<div class="media-grid">' +
                (cases.length?'':'<div class="empty-box">没有匹配的案例<button class="btn btn-secondary" id="caseReset">清空筛选</button></div>') +
                paginate('casesPage',cases).map(function (c) {
                  var cls = c.status === '草稿' ? ' draft' : c.status === '已下架' ? ' muted' : '';
                  return '<div class="media-card" data-open-case="' + c.id + '">' +
                    '<div class="media-thumb">' +
                      '<img src="' + c.cover + '" alt="' + esc(c.title) + '">' +
                      (c.media.length > 1 ? '<span class="thumb-corner">' + c.media.length + ' 图</span>' : '') +
                      '<div class="thumb-hover"><button class="thumb-action primary" data-case-main="' + c.id + '">做主图</button></div>' +
                    '</div>' +
                    '<div class="media-meta">' +
                      '<div class="media-row-1">' +
                        '<div class="media-title">' + esc(c.title) + '</div>' +
                        '<span class="status-chip' + cls + '">• ' + esc(c.status) + '</span>' +
                      '</div>' +
                      '<div class="media-sub"><span>' + esc(c.category) + ' · ' + esc(c.model) + '</span><span>' + esc(c.source) + '</span></div>' +
                      '<div class="media-tags">' +
                        (c.tags || []).slice(0, 3).map(function (t) { return '<span class="mtag">' + esc(t) + '</span>'; }).join('') +
                      '</div>' +
                    '</div>' +
                  '</div>';
                }).join('') +
              '</div>' +
              window.CS.shell.renderPager({ total: cases.length, page: im.casesPage, pageSize: 18 }) +
            '</div>' +
          '</div>'
        ) : (
          '<div style="display:flex;flex-direction:column;gap:12px;">' +
            im.purePrompts.map(function (pp) {
              return '<div class="panel" style="display:flex;flex-direction:column;gap:8px;">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;">' +
                  '<div style="font-size:14px;font-weight:700;">' + esc(pp.title) + ' <span class="muted" style="font-weight:400;font-size:12px;margin-left:8px;">' + esc(pp.category) + ' · ' + esc(pp.model) + '</span></div>' +
                  '<div style="display:flex;gap:6px;">' +
                    '<button class="btn btn-secondary btn-xs" data-pp-copy="' + pp.id + '">复制</button>' +
                    '<button class="btn btn-primary btn-xs" data-pp-use="' + pp.id + '">填入合成台</button>' +
                  '</div>' +
                '</div>' +
                '<div class="code-box" style="white-space:pre-wrap;">' + esc(pp.text) + '</div>' +
              '</div>';
            }).join('') +
          '</div>'
        )) +
      '</div>';

    stage.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { im.casesTab = b.getAttribute('data-tab'); window.CS.render(); });
    });
    var ctBtn = stage.querySelector('#caseToggleTree');
    if (ctBtn) ctBtn.addEventListener('click', function () { im.casesTreeOpen = !im.casesTreeOpen; window.CS.render(); });
    stage.querySelectorAll('[data-cs]').forEach(function (b) {
      b.addEventListener('click', function () { im.casesStatus = b.getAttribute('data-cs'); window.CS.render(); });
    });
    stage.querySelectorAll('[data-tree-cat]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-tree-cat');
        if (v.indexOf('src:') === 0) im.casesSource = v.slice(4);
        else im.casesCat = v;
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-tree-tag]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-tree-tag');
        im.casesTag = (im.casesTag === v) ? 'all' : v;
        window.CS.render();
      });
    });
    stage.querySelectorAll('[data-clear-chip]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-clear-chip');
        if (k === 'cat') im.casesCat = 'all';
        if (k === 'src') im.casesSource = 'all';
        if (k === 'tag') im.casesTag = 'all';
        window.CS.render();
      });
    });
    var cca = stage.querySelector('[data-clear-all-filters]');
    if (cca) cca.addEventListener('click', function () { im.casesCat = 'all'; im.casesSource = 'all'; im.casesTag = 'all'; window.CS.render(); });

    bindSearch(stage,'#caseSearch','casesQuery','casesPage');
    bindPage(stage,'casesPage');
    const reset=stage.querySelector('#caseReset');
    if(reset)reset.onclick=()=>{Object.assign(im,{casesStatus:'all',casesCat:'all',casesTag:'all',casesQuery:'',casesSource:'all'});window.CS.render();};
    stage.querySelectorAll('[data-open-case]').forEach(function (el) {
      el.addEventListener('click', function () {
        var c = im.cases.find(function (x) { return x.id === el.getAttribute('data-open-case'); });
        if (c) openCaseModal(c);
      });
    });
    stage.querySelectorAll('[data-case-main]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var c = im.cases.find(function (x) { return x.id === b.getAttribute('data-case-main'); });
        if(c)window.CS.imageTools.useCase(c,0,'both');
      });
    });
    stage.querySelectorAll('[data-pp-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = im.purePrompts.find(function (x) { return x.id === b.getAttribute('data-pp-copy'); });
        if(p)window.CS.imageTools.copyText(p.text);
      });
    });
    stage.querySelectorAll('[data-pp-use]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = im.purePrompts.find(function (x) { return x.id === b.getAttribute('data-pp-use'); });
        if (p) { window.CS.imageTools.change({prompt:p.text}); window.CS.navigate('img-studio'); }
      });
    });

    stage.querySelector('#caseXBtn').onclick=()=>{
      const {shell,imageTools:tools}=window.CS;
      shell.openDialog({title:'导入 X 案例',body:`<div class="is-form">
        <label class="is-field">帖子链接 · 每行一条<textarea class="textarea" rows="4" id="xUrls" placeholder="https://x.com/…/status/…"></textarea></label>
        <label class="is-field">配图 · 按链接顺序选择<input type="file" accept="image/jpeg,image/png,image/webp" id="xFiles" multiple></label>
        <label class="is-field">原词<textarea class="textarea" id="xText" rows="3"></textarea></label><div id="xStatus" aria-live="polite"></div></div>`,
        foot:'<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="xParseGo">导入草稿</button>',
        onMount(body,foot){
          const status=body.querySelector('#xStatus'),submit=foot.querySelector('#xParseGo');
          function validate(){
            const input=body.querySelector('#xUrls').value.trim();
            let urls=input.split(/\s+/).filter(Boolean);
            if(input.startsWith('[')||input.startsWith('{')){
              try{const data=JSON.parse(input);urls=Array.isArray(data)?data:data.urls;if(!Array.isArray(urls))throw Error();}
              catch{status.textContent='链接清单格式有误';submit.disabled=true;return [];}
            }
            const seen=new Set(im.cases.map(c=>c.sourceUrl?.split('/status/')[1]).filter(Boolean));
            const rows=[];
            let invalid=0,duplicates=0;
            urls.forEach((url,i)=>{
              const parts=String(url).match(/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w+)\/status\/(\d+)(?:[/?#].*)?$/i);
              if(!parts){invalid++;return;}
              if(seen.has(parts[2])){duplicates++;return;}
              seen.add(parts[2]);rows.push({i,user:parts[1],post:parts[2]});
            });
            status.textContent='可导入 '+rows.length+' · 重复 '+duplicates+' · 无效 '+invalid;
            submit.disabled=!rows.length;return rows;
          }
          body.querySelector('#xUrls').oninput=validate;validate();
          submit.onclick=async()=>{
            const rows=validate(),files=body.querySelector('#xFiles').files,text=body.querySelector('#xText').value.trim();
            if(!rows.length||rows.some(r=>!files[r.i])){status.textContent='请按原链接顺序补齐配图';return;}
            submit.disabled=true;
            try{
              const drafts=await Promise.all(rows.map(async({i,user,post})=>{
                const img=await tools.readPhoto(files[i]);
                return {id:'case-'+tools.id(),title:'@'+user+' · '+post,model:'待核对',source:'X',status:'草稿',author:'@'+user,sourceUrl:'https://x.com/'+user+'/status/'+post,category:'未分类',tags:['待核对'],cover:img,promptOriginal:text,promptZh:'',media:[{img,label:'图 1'}]};
              }));
              if(!submit.isConnected||!document.querySelector('#dialogBackdrop.open'))return;
              im.cases.unshift(...drafts);shell.closeDialog();window.CS.render();tools.persist();
            }catch{submit.disabled=false;status.textContent='图片读取失败，请重新选择';}
          };
        }});
    };

    stage.querySelector('#caseJsonBtn').onclick=()=>manifest('cases');
    stage.querySelector('#caseNewBtn').addEventListener('click', function () {
      window.CS.shell.openDialog({
        title: '新增案例',
        body:
          '<div class="field" style="margin-bottom:10px;"><label>案例标题</label><input class="input" id="ncaseTitle" placeholder="例如：宋制素雅褙子午后光影"></div><input type="file" accept="image/png,image/jpeg,image/webp" id="caseMedia" multiple style="margin-bottom:12px">' +
          '<div class="fs-form-grid" style="margin-bottom:10px;">' +
            '<div class="field"><label>分类</label><select class="select" id="ncaseCat"><option>人像摄影</option><option>服装穿搭</option><option>材质光影</option><option>电影剧照</option><option>姿势参考</option></select></div>' +
            '<div class="field"><label>特征标签（逗号分隔）</label><input class="input" id="ncaseTags" placeholder="宋制汉服, 暖阳, 胶片"></div>' +
          '</div>' +
          '<div class="field"><label>中文 / 原始提示词</label><textarea class="textarea" id="ncasePrompt" rows="3" placeholder="填写该案例对应的完整提示词"></textarea></div>',
        foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="ncaseGo">存为草稿</button>',
        onMount: function (body, foot) {
          foot.querySelector('#ncaseGo').addEventListener('click', async function () {
            var t = (body.querySelector('#ncaseTitle').value || '').trim();
            if (!t) { toast('请输入案例标题'); return; }
            const files=Array.from(body.querySelector('#caseMedia').files);
            if(!files.length)return toast('请选择案例图片');
            let images;
            try{images=await Promise.all(files.map(window.CS.imageTools.readPhoto));}catch{return toast('图片读取失败');}
            var pr = (body.querySelector('#ncasePrompt').value || '').trim() || t;
            im.cases.unshift({
              id: 'case-' + window.CS.imageTools.id(), title: t, model: 'Gemini 2.5 Image', source: '手动录入', status: '草稿',
              author: '@StudioOwner', sourceUrl: '', category: body.querySelector('#ncaseCat').value,
              tags: body.querySelector('#ncaseTags').value.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean),
              cover: images[0], promptOriginal: pr, promptZh: pr,
              media: images.map((img,i)=>({img,label:'图 '+(i+1)}))
            });
            window.CS.shell.closeDialog();
            window.CS.render();
            toast('已新增案例草稿');
          });
        }
      });
    });
  };

  function openCaseModal(c) {
    var idx = 0;
    function renderBody(body) {
      var cur = c.media[idx] || c.media[0];
      var category=body.querySelector('#cmCat')?.value ?? c.category;
      var tags=body.querySelector('#cmTags')?.value ?? c.tags.join(', ');
      var activePrompt = cur.promptOverride || (cur.inherit===false?'':c.promptOriginal);
      var tools=window.CS.imageTools;
      body.innerHTML =
        '<div style="display:grid;grid-template-columns:1.2fr 1fr;gap:22px;align-items:start;">' +
          '<div>' +
            '<div style="border-radius:10px;overflow:hidden;border:1px solid var(--border);"><img src="' + cur.img + '" style="width:100%;height:45vh;object-fit:contain;background:var(--bg-subtle);"></div>' +
            (c.media.length > 1 ? '<div style="display:flex;gap:8px;margin-top:10px;">' + c.media.map(function (m, i) {
              return '<button data-cidx="' + i + '" class="btn btn-xs ' + (i === idx ? 'btn-primary' : 'btn-secondary') + '">' + esc(m.label) + '</button>';
            }).join('') + '</div>' : '') +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:12px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
              '<div style="font-size:16px;font-weight:700;">' + esc(c.title) + '</div>' +
              '<span class="status-chip' + (c.status === '草稿' ? ' draft' : c.status === '已下架' ? ' muted' : '') + '">• ' + esc(c.status) + '</span>' +
            '</div>' +
            '<div class="muted" style="font-size:12.5px;">' + esc(c.model) + ' · ' + esc(c.source) + ' · ' + esc(c.author) + '</div>' +
            '<div class="fs-form-grid">' +
              '<div class="field"><label>分类</label><input class="input" id="cmCat" value="' + esc(category) + '"></div>' +
              '<div class="field"><label>标签（逗号分隔）</label><input class="input" id="cmTags" value="' + esc(tags) + '"></div>' +
            '</div>' +
            '<div><div class="od-spec-label">' + (c.seriesDemo?'画面描述':'原始提示词') + (cur.promptOverride ? ' · 本张' : ' · 整组') + '</div><div class="code-box" style="white-space:pre-wrap;">' + esc(activePrompt) + '</div></div>' +
            (cur.promptZh?'<div class="is-quote">'+esc(cur.promptZh)+'</div>':cur.promptOverride||cur.inherit===false?'':'<div class="is-quote">'+esc(c.promptZh)+'</div>') +
            '<label class="is-field">整组映射时，本张只取<select class="select" id="cmRole">'+['构图','光影','取色','质感','笔触','空间层次','场景','仅文字'].map(v=>'<option '+(cur.role===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+
            '<label class="is-field">本张改写<textarea class="textarea" rows="2" id="cmVariant">'+esc(cur.custom??'')+'</textarea></label>'+
            '<div class="is-row"><button class="btn btn-primary btn-sm" id="cmCanvas">组图编排</button><button class="btn btn-secondary btn-sm" id="cmSeries">整组映射</button><button class="btn btn-secondary btn-sm" id="cmStyle">取风格</button><button class="btn btn-secondary btn-sm" id="cmSet">整组取风格</button><select class="select" id="cmTransfer" style="width:112px"><option value="">存为参考</option><option value="char">角色</option><option value="pose">姿势</option><option value="costume">服装</option></select></div>' +
            '<div class="is-row"><button class="btn btn-secondary btn-sm" id="cmCopy">复制本张</button><button class="btn btn-secondary btn-sm" id="cmText">只用文字</button><button class="btn btn-secondary btn-sm" id="cmScene">用作场景</button><button class="btn btn-secondary btn-sm" id="cmFrame">只取构图</button></div>' +
          '</div>' +
        '</div>';
      body.querySelector('#cmRole').onchange=e=>{cur.role=e.target.value;};
      body.querySelector('#cmVariant').oninput=e=>{cur.custom=e.target.value;};
      body.querySelector('#cmCanvas').onclick=()=>window.CS.series.fromCase(c);
      body.querySelector('#cmSeries').onclick=()=>window.CS.imagePlan.sheet(c);
      body.querySelector('#cmTransfer').onchange=e=>{if(e.target.value)window.CS.imageLab.open(e.target.value,'extract',cur.img);};
      body.querySelector('#cmSet').onclick=()=>window.CS.imageLab.open('style','upload',c.media.filter(x=>x.role!=='仅文字').map((x,i)=>({img:x.img,role:x.role||['取色','光影','质感'][i]||'取色',sourceUrl:c.sourceUrl})));
      body.querySelector('#cmStyle').onclick=()=>window.CS.imageLab.open('style','extract',cur.img);
      body.querySelector('#cmCopy').onclick=()=>tools.copyText(cur.custom||activePrompt);
      body.querySelector('#cmText').onclick=()=>tools.useCase(c,idx,'text');
      body.querySelector('#cmScene').onclick=()=>tools.useCase(c,idx,'scene');
      body.querySelector('#cmFrame').onclick=()=>tools.useCase(c,idx,'composition');
      body.querySelectorAll('[data-cidx]').forEach(function (b) {
        b.addEventListener('click', function () { idx = Number(b.getAttribute('data-cidx')); renderBody(body); });
      });
    }

    var toggleLabel = c.status === '已上架' ? '下架' : '公开上架';
    window.CS.shell.openDialog({
      title: '案例详情',
      wide: true,
      body: '',
      foot:
        '<button class="btn btn-secondary" id="cmStatus">' + toggleLabel + '</button>' +
        '<button class="btn btn-secondary" id="cmSave">保存分类</button>' +
        '<button class="btn btn-primary" id="cmUse">带入合成台</button>',
      onMount: function (body, foot) {
        renderBody(body);
        foot.querySelector('#cmSave').addEventListener('click', function () {
          c.category = (body.querySelector('#cmCat').value || '').trim() || c.category;
          c.tags = body.querySelector('#cmTags').value.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
          window.CS.render();
          toast('已保存案例分类与标签');
        });
        foot.querySelector('#cmStatus').addEventListener('click', function () {
          if (c.status === '已上架') {
            c.status = '已下架';
            window.CS.shell.closeDialog();
            window.CS.render();
            toast('已下架该案例');
          } else {
            window.CS.shell.openDialog({
              title: '确认公开上架',
              body: '<p style="font-size:13.5px;">确认将「' + esc(c.title) + '」由' + esc(c.status) + '转为已上架状态？</p>',
              foot: '<button class="btn btn-secondary" data-close-dialog>取消</button><button class="btn btn-primary" id="confirmPub">确认上架</button>',
              onMount: function (_, f2) {
                f2.querySelector('#confirmPub').addEventListener('click', function () {
                  c.status = '已上架';
                  window.CS.shell.closeDialog();
                  window.CS.render();
                  toast('案例已公开上架');
                });
              }
            });
          }
        });
        foot.querySelector('#cmUse').onclick=()=>window.CS.imageTools.useCase(c,idx,'both');
      }
    });
  }

  function tabBtn(id, label, count, active) {
    return '<button class="tab' + (id === active ? ' active' : '') + '" data-tab="' + id + '"><span>' + label + '</span><span class="cnt">' + count + '</span></button>';
  }
})();
