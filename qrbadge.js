/* "Scan me" QR badge for Workshop 2 example pages. Shows a small QR button; tap it for a large QR (projector) */
(function(){var s=document.currentScript;if(!s||document.getElementById('qrb-btn'))return;
var D=s.dataset,n=+D.n,h=D.qr,u=D.url,t=D.title||document.title,b=2,z=n+2*b,d='',x,y,i,r;
function bit(k){return parseInt(h.charAt(k>>2),16)>>(3-(k&3))&1}
for(y=0;y<n;y++){x=0;while(x<n){if(bit(y*n+x)){i=x;while(x<n&&bit(y*n+x))x++;d+='M'+(i+b)+' '+(y+b)+'h'+(x-i)+'v1h-'+(x-i)+'z'}else x++}}
var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+z+' '+z+'" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="'+z+'" height="'+z+'" fill="#fff"/><path fill="#000" d="'+d+'"/></svg>';
function esc(v){return String(v).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var st=document.createElement('style');st.textContent=
'#qrb-btn{position:fixed;right:10px;bottom:10px;z-index:2147483000;display:flex;align-items:center;gap:5px;background:#fff;color:#1f2a1f;border:1px solid #9aa79a;border-radius:8px;padding:4px 7px 4px 4px;font:600 12px/1.1 Segoe UI,Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2);cursor:pointer;opacity:.95}'+
'#qrb-btn svg{width:36px;height:36px;display:block}'+
'#qrb-pop{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.62);display:none;align-items:center;justify-content:center;padding:16px}#qrb-pop.on{display:flex}'+
'#qrb-card{background:#fff;color:#1f2a1f;border-radius:12px;padding:16px 20px;text-align:center;max-width:94vw;max-height:96vh;overflow:auto;font-family:Segoe UI,Arial,sans-serif}'+
'#qrb-card svg{width:min(62vmin,440px);height:min(62vmin,440px);display:block;margin:6px auto}'+
'#qrb-card h3{margin:0 0 4px;font-size:19px}#qrb-card p{margin:4px 0;font-size:14px}#qrb-card code{font-size:16px;font-weight:600;word-break:break-all}'+
'#qrb-card button{margin-top:8px;background:#2e6b3a;color:#fff;border:0;border-radius:6px;padding:8px 18px;font-size:15px;cursor:pointer}'+
'@media print{#qrb-btn,#qrb-pop{display:none!important}}:xr-overlay #qrb-btn{display:none}';
document.head.appendChild(st);
var btn=document.createElement('button');btn.id='qrb-btn';btn.type='button';btn.title='QR code: open this page on a phone';btn.innerHTML=svg+'<span>Scan<br>me</span>';
var pop=document.createElement('div');pop.id='qrb-pop';
pop.innerHTML='<div id="qrb-card"><h3>'+esc(t)+'</h3><p>Scan with your phone camera to open this page<br><i>Changanua kwa kamera ya simu yako kufungua ukurasa huu</i></p>'+svg+'<p><code>'+esc(u.replace(/^https?:\/\//,''))+'</code></p><button type="button">Close / Funga</button></div>';
function close(){pop.classList.remove('on')}
btn.onclick=function(){pop.classList.add('on')};pop.onclick=function(e){if(e.target===pop||e.target.tagName==='BUTTON')close()};
document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
function add(){document.body.appendChild(btn);document.body.appendChild(pop);if(/[?&]qr=1/.test(location.search))pop.classList.add('on')}
if(document.body)add();else document.addEventListener('DOMContentLoaded',add);})();
