import {api} from "./api.js?v=my78g94e";
const uid=new URLSearchParams(location.search).get("uid");
const video=document.querySelector("video");
let hls;
let failed=false;
function notify(status){
  if(window.parent!==window)window.parent.postMessage({type:"sport-player",status},location.origin);
}
function fail(){
  if(failed)return;
  failed=true;
  hls?.destroy();
  notify("unavailable");
}
const action=document.querySelector("button");
function showAction(play){
  action.classList.toggle("play",play);
  action.textContent=play?"▶ پخش ویدیو":"فعال کردن صدا";
  action.hidden=false;
}
async function autoplay(){
  try{await video.play()}
  catch(error){
    if(failed||error.name==="AbortError")return;
    if(error.name!=="NotAllowedError")return showAction(true);
    video.muted=true;
    try{
      await video.play();
      if(video.muted)showAction(false);
    }catch{showAction(true)}
  }
}
action.addEventListener("click",()=>{
  action.hidden=true;
  video.muted=false;
  if(video.paused)video.play().catch(()=>showAction(true));
});
video.addEventListener("volumechange",()=>{if(!video.muted)action.hidden=true});
video.addEventListener("playing",()=>{if(!video.muted)action.hidden=true;else if(action.classList.contains("play"))showAction(false)});
video.addEventListener("error",fail);
video.addEventListener("loadedmetadata",()=>{
  if(failed)return;
  notify("ready");
  void autoplay();
},{once:true});
window.addEventListener("pagehide",()=>{video.pause();hls?.destroy()});
async function start(){
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(uid||""))return fail();
  const data=await api("/api/video-embed/"+encodeURIComponent(uid)+"/stream",{timeoutMs:8000});
  if(!data?.available)return fail();
  const src=new URL(data.src);
  if(src.origin!=="https://www.aparat.com"||src.pathname!=="/api/v0/videos/"+uid+"/manifest.m3u8")return fail();
  if(video.canPlayType("application/vnd.apple.mpegurl"))video.src=src.href;
  else if(window.Hls?.isSupported()){
    hls=new window.Hls({enableWorker:false,capLevelToPlayerSize:true,maxBufferLength:20});
    hls.on(window.Hls.Events.ERROR,(_,error)=>{if(error.fatal)fail()});
    hls.loadSource(src.href);
    hls.attachMedia(video);
  }else fail();
}
start().catch(fail);
