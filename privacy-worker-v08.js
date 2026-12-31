/* 世界のいま v0.8 privacy candidate detector, local-only.
 * Uses OpenCV.js 4.10.0 and the bundled pretrained Haar cascades.
 * Face detection is NOT recognition; no biometric identification, OCR or data upload.
 */
'use strict';
const FILES={
 front:'privacy-front-v07.xml',
 lbp:'privacy-lbp-v08.xml',
 profile:'privacy-profile-v07.xml',
 plate:'privacy-plate-v07.xml'
};
function validBox(b,w,h){return b && Number.isFinite(b.x)&&Number.isFinite(b.y)&&Number.isFinite(b.width)&&Number.isFinite(b.height)&&b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.x+b.width<=w&&b.y+b.height<=h;}
function mergeBoxes(boxes){const result=[];for(const b of boxes){let candidate={...b,sources:[...(b.sources||[])]};for(let i=0;i<result.length;){const r=result[i];const x=Math.max(candidate.x,r.x),y=Math.max(candidate.y,r.y),endX=Math.min(candidate.x+candidate.width,r.x+r.width),endY=Math.min(candidate.y+candidate.height,r.y+r.height);const overlap=Math.max(0,endX-x)*Math.max(0,endY-y);if(candidate.kind===r.kind&&overlap/Math.min(candidate.width*candidate.height,r.width*r.height)>=.52){const left=Math.min(candidate.x,r.x),top=Math.min(candidate.y,r.y);candidate={kind:candidate.kind,sources:[...new Set([...candidate.sources,...r.sources])],x:left,y:top,width:Math.max(candidate.x+candidate.width,r.x+r.width)-left,height:Math.max(candidate.y+candidate.height,r.y+r.height)-top};result.splice(i,1);i=0;}else i++;}result.push(candidate);}return result;}
function collect(cv,classifier,gray,kind,scale,neighbors,minW,minH,mirrored=false,source='unknown'){
 const found=new cv.RectVector();try{
 classifier.detectMultiScale(gray,found,scale,neighbors,0,new cv.Size(minW,minH),new cv.Size(0,0));
 const result=[];for(let i=0;i<found.size();i++){const b=found.get(i);const rect={kind,sources:[source],x:mirrored?gray.cols-b.x-b.width:b.x,y:b.y,width:b.width,height:b.height};if(validBox(rect,gray.cols,gray.rows))result.push(rect);}return result;
 }finally{found.delete();}
}
async function loadClassifiers(cv,loadBytes){
 const classifiers={};try{
 for(const [key,file] of Object.entries(FILES)){
 const bytes=await loadBytes(file);cv.FS_createDataFile('/',file,bytes,true,false,false);const c=new cv.CascadeClassifier();classifiers[key]=c;if(!c.load('/'+file)||c.empty())throw Error('model load failed: '+key);
 }return classifiers;
 }catch(e){for(const c of Object.values(classifiers))c.delete();throw e;}
}
function detect(cv,classifiers,pixels,width,height,progress=()=>{}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>960||height>960||pixels.byteLength!==width*height*4)throw Error('invalid image');
 let rgba,gray,enhanced,mirror;
 try{
 rgba=new cv.Mat(height,width,cv.CV_8UC4);rgba.data.set(pixels);gray=new cv.Mat();cv.cvtColor(rgba,gray,cv.COLOR_RGBA2GRAY);enhanced=new cv.Mat();cv.equalizeHist(gray,enhanced);mirror=new cv.Mat();cv.flip(enhanced,mirror,1);
 progress('顔の候補を検出中…');
 const faces=[...collect(cv,classifiers.front,enhanced,'face',1.12,3,24,24,false,'haar-front'),...collect(cv,classifiers.lbp,enhanced,'face',1.12,5,24,24,false,'lbp-front'),...collect(cv,classifiers.profile,enhanced,'face',1.15,3,24,24,false,'haar-profile'),...collect(cv,classifiers.profile,mirror,'face',1.15,3,24,24,true,'haar-profile')];
 progress('ナンバープレートの候補を検出中…');
 const plates=collect(cv,classifiers.plate,gray,'plate',1.10,2,60,20,false,'haar-plate');
 return mergeBoxes([...faces,...plates]).map(b=>({...b,agreement:b.sources.length>=2?'multiple':'single'}));
 }finally{for(const m of [rgba,gray,enhanced,mirror])if(m)m.delete();}
}
if(typeof module==='object'&&module.exports){module.exports={detect,loadClassifiers,mergeBoxes};}
else {
 self.onmessage=async({data})=>{
   if(data?.type!=='scan')return;
   let classifiers=null;
   try{
     self.postMessage({type:'progress',message:'検出器を準備中…（初回は時間がかかります）'});
     importScripts('./privacy-cv-v07.js');
     // The Emscripten object is thenable; capture its initialized module inside a callback.
     const ready=await new Promise((resolve,reject)=>{try{self.cv.then(c=>resolve({cv:c}),reject);}catch(e){reject(e);}});
     const cv=ready.cv;
     classifiers=await loadClassifiers(cv,async file=>{const res=await fetch(new URL(file,self.location.href),{credentials:'same-origin',cache:'default'});if(!res.ok)throw Error('model unavailable');return new Uint8Array(await res.arrayBuffer());});
     const result=detect(cv,classifiers,new Uint8Array(data.buffer),data.width,data.height,message=>self.postMessage({type:'progress',message}));
     self.postMessage({type:'result',boxes:result,width:data.width,height:data.height});
   }catch(e){self.postMessage({type:'error',message:'検出器を利用できませんでした。手動で確認してください。'});}
   finally{if(classifiers)for(const c of Object.values(classifiers))c.delete();}
 };
}
