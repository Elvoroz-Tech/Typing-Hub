/**
 * Visitor counting, part 1 (v2.11.0): a tiny plain-ES5 script inlined in the <head> of every page.
 *
 * Why inline (and not only the React component as in v2.10.0): the React counter only ran after the whole app had
 * downloaded and hydrated. On slow phones many visitors read a page and leave before that, and a browser that can't
 * run the app's JavaScript at all was never counted. This script runs while the HTML is still loading, needs no
 * framework and works in very old browsers, so every real page load is counted.
 *
 * It owns everything: the visitor id (localStorage `th.v.id`), the visit id (`th.v.s`, renews after 30 min idle,
 * shared by tabs), the `view` beacon and the `leave` beacon with the visible time. It exposes `window.__thv` so
 * src/components/analytics/VisitTracker.tsx can report client-side page changes (`__thv.view(path)`) and mark that
 * the app started (`__thv.app = true`, sent with `leave` → Admin → Visitors → Counting check).
 *
 * Rules: no cookies, no fingerprinting, nothing sent anywhere except /api/presence; admin pages are never counted.
 * Keep it ES5 (no arrow functions, let/const, template strings, optional chaining) — tests/visitors.test.ts checks.
 */
export const visitScript = `(function(){try{
var W=window,D=document,N=navigator,EP="/api/presence",VID="th.v.id",SES="th.v.s",IDLE=18e5;
if(W.__thv)return;
var mem={};
function get(k){try{var r=W.localStorage.getItem(k);return r?JSON.parse(r):null}catch(e){return mem[k]||null}}
function put(k,v){mem[k]=v;try{W.localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function rid(){var s="",i,a;try{a=new Uint8Array(16);(W.crypto||W.msCrypto).getRandomValues(a)}catch(e){a=[];for(i=0;i<16;i++)a.push(Math.floor(Math.random()*256))}
for(i=0;i<16;i++){var x=a[i].toString(36);s+=(x.length<2?"0":"")+x}return s.slice(0,24)}
var ok=/^[a-zA-Z0-9_-]{16,40}$/;
function now(){return new Date().getTime()}
function send(body,beacon,done){var s=JSON.stringify(body);
if(beacon&&N.sendBeacon){try{if(N.sendBeacon(EP,new Blob([s],{type:"application/json"})))return}catch(e){}}
try{if(W.fetch){W.fetch(EP,{method:"POST",headers:{"Content-Type":"application/json"},body:s,keepalive:true,credentials:"same-origin"}).then(function(r){return r.ok?r.json():null}).then(function(r){if(done)done(r)},function(){});return}
var x=new XMLHttpRequest();x.open("POST",EP,!beacon);x.setRequestHeader("Content-Type","application/json");
x.onreadystatechange=function(){if(x.readyState===4&&done){try{done(JSON.parse(x.responseText))}catch(e){}}};x.send(s)}catch(e){}}
var T={path:null,app:false,cur:null,sent:0};
function vis(){var c=T.cur;if(!c)return;if(D.visibilityState==="hidden"){if(c.on){c.ms+=now()-c.at;c.on=false}}else{c.at=now();c.on=true}}
function leave(){var c=T.cur;T.cur=null;if(!c)return;var ms=c.ms+(c.on?now()-c.at:0);if(ms>216e5)ms=216e5;if(ms<0)ms=0;ms=Math.round(ms);
if(c.pv)send({t:"leave",pv:c.pv,sid:c.sid,ms:ms,a:!!T.app},true);else c.gone=ms}
function view(path,first){path=String(path||"/").split("?")[0].split("#")[0]||"/";
if(path===T.path&&T.cur)return;leave();T.path=path;if(path.indexOf("/admin")===0)return;
var vid=get(VID);if(typeof vid!=="string"||!ok.test(vid)){vid=rid();put(VID,vid)}
var ses=get(SES),t=now(),fresh=!ses||typeof ses.id!=="string"||!ok.test(ses.id)||!ses.last||t-ses.last>IDLE;
if(fresh)ses={id:rid(),last:t};ses.last=t;put(SES,ses);
var q={};try{var p=W.location.search.replace(/^\\?/,"").split("&");for(var i=0;i<p.length;i++){var kv=p[i].split("=");if(kv[0])q[decodeURIComponent(kv[0])]=decodeURIComponent((kv[1]||"").replace(/\\+/g," "))}}catch(e){}
var ref=D.referrer||"",o=W.location.protocol+"//"+W.location.host;if(!fresh||ref.indexOf(o)===0)ref="";
var sc=W.screen||{},b={t:"view",vid:vid,sid:ses.id,path:path.slice(0,300),title:"",ref:ref.slice(0,500),
w:Math.round(sc.width||W.innerWidth||0),h:Math.round(sc.height||W.innerHeight||0),lang:String(N.language||N.userLanguage||"").slice(0,20),tz:"",wd:!!N.webdriver};
if(b.w>1e4)b.w=1e4;if(b.h>1e4)b.h=1e4;
try{b.tz=String(Intl.DateTimeFormat().resolvedOptions().timeZone||"").slice(0,60)}catch(e){}
if(fresh&&q.utm_source)b.utm={source:q.utm_source.slice(0,80),medium:(q.utm_medium||"").slice(0,80),campaign:(q.utm_campaign||"").slice(0,120)};
var c={pv:null,sid:ses.id,ms:0,at:now(),on:D.visibilityState!=="hidden"};T.cur=c;T.sent++;
function go(){b.title=String(D.title||"").slice(0,200);send(b,false,function(r){if(r&&r.pv){c.pv=r.pv;if(c.gone!==undefined)send({t:"leave",pv:c.pv,sid:c.sid,ms:c.gone,a:!!T.app},true)}})}
if(!first)setTimeout(go,300);else if(D.readyState==="loading")D.addEventListener("DOMContentLoaded",go);else go()}
T.view=function(p){view(p,false)};T.leave=leave;W.__thv=T;
D.addEventListener("visibilitychange",vis);
W.addEventListener("pagehide",leave);
W.addEventListener("pageshow",function(e){if(e&&e.persisted){T.path=null;view(W.location.pathname,true)}});
view(W.location.pathname,true);
}catch(e){}})();`;
