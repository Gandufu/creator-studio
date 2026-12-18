(function () {

  'use strict';
  const E=CS.imageEngine;
  const models={};
  async function get(kind) {
    if(!models[kind]){
      models[kind]=(async()=>{
        const base=new URL('assets/vision/',document.baseURI).href;
        const V=await import(base+'vision_bundle.mjs');
        const runtime={wasmLoaderPath:base+'vision_wasm_internal.js',wasmBinaryPath:base+'vision_wasm_internal.wasm'};
        const file=kind==='pose'?'pose_landmarker_lite.task':'selfie_multiclass_256x256.tflite';
        const options={baseOptions:{modelAssetPath:base+file,delegate:'CPU'},runningMode:'IMAGE'};
        if(kind==='pose')return V.PoseLandmarker.createFromOptions(runtime,{...options,minPoseDetectionConfidence:.32,minPosePresenceConfidence:.32});
        return V.ImageSegmenter.createFromOptions(runtime,{...options,outputCategoryMask:true,outputConfidenceMasks:false});
      })().catch(e=>{delete models[kind];throw e;});
    }
    return models[kind];
  }
  async function detect(src){
    const img=await E.load(src),model=await get('pose');
    const result=model.detect(img),l=result.landmarks[0],w=result.worldLandmarks[0];
    if(!l||!w)return null;
    const values={};
    const map={head:0,ls:12,le:14,lw:16,lh:24,lk:26,la:28,rs:11,re:13,rw:15,rh:23,rk:25,ra:27};
    for(const [key,i] of Object.entries(map)){
      const p=w[i],v=l[i];
      values[key]=[p.x*112,94+p.y*112,-p.z*112];
      values[key].push(v.visibility>.56&&v.x>0&&v.x<1&&v.y>0&&v.y<1?1:0);
    }
    const center=(a,b)=>values[a].slice(0,3).map((x,i)=>(x+values[b][i])/2);
    values.neck=center('ls','rs'); values.neck[1]-=4;
    values.head[1]-=6;
    return values;
  }
  async function segment(src){
    const img=await E.load(src),model=await get('segment');
    const seg=model.segment(img);
    try{
      const {width,height}=seg.categoryMask,mask=seg.categoryMask.getAsUint8Array();
      const area=E.canvas(width,height),ctx=area.getContext('2d'),z=ctx.createImageData(width,height);
      let count=0;
      for(let i=0;i<mask.length;i++){
        if(mask[i]!==4)continue;
        z.data[4*i]=z.data[4*i+1]=z.data[4*i+2]=z.data[4*i+3]=255;
        count++;
      }
      if(!count)return null;
      ctx.putImageData(z,0,0);
      const out=E.canvas(img.width,img.height);
      out.getContext('2d').drawImage(area,0,0,img.width,img.height);
      return out;
    }finally{seg.close();}
  }
  async function metrics(src) {
    const img=await E.load(src),c=E.canvas(72),g=c.getContext('2d');
    g.drawImage(img,0,0,72,72);
    const pixel=g.getImageData(0,0,72,72).data;
    let sum=0,balance=0,high=0,dark=0,texture=0,total=0;
    const levels=[];
    for(let i=0;i<pixel.length;i+=4){
      const y=.299*pixel[i]+.587*pixel[i+1]+.114*pixel[i+2];
      levels.push(y);
      if(pixel[i+3]<100)continue;
      total++;sum+=y;balance+=pixel[i]-pixel[i+2];high+=Number(y>247);dark+=Number(y<9);
      if(i%288)texture+=Math.abs(y-levels[levels.length-2]);
    }
    const mean=v=>Math.round(v/Math.max(1,total));
    return {mean:mean(sum),balance:mean(balance),high:mean(100*high),dark:mean(100*dark),texture:mean(texture),size:img.width+' × '+img.height};
  }
  CS.optics={detect,segment,metrics};

})();
