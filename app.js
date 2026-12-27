import samples from "./data/samples.json" with { type: "json" };

const accessKey = "gaogu-pages-unlocked-v1";
const ratingsKey = "gaogu-rating-records-v1";
const positionKey = "gaogu-rating-position-v1";
const scores = [
  ["overall","总体高古感","对画面高古意味的总体判断"],["ancient","古法图式辨识度","传统山水图式在画面中的可辨程度"],["ink","笔墨苍涩度","笔墨的枯涩、老辣与摩擦感"],["structureScore","结构生拙度","山体结体偏离熟滑程式的程度"],["spaceScore","空间疏隔度","空间层次的空阔、疏离与阻隔感"],["colorScore","综合色调古雅度","墨色与设色形成古雅气息的程度"],["strange","奇崛程度","峰峦、结构与视觉秩序的奇异程度"]
];
const choices = [
  ["dominantType","主导类型",["摹古型","生涩型","超逸型","奇崛型","复合型","待判断"]],
  ["structure","山体结构",["规整承古","方折生拙","奇峰异构","简括疏离"]],
  ["composition","构图展开",["横向连续","纵向全景","册页集中"]],
  ["depth","景深重心",["近景主导","中景主导","远景主导","全景复合"]],
  ["moisture","笔墨水分",["枯涩","湿润","干湿相济"]],
  ["texture","主要皴法",["牛毛皴（繁复）","解索皴（疏朗）","长披麻皴","短披麻皴","大斧劈皴","小斧劈皴","折带皴（简洁）","短皴点皴","混合皴法"]],
  ["color","设色类型",["水墨","赭青淡设","浅绛","石色重彩"]],
  ["heavyColor","设色格调",["不适用","浓艳装饰","沉着古雅","无明显倾向","混合倾向","无法判断"]],
  ["issue","图像问题",["无","遮罩影响","清晰度不足","色彩偏差","裁切影响"]]
];
const required=[...scores.map(x=>x[0]),"dominantType","confidence",...choices.slice(1).map(x=>x[0])];
const state={index:0,ratings:JSON.parse(localStorage.getItem(ratingsKey)||"{}"),scale:1,x:0,y:0,pointers:new Map(),pinch:null,dragPointer:null};
const app=document.querySelector("#app");
const done=r=>r&&required.every(k=>r[k]!==undefined&&r[k]!=="");
let floatingCleanup=null;
const cloud=window.GAOGU_CLOUD||{};
const cloudRest=cloud.url&&cloud.key&&!cloud.key.startsWith("请在")?`${cloud.url.replace(/\/$/,"")}/rest/v1/sample_ratings`:null;
let syncStatus=cloudRest?"等待云端同步":"仅本设备保存";
const cloudHeaders=()=>({apikey:cloud.key,Authorization:`Bearer ${cloud.key}`,"Content-Type":"application/json"});
function updateSyncStatus(){const el=document.querySelector(".save-pill");if(el)el.textContent=syncStatus}
async function saveCloudRecord(id,record){if(!cloudRest)return;syncStatus="云端同步中…";updateSyncStatus();try{const response=await fetch(cloudRest,{method:"POST",headers:{...cloudHeaders(),Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({session_id:cloud.session||"gaogu-1123",sample_id:id,record,updated_at:record.updatedAt||new Date().toISOString()})});if(!response.ok)throw new Error(`HTTP ${response.status}`);syncStatus="已同步到云端"}catch(error){console.warn("云端保存失败",error);syncStatus="本地已保存，等待联网"}updateSyncStatus()}
async function hydrateCloud(){if(!cloudRest){updateSyncStatus();return}syncStatus="正在读取云端评分…";updateSyncStatus();try{const url=`${cloudRest}?session_id=eq.${encodeURIComponent(cloud.session||"gaogu-1123")}&select=sample_id,record,updated_at`;const response=await fetch(url,{headers:cloudHeaders()});if(!response.ok)throw new Error(`HTTP ${response.status}`);const rows=await response.json();for(const row of rows){const remote=row.record||{};const local=state.ratings[row.sample_id];if(!local||new Date(remote.updatedAt||row.updated_at||0)>new Date(local.updatedAt||0))state.ratings[row.sample_id]=remote}localStorage.setItem(ratingsKey,JSON.stringify(state.ratings));syncStatus=`云端已连接 · ${rows.filter(row=>samples.some(s=>s.id===row.sample_id)).length} 条`;render()}catch(error){console.warn("云端读取失败",error);syncStatus="本地已保存，云端待连接";updateSyncStatus()}}

function gate(){app.innerHTML=`<main class="gate"><section class="gate-card"><div class="seal">古</div><p class="gate-kicker">博士论文第四章 · 人工预筛</p><h1>17世纪山水画<br>高古评议</h1><p class="gate-intro">输入四位访问码，进入绘画样本评分。评分进度保存在本设备浏览器中。</p><form id="gate-form"><label for="code">访问码</label><input id="code" inputmode="numeric" maxlength="4" placeholder="请输入四位数字" autofocus /><p class="gate-error" id="gate-error"></p><button>进入评分</button></form><p class="gate-foot">访问码：1123</p></section></main>`;document.querySelector("#gate-form").addEventListener("submit",e=>{e.preventDefault();if(document.querySelector("#code").value==="1123"){localStorage.setItem(accessKey,"yes");location.reload()}else document.querySelector("#gate-error").textContent="访问码有误，请重新输入"})}
function field(title,opts,key){const help=key==="heavyColor"?`<p class="field-hint" id="color-style-help">本栏与设色类型分别判断，浅绛、赭青淡设和石色重彩均可填写。</p><details class="field-guide"><summary>查看选项说明</summary><p>沉着古雅、浓艳装饰：按全幅设色的主导格调选择，用色浓淡不自动决定格调。无明显倾向：两类均未形成主导。混合倾向：不同区域呈现不同格调。无法判断：清晰度或偏色影响辨识，并在“图像问题”中注明。不适用：纯水墨等缺少可辨设色的情形。</p></details>`:"";return `<fieldset class="choice-group"${key==="heavyColor"?` aria-describedby="color-style-help"`:""}><legend>${title}</legend>${help}<div class="choice-buttons ${opts.length===5?"compact":""}">${opts.map(o=>`<button data-key="${key}" data-value="${o}" class="${String(state.ratings[samples[state.index].id]?.[key]??"")===o?"selected":""}">${o}</button>`).join("")}</div></fieldset>`}
function cardTitle(n,t,s){return `<div class="card-title"><span>${n}</span><div><h3>${t}</h3><p>${s}</p></div></div>`}
function render(){const sample=samples[state.index],r=state.ratings[sample.id]||{};const completed=samples.filter(s=>done(state.ratings[s.id])).length;const portrait=sample.height/sample.width>1.35;app.innerHTML=`<main><header class="topbar"><div class="brand"><div class="seal">古</div><div><p class="eyebrow">博士论文第四章 · 人工预筛</p><h1>17世纪山水画高古评议</h1></div></div><div class="actions"><a class="quiet" href="./round2/">第二轮84件</a><button class="quiet" id="export">导出备份</button><span class="save-pill">${syncStatus}</span></div></header><div class="scope">本页只判断绘画内容。题款、题跋、题签与钤印进入文本证据链，不参与画面评分。</div><div class="workspace"><aside class="sidebar"><div class="side-head"><div><span>总体进度</span><strong>${completed}<small> / ${samples.length}</small></strong></div><div class="track"><i style="width:${completed/samples.length*100}%"></i></div></div><div class="grid">${samples.map((s,i)=>`<button data-sample="${i}" class="${i===state.index?"active":""} ${done(state.ratings[s.id])?"done":""}">${done(state.ratings[s.id])?"✓":i+1}</button>`).join("")}</div><div class="side-foot">共享评分网页 · 访问码 1123</div></aside><section class="stage"><div class="sample-head"><div><p class="sample-count">样本 ${state.index+1} / ${samples.length}</p><h2>${sample.blindCode}</h2></div><button class="nav-button" id="toggle-nav">样本导航</button></div><div class="columns"><section class="image-panel"><div class="viewer${portrait?" portrait":""}" id="viewer"><div class="canvas" id="canvas"><img id="art" src="${sample.preview}" alt="${sample.blindCode}画心" /></div><div class="tools"><button id="minus">−</button><span id="zoom">100%</span><button id="plus">＋</button><button id="reset">↺</button><button id="full">⛶</button></div><div class="hint">滚轮或双指缩放 · 按住左键或单指拖动画面</div></div><details class="meta"><summary>作品信息（评分后查阅）</summary><dl><div><dt>作者</dt><dd>${sample.author}</dd></div><div><dt>题名</dt><dd>《${sample.title}》</dd></div><div><dt>纪年</dt><dd>${sample.dating}</dd></div><div><dt>材质幅式</dt><dd>${sample.material}</dd></div><div><dt>藏馆</dt><dd>${sample.museum}</dd></div></dl></details></section><section class="form"><div class="card">${cardTitle("一","七级画面评分","1为最低，7为最高。各项独立判断。")}${scores.map(([k,l,h])=>`<div class="score-row"><div><strong>${l}</strong><small>${h}</small></div><div class="score-buttons">${[1,2,3,4,5,6,7].map(v=>`<button data-key="${k}" data-value="${v}" class="${r[k]===v?"selected":""}">${v}</button>`).join("")}</div></div>`).join("")}</div><div class="card">${cardTitle("二","类型与判断信心","选择最能概括画面高古生成方式的一项。")}${field("主导类型",choices[0][2],"dominantType")}${field("判断信心",["1","2","3","4","5"],"confidence")}</div><div class="card">${cardTitle("三","画面特征标注","每栏选择最突出的画面特征。")}${choices.slice(1).map(x=>field(x[1],x[2],x[0])).join("")}</div><div class="card note-card"><label>补充说明（可空）</label><textarea id="note">${r.note||""}</textarea></div></section></div><nav class="bottom"><button id="prev" ${state.index===0?"disabled":""}>上一件</button><div>${done(r)?"本件已完成":"本件可继续填写"}</div><button id="next" ${state.index===samples.length-1?"disabled":""}>下一件</button></nav></section></div></main>`;bind(sample);updateSyncStatus()}
function save(k,v){const id=samples[state.index].id;state.ratings[id]={...(state.ratings[id]||{}),...(k==="texture"?{textureOptionsVersion:"v1.0.3"}:{}),[k]:v,updatedAt:new Date().toISOString()};localStorage.setItem(ratingsKey,JSON.stringify(state.ratings));state.scale=1;state.x=0;state.y=0;syncStatus=cloudRest?"云端同步中…":"本地已保存";render();saveCloudRecord(id,state.ratings[id])}
function bind(sample){document.querySelectorAll("[data-key]").forEach(b=>b.addEventListener("click",()=>save(b.dataset.key,isNaN(b.dataset.value)?b.dataset.value:Number(b.dataset.value))));document.querySelectorAll("[data-sample]").forEach(b=>b.addEventListener("click",()=>{state.index=Number(b.dataset.sample);localStorage.setItem(positionKey,samples[state.index].id);resetViewerState();render()}));document.querySelector("#prev")?.addEventListener("click",()=>{state.index--;localStorage.setItem(positionKey,samples[state.index].id);resetViewerState();render()});document.querySelector("#next")?.addEventListener("click",()=>{state.index++;localStorage.setItem(positionKey,samples[state.index].id);resetViewerState();render()});document.querySelector("#note")?.addEventListener("change",e=>save("note",e.target.value));document.querySelector("#export")?.addEventListener("click",()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(state.ratings,null,2)],{type:"application/json"}));a.download="高古样本评分备份.json";a.click()});document.querySelector("#toggle-nav")?.addEventListener("click",()=>document.querySelector(".sidebar")?.classList.toggle("open"));const img=document.querySelector("#art"),canvas=document.querySelector("#canvas"),viewer=document.querySelector("#viewer"),zoomLabel=document.querySelector("#zoom");let source=sample.preview;const zoom=n=>{const next=Math.max(1,Math.min(8,n));state.scale=next;const nextSource=state.scale>1.05?sample.image:sample.preview;if(nextSource!==source){source=nextSource;img.src=source}img.style.transform=`translate3d(${state.x}px,${state.y}px,0) scale(${state.scale})`;zoomLabel.textContent=Math.round(state.scale*100)+"%"};document.querySelector("#minus").onclick=()=>zoom(state.scale/1.25);document.querySelector("#plus").onclick=()=>zoom(state.scale*1.25);document.querySelector("#reset").onclick=()=>{state.x=state.y=0;zoom(1)};document.querySelector("#full").onclick=()=>viewer.requestFullscreen?.();canvas.onwheel=e=>{e.preventDefault();zoom(state.scale*(e.deltaY>0?.88:1.14))};const activePointers=new Map();let lastPoint=null;let pinchStart=null;const distance=()=>{const pts=[...activePointers.values()];return pts.length<2?0:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)};canvas.onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY,type:e.pointerType});canvas.setPointerCapture?.(e.pointerId);if(activePointers.size===2){pinchStart={distance:distance(),scale:state.scale};lastPoint=null}else if(activePointers.size===1){lastPoint={id:e.pointerId,x:e.clientX,y:e.clientY}}};canvas.onpointermove=e=>{if(!activePointers.has(e.pointerId))return;activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY,type:e.pointerType});if(activePointers.size>=2&&pinchStart){const d=distance();if(d>0)zoom(pinchStart.scale*d/pinchStart.distance);return}if(!lastPoint||lastPoint.id!==e.pointerId||state.scale<=1)return;state.x+=e.clientX-lastPoint.x;state.y+=e.clientY-lastPoint.y;lastPoint={id:e.pointerId,x:e.clientX,y:e.clientY};zoom(state.scale)};const endPointer=e=>{activePointers.delete(e.pointerId);canvas.releasePointerCapture?.(e.pointerId);if(activePointers.size<2)pinchStart=null;if(activePointers.size===0)lastPoint=null};canvas.onpointerup=endPointer;canvas.onpointercancel=endPointer;canvas.onpointerleave=e=>{if(e.pointerType==="mouse"&&activePointers.has(e.pointerId))endPointer(e)};canvas.oncontextmenu=e=>e.preventDefault()}
function resetViewerState(){state.scale=1;state.x=0;state.y=0;state.pointers=new Map();state.pinch=null;state.dragPointer=null;window.scrollTo(0,0)}
if(localStorage.getItem(accessKey)==="yes"){render();hydrateCloud();window.addEventListener("online",hydrateCloud)}else gate();

function enhanceViewer(viewer){
  if(!viewer||viewer.dataset.enhanced==="yes")return;
  viewer.dataset.enhanced="yes";
  const sample=samples[state.index];
  const canvas=viewer.querySelector("#canvas"),img=viewer.querySelector("#art"),full=viewer.querySelector("#full");
  if(!canvas||!img)return;
  const panel=viewer.closest(".image-panel");
  let spacer=null;
  let floatTrigger=0;
  if(panel){
    floatingCleanup?.();
    spacer=document.createElement("div");
    spacer.className="image-panel-spacer";
    spacer.setAttribute("aria-hidden","true");
    panel.parentElement?.insertBefore(spacer,panel);
    const syncFloating=()=>{
      const narrow=window.matchMedia("(max-width:1120px)").matches;
      const shouldFloat=narrow&&window.scrollY>floatTrigger;
      if(shouldFloat&&!panel.classList.contains("is-floating")){
        spacer.style.height=`${panel.offsetHeight}px`;
        spacer.classList.add("is-active");
        panel.classList.add("is-floating");
      }else if(!shouldFloat&&panel.classList.contains("is-floating")){
        panel.classList.remove("is-floating");
        spacer.classList.remove("is-active");
      }
      if(!narrow){panel.classList.remove("is-floating");spacer.classList.remove("is-active")}
    };
    const measureFloating=()=>{
      const wasFloating=panel.classList.contains("is-floating");
      if(wasFloating){panel.classList.remove("is-floating");spacer.classList.remove("is-active")}
      floatTrigger=panel.getBoundingClientRect().bottom+window.scrollY-8;
      spacer.style.height=`${panel.offsetHeight}px`;
      syncFloating();
    };
    requestAnimationFrame(measureFloating);
    window.addEventListener("scroll",syncFloating,{passive:true});
    window.addEventListener("resize",measureFloating,{passive:true});
    floatingCleanup=()=>{
      window.removeEventListener("scroll",syncFloating);
      window.removeEventListener("resize",measureFloating);
    };
  }
  const exit=document.createElement("button");
  exit.type="button";
  exit.id="exit-full";
  exit.className="exit-full";
  exit.textContent="退出全屏";
  exit.setAttribute("aria-label","退出全屏");
  exit.hidden=true;
  viewer.appendChild(exit);
  const previewUrl=new URL(sample.preview,document.baseURI).href;
  const detailUrl=new URL(sample.image||sample.preview,document.baseURI).href;
  let currentSource=previewUrl;
  let detailState="idle";
  if(img.src!==previewUrl)img.src=previewUrl;
  let fitWidth=0,fitHeight=0;
  const applyTransform=()=>{
    img.style.width=`${Math.max(1,fitWidth*state.scale)}px`;
    img.style.height=`${Math.max(1,fitHeight*state.scale)}px`;
    img.style.transform=`translate(-50%,-50%) translate3d(${state.x}px,${state.y}px,0)`;
    const label=viewer.querySelector("#zoom");
    if(label)label.textContent=Math.round(state.scale*100)+"%";
  };
  const fitImage=()=>{
    const naturalWidth=img.naturalWidth||Number(sample.width)||1;
    const naturalHeight=img.naturalHeight||Number(sample.height)||1;
    const rect=canvas.getBoundingClientRect();
    const maxWidth=Math.max(20,rect.width-24),maxHeight=Math.max(20,rect.height-24);
    const ratio=Math.min(maxWidth/naturalWidth,maxHeight/naturalHeight);
    fitWidth=Math.max(1,naturalWidth*ratio);
    fitHeight=Math.max(1,naturalHeight*ratio);
    img.style.maxWidth="none";
    img.style.maxHeight="none";
    img.style.objectFit="contain";
    img.style.transformOrigin="center center";
    applyTransform();
  };
  const preloadDetail=()=>{
    if(detailState!=="idle"||detailUrl===previewUrl)return;
    detailState="loading";
    const probe=new Image();
    probe.onload=()=>{
      detailState="ready";
      if(state.scale>1.05&&currentSource!==detailUrl){
        currentSource=detailUrl;
        img.src=detailUrl;
      }
    };
    probe.onerror=()=>{detailState="failed"};
    probe.src=detailUrl;
  };
  img.addEventListener("error",()=>{
    if(currentSource===detailUrl){
      detailState="failed";
      currentSource=previewUrl;
      img.src=previewUrl;
      fitImage();
    }
  });
  const setZoom=n=>{
    state.scale=Math.max(1,Math.min(8,n));
    if(state.scale>1.05)preloadDetail();
    else if(currentSource!==previewUrl){currentSource=previewUrl;img.src=previewUrl}
    fitImage();
    applyTransform();
  };
  img.addEventListener("load",fitImage,{passive:true});
  if(img.complete)fitImage();
  if(window.ResizeObserver){const observer=new ResizeObserver(fitImage);observer.observe(canvas)}
  const minus=viewer.querySelector("#minus"),plus=viewer.querySelector("#plus"),reset=viewer.querySelector("#reset");
  if(minus)minus.onclick=()=>setZoom(state.scale/1.25);
  if(plus)plus.onclick=()=>setZoom(state.scale*1.25);
  if(reset)reset.onclick=()=>{state.x=0;state.y=0;setZoom(1)};
  canvas.onwheel=e=>{e.preventDefault();setZoom(state.scale*(e.deltaY>0?.88:1.14))};
  const activePointers=new Map();
  let drag=null,pinch=null;
  const distance=()=>{const pts=[...activePointers.values()];return pts.length<2?0:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)};
  canvas.onpointerdown=e=>{
    if(e.pointerType==="mouse"&&e.button!==0)return;
    e.preventDefault();
    activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture?.(e.pointerId);
    if(activePointers.size===2){pinch={distance:distance(),scale:state.scale};drag=null}
    else drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.classList.add("is-dragging");
  };
  canvas.onpointermove=e=>{
    if(!activePointers.has(e.pointerId))return;
    activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(activePointers.size>=2&&pinch){const d=distance();if(d>0)setZoom(pinch.scale*d/pinch.distance);return}
    if(!drag||drag.id!==e.pointerId||state.scale<=1)return;
    state.x+=e.clientX-drag.x;
    state.y+=e.clientY-drag.y;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    applyTransform();
  };
  const endPointer=e=>{
    activePointers.delete(e.pointerId);
    canvas.releasePointerCapture?.(e.pointerId);
    if(activePointers.size<2)pinch=null;
    if(activePointers.size===1){const [id,p]=activePointers.entries().next().value;drag={id,x:p.x,y:p.y}}
    else drag=null;
    if(activePointers.size===0)canvas.classList.remove("is-dragging");
  };
  canvas.onpointerup=endPointer;
  canvas.onpointercancel=endPointer;
  canvas.oncontextmenu=e=>e.preventDefault();
  const isFullscreen=()=>document.fullscreenElement===viewer||document.webkitFullscreenElement===viewer;
  const syncFullscreen=()=>{const active=isFullscreen();exit.hidden=!active;viewer.classList.toggle("is-fullscreen",active);fitImage()};
  const enterFullscreen=()=>{const request=viewer.requestFullscreen||viewer.webkitRequestFullscreen;if(request)Promise.resolve(request.call(viewer)).catch(()=>{})};
  const leaveFullscreen=()=>{const leave=document.exitFullscreen||document.webkitExitFullscreen;if(leave)Promise.resolve(leave.call(document)).catch(()=>{})};
  if(full)full.onclick=enterFullscreen;
  exit.onclick=leaveFullscreen;
  document.onfullscreenchange=syncFullscreen;
  document.onwebkitfullscreenchange=syncFullscreen;
  syncFullscreen();
}

const viewerObserver=new MutationObserver(()=>enhanceViewer(document.querySelector("#viewer")));
viewerObserver.observe(app,{childList:true,subtree:true});
enhanceViewer(document.querySelector("#viewer"));


