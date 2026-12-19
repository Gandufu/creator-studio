(function () {

  'use strict';
  const path=n=>`assets/atelier/${n}.jpg`;
  const clamp=(v,a=0,b=255)=>Math.min(b,Math.max(a,v));
  const canvas=(w,h=w)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  async function load(src) {
    const img=new Image();
    img.src=src;
    await img.decode();
    return img;
  }
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const hex=values=>'#'+values.map(v=>Math.round(clamp(v)).toString(16).padStart(2,'0')).join('');
  const jpeg=c=>c.toDataURL('image/jpeg',.93);
  function fit(ctx,img,x,y,w,h,cover=false) {
    const scale=(cover?Math.max:Math.min)(w/img.width,h/img.height);
    const W=img.width*scale,H=img.height*scale;
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.drawImage(img,x+(w-W)/2,y+(h-H)/2,W,H);
    ctx.restore();
  }
  async function cut(src,cols,rows) {
    const img=await load(src),w=img.width/cols,h=img.height/rows;
    if(Math.min(w,h)<12)throw Error('切片尺寸过小');
    const c=canvas(Math.round(w),Math.round(h));
    return Array.from({length:cols*rows},(_,i)=>{
      const ctx=c.getContext('2d');
      ctx.clearRect(0,0,c.width,c.height);
      ctx.drawImage(img,i%cols*w,Math.floor(i/cols)*h,w,h,0,0,c.width,c.height);
      return jpeg(c);
    });
  }
  async function contact(images,cols=3,labels=null) {
    const w=460,h=520;
    const c=canvas(cols*w,h*Math.ceil(images.length/cols)),g=c.getContext('2d');
    g.fillStyle='#14171c';g.fillRect(0,0,c.width,c.height);
    for(const [i,src] of images.entries()){
      const x=(i%cols)*w,y=Math.floor(i/cols)*h;
      if(src)fit(g,await load(src),x+8,y+6,w-16,h-42);
      else{g.fillStyle='#202633';g.fillRect(x+8,y+6,w-16,h-42)}
      g.font='17px monospace';g.fillStyle='white';g.fillText(String(i+1).padStart(2,'0')+(labels?'  '+labels[i]:''),x+12,y+h-10);
    }
    return jpeg(c);
  }
  async function palette(src) {
    const c=canvas(48),g=c.getContext('2d');
    g.drawImage(await load(src),0,0,48,48);
    const d=g.getImageData(0,0,48,48).data,colors=[];
    for(let i=0;i<d.length;i+=4)if(d[i+3]>120)colors.push([d[i],d[i+1],d[i+2]]);
    if(!colors.length)throw Error('没有可取样的颜色');
    const light=([r,g,b])=>.299*r+.587*g+.114*b;
    colors.sort((a,b)=>light(a)-light(b));
    return [.07,.27,.5,.74,.94].map(p=>hex(colors[Math.floor(p*colors.length)]));
  }
  // Orthographic z-buffer. The pose, lighting preview and depth pass use the same joints.
  function figure(action,yaw,lift,pass='白模',size=480,rig=null,markers=null,pitch=0) {
    const c=canvas(size),g=c.getContext('2d'),rad=Math.PI/180;
    const a=yaw*rad, scale=size/219, bones=[],volumes=[];
    const project=([x,y,z])=>{
      const u=x*Math.cos(a)+z*Math.sin(a),v=y-97,d=z*Math.cos(a)-x*Math.sin(a),b=pitch*rad;
      return [size/2+u*scale,size/2+(v*Math.cos(b)+d*Math.sin(b))*scale,d*Math.cos(b)-v*Math.sin(b)];
    };
    const ball=(p,r)=>volumes.push([...project(p),r*scale]);
    function limb(p,q,r,s) {
      bones.push([project(p),project(q)]);
      for(let t=0;t<=40;t++)ball(p.map((v,i)=>v+(q[i]-v)*t/40),r+(s-r)*t/40);
    }
    const lean=action==='攀登'?15:action==='疾跑'?22:0;
    const joint=(key,def)=>{
      const point=rig?.[key]?.slice(0,3)||def;
      if(markers)markers[key]={p:point,xy:project(point)};
      return point;
    };
    const neck=joint('neck',[0,42,lean]),hip=[0,94,0],head=joint('head',[0,20,lean+2]);
    limb(head,neck,7,6);ball(head,12);ball([head[0],head[1]+4,head[2]+2],10);ball([head[0],head[1]+3,head[2]+11],2.7);
    const between=t=>neck.map((v,i)=>v*(1-t)+hip[i]*t);
    limb(neck,between(.30),12,18);limb(between(.30),between(.73),18,13);
    limb(between(.73),hip,13,16);
    for(const k of [-1,1]){
      const run=action==='疾跑',climb=action==='攀登',stretch=action==='平举';
      const side=k===-1?'l':'r';
      const shoulder=joint(side+'s',[k*20,46,lean]),base=joint(side+'h',[k*10,94,0]);
      const angle=(stretch?90:12)+lift;
      const elbow=joint(side+'e',climb?[k*22,k===1?28:68,lean+24]:run?[k*22,68,lean-k*22]:[k*(20+32*Math.sin(angle*rad)),46+32*Math.cos(angle*rad),lean-4]);
      const wrist=joint(side+'w',climb?[k*20,k===1?3:86,lean+38]:run?[k*21,k===1?91:48,lean+7-k*11]:[elbow[0]+k*27*Math.sin(angle*rad),elbow[1]+27*Math.cos(angle*rad),lean+4]);
      const knee=joint(side+'k',climb&&k===-1?[k*13,99,41]:run?[k*11,k===1?122:137,8+k*23]:[k*12,139,4]);
      const ankle=joint(side+'a',climb&&k===-1?[k*12,142,33]:run?[k*12,k===1?165:150,k===1?31:-54]:[k*14,183,-3]);
      limb(neck,shoulder,8,8);limb(shoulder,elbow,8,5);limb(elbow,wrist,6,3.6);
      limb(wrist,[wrist[0]+(wrist[0]-elbow[0])*.32,wrist[1]+(wrist[1]-elbow[1])*.32,wrist[2]+(wrist[2]-elbow[2])*.32],4,3.1);
      limb(hip,base,11,10);limb(base,knee,11,6.6);limb(knee,ankle,7.7,4.1);
      limb(ankle,[ankle[0],ankle[1]+4,ankle[2]+14],5,3.9);
    }
    if(pass==='骨架'){
      g.fillStyle='#111825';g.fillRect(0,0,size,size);g.lineCap='round';
      bones.forEach(([p,q],i)=>{
        g.strokeStyle=i<4?'#61dfa1':i<13?'#69baff':'#fd9666';g.lineWidth=2.3*scale;
        g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke();
        for(const [x,y] of [p,q]){g.beginPath();g.arc(x,y,2.5*scale,0,Math.PI*2);g.fillStyle='#ffffff';g.fill();}
      });
      return c.toDataURL();
    }
    const depth=new Float32Array(size*size).fill(-1000);
    for(const [cx,cy,z,r] of volumes) {
      for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(size-1,cy+r);y++){
        const w=Math.sqrt(r*r-(y-cy)**2);
        for(let x=Math.ceil(cx-w);x<=cx+w;x++){
          if(x<0||x>=size)continue;
          const i=y*size+x;
          depth[i]=Math.max(depth[i],z+Math.sqrt(Math.max(0,w*w-(x-cx)**2))/scale);
        }
      }
    }
    const img=g.createImageData(size,size),d=img.data;
    for(let i=0;i<depth.length;i++) {
      const z=depth[i],dx=(depth[i+1]-depth[i-1])*scale/2,dy=(depth[i+size]-depth[i-size])*scale/2;
      const value=pass==='深度'?(z===-1000?0:clamp(134+z*1.7)):z===-1000?239-13*i/depth.length:clamp(140+98*(.47*dx+.67*dy+.55)/Math.hypot(dx,dy,1));
      d[4*i]=d[4*i+1]=d[4*i+2]=value;d[4*i+3]=255;
    }
    g.putImageData(img,0,0);
    return c.toDataURL();
  }
  async function process(src,{tone,amount=0,hue,mask,light=0,contrast=0,texture=0,ratio}={}) {
    const img=await load(src);
    let w=img.width,h=img.height;
    if(ratio){
      const [a,b]=ratio.split(':').map(Number);
      const factor=Math.floor(Math.min(w/a,h/b));
      if(factor>0){w=a*factor;h=b*factor;}
    }
    const c=canvas(w,h),g=c.getContext('2d');
    fit(g,img,0,0,w,h,true);
    const map=tone?.map(rgb),target=hue&&rgb(hue);
    const pixels=g.getImageData(0,0,w,h),d=pixels.data;
    const m=mask?.getContext('2d').getImageData(0,0,w,h).data;
    for(let i=0;i<d.length;i+=4) {
      const opacity=m?m[i+3]/255:1;
      if(!opacity)continue;
      const r=d[i],green=d[i+1],b=d[i+2],Y=r*.299+green*.587+b*.114;
      const p=Y/255*3.999,j=Math.floor(p);
      const grain=texture*((Math.imul(i+157,2654435761)>>>24)/255-.5);
      const strength=target?clamp((Math.max(r,green,b)-Math.min(r,green,b)-6)/29,0,1):0;
      for(let k=0;k<3;k++){
        let v=d[i+k];
        if(map) v+=(map[j][k]*(1-p+j)+map[j+1][k]*(p-j)-v)*amount;
        if(target)v+=(target[k]*Math.min(1.6,Y/105)-v)*strength;
        d[i+k]+=opacity*((v-128)*(1+contrast)+128+light+grain-d[i+k]);
      }
    }
    g.putImageData(pixels,0,0);
    return mask||src.startsWith('data:image/png')?c.toDataURL():jpeg(c);
  }
  CS.imageEngine={load,canvas,fit,cut,contact,palette,figure,process,path,jpeg};

})();
