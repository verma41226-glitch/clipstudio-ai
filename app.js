const input=document.getElementById('videoInput');
const dropzone=document.getElementById('dropzone');
const editor=document.getElementById('editor');
const video=document.getElementById('video');
const startInput=document.getElementById('startTime');
const endInput=document.getElementById('endTime');
const durationLabel=document.getElementById('duration');
const statusLabel=document.getElementById('status');
const exportButton=document.getElementById('exportButton');
const downloadLink=document.getElementById('downloadLink');
let videoUrl=null;
let exporting=false;

function loadVideo(file){
  if(!file||!file.type.startsWith('video/')){statusLabel.textContent='Please choose a valid video file.';return;}
  if(videoUrl)URL.revokeObjectURL(videoUrl);
  videoUrl=URL.createObjectURL(file);
  video.src=videoUrl;
  document.getElementById('fileName').textContent=file.name;
  dropzone.classList.add('hidden');
  editor.classList.remove('hidden');
  downloadLink.classList.add('hidden');
  statusLabel.textContent='Your original video stays on your device.';
}
input.addEventListener('change',e=>loadVideo(e.target.files[0]));
document.getElementById('changeVideo').addEventListener('click',()=>input.click());
['dragenter','dragover'].forEach(name=>dropzone.addEventListener(name,e=>{e.preventDefault();dropzone.style.borderColor='#b49aff';}));
['dragleave','drop'].forEach(name=>dropzone.addEventListener(name,e=>{e.preventDefault();dropzone.style.borderColor='';}));
dropzone.addEventListener('drop',e=>loadVideo(e.dataTransfer.files[0]));
video.addEventListener('loadedmetadata',()=>{
  startInput.max=video.duration;
  endInput.max=video.duration;
  endInput.value=Math.min(10,video.duration).toFixed(1);
  updateDuration();
});
function updateDuration(){
  const start=Math.max(0,Number(startInput.value)||0);
  const end=Math.max(0,Number(endInput.value)||0);
  durationLabel.textContent=Math.max(0,end-start).toFixed(1)+' seconds';
}
startInput.addEventListener('input',updateDuration);
endInput.addEventListener('input',updateDuration);
function waitForEvent(target,event){return new Promise((resolve,reject)=>{target.addEventListener(event,resolve,{once:true});target.addEventListener('error',reject,{once:true});});}
async function exportClip(){
  if(exporting)return;
  const start=Math.max(0,Number(startInput.value)||0);
  const end=Math.min(video.duration,Number(endInput.value)||0);
  if(!Number.isFinite(video.duration)||end<=start||end>video.duration){statusLabel.textContent='Enter a valid start and end time within the video.';return;}
  if(!video.captureStream||!window.MediaRecorder){statusLabel.textContent='Clip export is not supported in this browser. Try the latest Chrome or Edge.';return;}
  exporting=true;exportButton.disabled=true;exportButton.textContent='Preparing clip…';downloadLink.classList.add('hidden');
  let recorder;let chunks=[];
  try{
    video.pause();
    video.currentTime=start;
    await waitForEvent(video,'seeked');
    const stream=video.captureStream();
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    recorder=new MediaRecorder(stream,mime?{mimeType:mime}:{});
    recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
    const stopped=new Promise(resolve=>recorder.addEventListener('stop',resolve,{once:true}));
    recorder.start(250);
    await video.play();
    statusLabel.textContent='Recording your selected section… Keep this tab open.';
    const remaining=Math.max(0,end-video.currentTime);
    await new Promise(resolve=>{const check=()=>{if(video.currentTime>=end||video.ended){video.pause();resolve();}else requestAnimationFrame(check);};requestAnimationFrame(check);});
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(track=>track.stop());
    const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'});
    if(!blob.size)throw new Error('The browser did not create a video file. Please try again.');
    const url=URL.createObjectURL(blob);
    downloadLink.href=url;
    downloadLink.download='clipstudio-clip.webm';
    downloadLink.classList.remove('hidden');
    statusLabel.textContent='Your clip is ready. Select “Download your clip”.';
  }catch(error){
    if(recorder&&recorder.state!=='inactive')recorder.stop();
    statusLabel.textContent=error.message||'Could not export this clip. Try another video or browser.';
  }finally{
    exporting=false;exportButton.disabled=false;exportButton.textContent='Export clip';
  }
}
exportButton.addEventListener('click',exportClip);