import {api} from "./api.js?v=my77sywu";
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
video.addEventListener("error",fail);
video.addEventListener("loadedmetadata",()=>{
  if(failed)return;
  notify("ready");
  video.play().catch(()=>{}); // Keep native controls if autoplay is blocked.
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
