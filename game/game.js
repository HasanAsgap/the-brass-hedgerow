"use strict";
const cv=document.getElementById('game'),ctx=cv.getContext('2d');
const mm=document.getElementById('minimap'),mmx=mm.getContext('2d');
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let levelIdx=Math.min(8,Math.max(0,(parseInt(params.get('level')||'1')-1)||0));
let unlocked=parseInt(localStorage.getItem('bh-unlocked')||'0');
let best=parseInt(localStorage.getItem('bh-best')||'0');
let score=0,state='play',soundOn=false,audio=null,shake=0,flash=0,time=0;
let M,cell,ox,oy,player,wardens,keysLeft,pollenLeft,markers,seen,hearts,timer,pulseT,pulseCd,stamina,invuln,msg,msgT;
const keysDown={};
function beep(f,d=0.09,type='sine',g=0.05){if(!soundOn)return;try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),v=audio.createGain();o.type=type;o.frequency.value=f;v.gain.setValueAtTime(g,audio.currentTime);v.gain.exponentialRampToValueAtTime(0.001,audio.currentTime+d);o.connect(v).connect(audio.destination);o.start();o.stop(audio.currentTime+d);}catch(e){}}
function loadLevel(i,keepScore){
  levelIdx=i;M=MazeCore.generate(i);
  cell=Math.floor(Math.min(cv.width/M.cols,cv.height/M.rows));
  ox=Math.floor((cv.width-cell*M.cols)/2);oy=Math.floor((cv.height-cell*M.rows)/2);
  player={x:M.start.x,y:M.start.y,px:(M.start.x+.5)*cell,py:(M.start.y+.5)*cell,dir:1,walk:0};
  wardens=M.wardens.map((w,j)=>({x:w.x,y:w.y,px:(w.x+.5)*cell,py:(w.y+.5)*cell,path:[],pi:0,speed:1.55+i*0.14,seed:j*37+11,wait:j*0.7}));
  keysLeft=M.keys.map(k=>({...k,taken:false}));pollenLeft=M.pollen.map(p=>({...p,taken:false}));
  markers=[];seen=new Set();hearts=3;timer=M.level.time;pulseT=0;pulseCd=0;stamina=1;invuln=0;state='play';
  if(!keepScore)score=0;
  msg=M.level.name+' — find '+M.keys.length+' seed-keys';msgT=3.2;
  $('banner').className='hidden';updateHud();
}
function cellOf(px,py){return{x:Math.floor(px/cell),y:Math.floor(py/cell)}}
function solid(cx,cy){return cx<0||cy<0||cx>=M.cols||cy>=M.rows||M.grid[cy][cx]===1}
function moveActor(a,dx,dy){const r=cell*0.32;
  let nx=a.px+dx;if(![[-r,-r],[r,-r],[-r,r],[r,r]].some(([ox2,oy2])=>solid(Math.floor((nx+ox2)/cell),Math.floor((a.py+oy2)/cell))))a.px=nx;
  let ny=a.py+dy;if(![[-r,-r],[r,-r],[-r,r],[r,r]].some(([ox2,oy2])=>solid(Math.floor((a.px+ox2)/cell),Math.floor((ny+oy2)/cell))))a.py=ny;
  const c=cellOf(a.px,a.py);a.x=c.x;a.y=c.y;}
function hurt(why){if(invuln>0||state!=='play')return;hearts--;flash=0.5;shake=10;beep(130,0.25,'sawtooth',0.07);
  if(hearts<=0){state='over';showBanner('THE GARDEN CLAIMS YOU',why+' The hedges close over the path… but every garden can be walked again. Score '+score+'.','Press R to retry this garden');}
  else{msg=why+' ' +hearts+(hearts===1?' heart':' hearts')+' left — back to the gatehouse.';msgT=3;
    player.px=(M.start.x+.5)*cell;player.py=(M.start.y+.5)*cell;invuln=2;}
  updateHud();}
function showBanner(t,p,cta){const b=$('banner');b.innerHTML='<h2>'+t+'</h2><p>'+p+'</p><div class="cta">'+cta+'</div>';b.className='';}
function winLevel(){const bonus=Math.round(timer)*5+hearts*100;score+=bonus;beep(660,.15);setTimeout(()=>beep(880,.2),140);
  unlocked=Math.max(unlocked,Math.min(8,levelIdx+1));localStorage.setItem('bh-unlocked',unlocked);
  if(score>best){best=score;localStorage.setItem('bh-best',best);}
  if(levelIdx===8){state='campaign';showBanner('❦ HEART OF THE HEDGEROW ❦','You turn the last seed-key. Nine gardens bloom at once behind you, the beetle wardens bow their brass heads, and the way out stands open in the morning light.<br><b>Final score '+score+'</b> · time & heart bonus +'+bonus,'Press Enter to walk the gardens again');}
  else{state='won';showBanner('GARDEN OPEN','The brass gate swings wide. Pollen gathered, wardens outwitted, seed-keys spent.<br><b>Score '+score+'</b> · time & heart bonus +'+bonus,'Press Enter — next: '+MazeCore.LEVELS[levelIdx+1].name);}
  updateHud();}
function updateHud(){const L=M.level;$('lvlName').textContent=L.name;
  $('hearts').textContent='♥'.repeat(Math.max(0,hearts))+'♡'.repeat(Math.max(0,3-hearts));
  $('timer').textContent=Math.floor(Math.max(0,timer)/60)+':'+String(Math.floor(Math.max(0,timer)%60)).padStart(2,'0');
  $('keys').textContent=keysLeft.filter(k=>k.taken).length+' / '+keysLeft.length;
  $('pollen').textContent=pollenLeft.filter(p=>p.taken).length+' / '+pollenLeft.length;
  $('garden').textContent=(levelIdx+1)+' / 9';
  $('hScore').textContent='SCORE '+score;$('hBest').textContent='BEST '+Math.max(best,score);
  $('hSound').textContent='SOUND '+(soundOn?'ON':'OFF')+' [Q]';
  $('stamina').style.width=(stamina*100)+'%';
  $('pulse').style.width=(pulseCd<=0?100:(1-pulseCd/12)*100)+'%';
  $('pulseCd').textContent=pulseCd<=0?'ready':Math.ceil(pulseCd)+'s';}
function wardenStep(w,dt){if(w.wait>0){w.wait-=dt;return;}
  if(!w.path.length||w.pi>=w.path.length){
    const dist=Math.abs(w.x-player.x)+Math.abs(w.y-player.y);
    let target;
    if(dist<=9&&state==='play')target={x:player.x,y:player.y};
    else{const r=MazeCore.rng((w.seed*1000+Math.floor(time*2)+w.x*31+w.y*17)>>>0);
      const opts=[];for(let y=1;y<M.rows-1;y++)for(let x=1;x<M.cols-1;x++)if(M.grid[y][x]===0)opts.push({x,y});
      target=opts[Math.floor(r()*opts.length)];}
    w.path=MazeCore.pathTo(M.grid,{x:w.x,y:w.y},target)||[];w.pi=1;
    if(w.path.length<2){w.path=[];return;}}
  const t=w.path[w.pi],tx=(t.x+.5)*cell,ty=(t.y+.5)*cell;
  const dx=tx-w.px,dy=ty-w.py,d=Math.hypot(dx,dy),sp=w.speed*cell*dt;
  if(d<sp){w.px=tx;w.py=ty;w.x=t.x;w.y=t.y;w.pi++;}else{w.px+=dx/d*sp;w.py+=dy/d*sp;}
  if(state==='play'&&Math.hypot(w.px-player.px,w.py-player.py)<cell*0.55)hurt('A beetle warden caught you!');}
function update(dt){time+=dt;if(msgT>0)msgT-=dt;if(flash>0)flash-=dt;if(shake>0)shake=Math.max(0,shake-dt*26);
  if(state!=='play')return;
  timer-=dt;if(timer<=0){timer=M.level.time;hurt('The garden clock ran out!');}
  if(invuln>0)invuln-=dt;if(pulseT>0)pulseT-=dt;if(pulseCd>0)pulseCd-=dt;
  let dx=0,dy=0;
  if(keysDown.ArrowLeft||keysDown.a)dx-=1;if(keysDown.ArrowRight||keysDown.d)dx+=1;
  if(keysDown.ArrowUp||keysDown.w)dy-=1;if(keysDown.ArrowDown||keysDown.s)dy+=1;
  const sprint=(keysDown.Shift)&&stamina>0.02&&(dx||dy);
  if(sprint)stamina=Math.max(0,stamina-dt*0.45);else stamina=Math.min(1,stamina+dt*0.3);
  if(dx||dy){const n=Math.hypot(dx,dy),sp=(sprint?5.6:3.9)*cell*dt;moveActor(player,dx/n*sp,dy/n*sp);
    if(dx)player.dir=Math.sign(dx);player.walk+=dt*(sprint?13:9);}
  for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){const cx=player.x+x,cy=player.y+y;
    if(cx>=0&&cy>=0&&cx<M.cols&&cy<M.rows&&Math.hypot(x,y)<=3.4)seen.add(cx+','+cy);}
  for(const k of keysLeft)if(!k.taken&&k.x===player.x&&k.y===player.y){k.taken=true;score+=150;beep(990,.16,'triangle',.07);
    msg=keysLeft.every(q=>q.taken)?'All seed-keys gathered — the brass gate is OPEN!':'Seed-key gathered ('+keysLeft.filter(q=>q.taken).length+'/'+keysLeft.length+')';msgT=3;}
  for(const p of pollenLeft)if(!p.taken&&p.x===player.x&&p.y===player.y){p.taken=true;score+=25;beep(1320,.07,'sine',.035);}
  if(player.x===M.exit.x&&player.y===M.exit.y){
    if(keysLeft.every(k=>k.taken))winLevel();
    else if(msgT<=0){msg='The brass gate needs '+(keysLeft.filter(k=>!k.taken).length)+' more seed-key(s).';msgT=2;beep(220,.12,'square',.04);}}
  wardens.forEach(w=>wardenStep(w,dt));updateHud();}
// ---------- rendering ----------
function hedge(x,y){const px=ox+x*cell,py=oy+y*cell,h=M.level.hue;
  const g=ctx.createLinearGradient(px,py,px,py+cell);
  g.addColorStop(0,'hsl('+h+',42%,30%)');g.addColorStop(.55,'hsl('+h+',48%,21%)');g.addColorStop(1,'hsl('+h+',52%,14%)');
  ctx.fillStyle=g;ctx.fillRect(px,py,cell+1,cell+1);
  const r=MazeCore.rng((x*73856093^y*19349663^levelIdx*83492791)>>>0);
  for(let i=0;i<7;i++){ctx.fillStyle='hsla('+(h+r()*36-12)+',60%,'+(26+r()*26)+'%,.85)';
    ctx.beginPath();ctx.arc(px+r()*cell,py+r()*cell,cell*(0.09+r()*0.13),0,7);ctx.fill();}
  if(r()>0.86){ctx.fillStyle=['#e8a2b8','#f6df9e','#c9a7eb'][Math.floor(r()*3)];
    ctx.beginPath();ctx.arc(px+cell*(.25+r()*.5),py+cell*(.25+r()*.5),cell*.07,0,7);ctx.fill();}
  ctx.fillStyle='rgba(255,240,190,.13)';ctx.fillRect(px,py,cell,2);}
function pathTile(x,y){const px=ox+x*cell,py=oy+y*cell;
  ctx.fillStyle=((x+y)%2)?'#cbb98a':'#d8c69a';ctx.fillRect(px,py,cell+1,cell+1);
  ctx.strokeStyle='rgba(110,88,50,.35)';ctx.strokeRect(px+.5,py+.5,cell-1,cell-1);
  const r=MazeCore.rng((x*2971215073^y*433)>>>0);
  ctx.fillStyle='rgba(120,96,55,.4)';ctx.beginPath();ctx.arc(px+cell*(.2+r()*.6),py+cell*(.2+r()*.6),1.6,0,7);ctx.fill();}
function drawKey(cx,cy,t){const px=ox+(cx+.5)*cell,py=oy+(cy+.5)*cell+Math.sin(t*3+cx)*3;
  ctx.save();ctx.translate(px,py);ctx.rotate(-0.6);
  ctx.shadowColor='#f6c453';ctx.shadowBlur=16;ctx.strokeStyle='#f6c453';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(-cell*.16,0,cell*.15,0,7);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-cell*.02,0);ctx.lineTo(cell*.3,0);ctx.moveTo(cell*.18,0);ctx.lineTo(cell*.18,cell*.14);
  ctx.moveTo(cell*.3,0);ctx.lineTo(cell*.3,cell*.18);ctx.stroke();ctx.restore();}
function drawGate(){const px=ox+M.exit.x*cell,py=oy+M.exit.y*cell,open=keysLeft.every(k=>k.taken);
  ctx.fillStyle=open?'#2e7d5b':'#6b5518';ctx.fillRect(px+2,py+2,cell-4,cell-4);
  ctx.strokeStyle='#f6df9e';ctx.lineWidth=3;ctx.strokeRect(px+4,py+4,cell-8,cell-8);
  ctx.fillStyle='#f6df9e';ctx.font='bold '+Math.floor(cell*.5)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(open?'✦':'⚿',px+cell/2,py+cell/2+1);
  if(open){ctx.shadowColor='#7fd4a8';ctx.shadowBlur=18;ctx.strokeRect(px+4,py+4,cell-8,cell-8);ctx.shadowBlur=0;}}
function drawPlayer(){const px=ox+player.px,py=oy+player.py,bob=Math.sin(player.walk)*2;
  if(invuln>0&&Math.floor(time*10)%2===0)ctx.globalAlpha=.4;
  ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(px,py+cell*.34,cell*.3,cell*.12,0,0,7);ctx.fill();
  ctx.fillStyle='#31572c';ctx.beginPath();ctx.moveTo(px-cell*.26,py+cell*.34);ctx.quadraticCurveTo(px,py-cell*.3+bob,px+cell*.26,py+cell*.34);ctx.closePath();ctx.fill();
  ctx.fillStyle='#e8b88a';ctx.beginPath();ctx.arc(px,py-cell*.18+bob,cell*.19,0,7);ctx.fill();
  ctx.fillStyle='#d9a441';ctx.beginPath();ctx.ellipse(px,py-cell*.3+bob,cell*.34,cell*.1,0,0,7);ctx.fill();
  ctx.fillRect(px-cell*.17,py-cell*.48+bob,cell*.34,cell*.2);
  ctx.fillStyle='#fff3b0';ctx.shadowColor='#f6c453';ctx.shadowBlur=14;
  ctx.beginPath();ctx.arc(px+player.dir*cell*.34,py+cell*.08+bob,cell*.1,0,7);ctx.fill();ctx.shadowBlur=0;
  ctx.globalAlpha=1;}
function drawWarden(w){const px=ox+w.px,py=oy+w.py;
  ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(px,py+cell*.3,cell*.32,cell*.12,0,0,7);ctx.fill();
  ctx.strokeStyle='#3a2410';ctx.lineWidth=3;
  for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(px-cell*.2,py+i*cell*.16);ctx.lineTo(px-cell*.42,py+i*cell*.24+Math.sin(time*10+i)*3);ctx.stroke();
    ctx.beginPath();ctx.moveTo(px+cell*.2,py+i*cell*.16);ctx.lineTo(px+cell*.42,py+i*cell*.24-Math.sin(time*10+i)*3);ctx.stroke();}
  const g=ctx.createRadialGradient(px-cell*.1,py-cell*.15,2,px,py,cell*.42);
  g.addColorStop(0,'#c98a3d');g.addColorStop(.6,'#7c4a16');g.addColorStop(1,'#40260a');
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(px,py,cell*.32,cell*.38,0,0,7);ctx.fill();
  ctx.strokeStyle='#2c1a06';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px,py-cell*.38);ctx.lineTo(px,py+cell*.38);ctx.stroke();
  ctx.fillStyle='#ff5347';ctx.shadowColor='#ff5347';ctx.shadowBlur=9;
  ctx.beginPath();ctx.arc(px-cell*.13,py-cell*.3,3.2,0,7);ctx.arc(px+cell*.13,py-cell*.3,3.2,0,7);ctx.fill();ctx.shadowBlur=0;}
function draw(){ctx.save();ctx.clearRect(0,0,cv.width,cv.height);
  ctx.fillStyle='#18260f';ctx.fillRect(0,0,cv.width,cv.height);
  if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  for(let y=0;y<M.rows;y++)for(let x=0;x<M.cols;x++)M.grid[y][x]?hedge(x,y):pathTile(x,y);
  // start gatehouse
  ctx.fillStyle='#f6df9e';ctx.font='bold '+Math.floor(cell*.44)+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('⌂',ox+(M.start.x+.5)*cell,oy+(M.start.y+.5)*cell);
  for(const p of pollenLeft)if(!p.taken){const px=ox+(p.x+.5)*cell,py=oy+(p.y+.5)*cell+Math.sin(time*2.4+p.x+p.y)*2;
    ctx.fillStyle='#f2a7c3';for(let i=0;i<5;i++){const a=i/5*Math.PI*2+time*.6;
      ctx.beginPath();ctx.arc(px+Math.cos(a)*cell*.13,py+Math.sin(a)*cell*.13,cell*.09,0,7);ctx.fill();}
    ctx.fillStyle='#f6c453';ctx.beginPath();ctx.arc(px,py,cell*.08,0,7);ctx.fill();}
  markers.forEach(m=>{ctx.strokeStyle='#fff';ctx.lineWidth=3;const px=ox+(m.x+.5)*cell,py=oy+(m.y+.5)*cell;
    ctx.beginPath();ctx.moveTo(px-7,py-7);ctx.lineTo(px+7,py+7);ctx.moveTo(px+7,py-7);ctx.lineTo(px-7,py+7);ctx.stroke();});
  keysLeft.forEach(k=>{if(!k.taken)drawKey(k.x,k.y,time)});
  drawGate();wardens.forEach(drawWarden);drawPlayer();
  // soft fog over undiscovered rows (structure stays readable)
  const R=pulseT>0?cell*9:cell*4.6,px=ox+player.px,py=oy+player.py;
  const fg=ctx.createRadialGradient(px,py,R*.45,px,py,R*1.55);
  fg.addColorStop(0,'rgba(8,14,5,0)');fg.addColorStop(1,'rgba(8,14,5,.52)');
  ctx.fillStyle=fg;ctx.fillRect(0,0,cv.width,cv.height);
  if(pulseT>0){ctx.strokeStyle='rgba(246,223,158,'+(pulseT/2.4*.8)+')';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(px,py,(2.4-pulseT)/2.4*cell*9,0,7);ctx.stroke();
    // guide glints toward remaining keys / gate
    const targets=keysLeft.filter(k=>!k.taken);if(!targets.length)targets.push(M.exit);
    targets.forEach(t=>{const tx=ox+(t.x+.5)*cell,ty=oy+(t.y+.5)*cell,a=Math.atan2(ty-py,tx-px);
      ctx.fillStyle='#f6df9e';ctx.save();ctx.translate(px+Math.cos(a)*cell*1.5,py+Math.sin(a)*cell*1.5);ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,-8);ctx.lineTo(-8,8);ctx.closePath();ctx.fill();ctx.restore();});}
  if(flash>0){ctx.fillStyle='rgba(220,60,40,'+(flash*.45)+')';ctx.fillRect(0,0,cv.width,cv.height);}
  if(msgT>0&&state==='play'){ctx.font='600 20px Georgia';const w=ctx.measureText(msg).width+36;
    ctx.fillStyle='rgba(16,24,10,.88)';ctx.beginPath();ctx.roundRect((cv.width-w)/2,14,w,38,19);ctx.fill();
    ctx.strokeStyle='#a97f2f';ctx.stroke();ctx.fillStyle='#f6df9e';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(msg,cv.width/2,34);}
  ctx.restore();drawMinimap();}
function drawMinimap(){const s=Math.min(mm.width/M.cols,mm.height/M.rows),
  ox2=(mm.width-s*M.cols)/2,oy2=(mm.height-s*M.rows)/2;
  mmx.fillStyle='#0e160a';mmx.fillRect(0,0,mm.width,mm.height);
  for(let y=0;y<M.rows;y++)for(let x=0;x<M.cols;x++){
    if(!seen.has(x+','+y)&&pulseT<=0)continue;
    mmx.fillStyle=M.grid[y][x]?'#33502a':'#cbb98a';mmx.fillRect(ox2+x*s,oy2+y*s,s-0.5,s-0.5);}
  const dot=(x,y,c,r=4)=>{mmx.fillStyle=c;mmx.beginPath();mmx.arc(ox2+(x+.5)*s,oy2+(y+.5)*s,r,0,7);mmx.fill();};
  keysLeft.forEach(k=>{if(!k.taken&&(seen.has(k.x+','+k.y)||pulseT>0))dot(k.x,k.y,'#f6c453',4.5)});
  dot(M.exit.x,M.exit.y,'#7fd4a8',5);
  wardens.forEach(w=>{if(seen.has(w.x+','+w.y)||pulseT>0)dot(w.x,w.y,'#e56b5d',4)});
  dot(player.x,player.y,'#ffffff',4.5);}
addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;keysDown[k]=true;keysDown[e.key]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
  if(e.key===' '&&state==='play'&&pulseCd<=0){pulseT=2.4;pulseCd=12;beep(520,.25,'sine',.06);
    for(let y=0;y<M.rows;y++)for(let x=0;x<M.cols;x++)if(Math.hypot(x-player.x,y-player.y)<=9)seen.add(x+','+y);}
  if(k==='m'&&state==='play'){const i=markers.findIndex(m=>m.x===player.x&&m.y===player.y);
    i>=0?markers.splice(i,1):markers.push({x:player.x,y:player.y});}
  if(k==='q'){soundOn=!soundOn;if(soundOn)beep(880,.12);updateHud();}
  if(k==='p'){if(state==='play'){state='pause';showBanner('PAUSED','The garden clock holds its breath.','Press P to keep walking');}
    else if(state==='pause'){state='play';$('banner').className='hidden';}}
  if(k==='r'&&(state==='play'||state==='over'||state==='pause'))loadLevel(levelIdx,true);
  if(e.key==='Enter'){if(state==='won')loadLevel(levelIdx+1,true);
    else if(state==='campaign')loadLevel(0,false);}
  if(/^[1-9]$/.test(k)){const i=parseInt(k)-1;if(i<=unlocked)loadLevel(i,true);}});
addEventListener('keyup',e=>{keysDown[e.key.length===1?e.key.toLowerCase():e.key]=false;keysDown[e.key]=false;});
loadLevel(levelIdx,false);
// screenshot presets: real reachable states, for the entry's own screenshots
const shot=params.get('shot');
if(shot==='2'){loadLevel(4,true);score=1240;keysLeft[0].taken=true;keysLeft[1].taken=true;
  pollenLeft.slice(0,13).forEach(p=>p.taken=true);
  const mid=MazeCore.pathTo(M.grid,M.start,M.exit);const c=mid[Math.floor(mid.length*.55)];
  player.px=(c.x+.5)*cell;player.py=(c.y+.5)*cell;player.x=c.x;player.y=c.y;pulseT=1.8;msg='Lantern pulse — seed-keys revealed!';msgT=9;updateHud();}
if(shot==='3'){loadLevel(8,true);score=3860;keysLeft.slice(0,3).forEach(k=>k.taken=true);
  pollenLeft.slice(0,21).forEach(p=>p.taken=true);hearts=2;
  const mid=MazeCore.pathTo(M.grid,M.start,M.exit);const c=mid[Math.floor(mid.length*.7)];
  player.px=(c.x+.5)*cell;player.py=(c.y+.5)*cell;player.x=c.x;player.y=c.y;
  msg='Heart of the Hedgerow — one seed-key remains';msgT=9;updateHud();}
if(shot==='4'){loadLevel(8,true);score=4520;keysLeft.forEach(k=>k.taken=true);
  pollenLeft.slice(0,30).forEach(p=>p.taken=true);timer=96;winLevel();}
let last=performance.now();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;update(dt);draw();requestAnimationFrame(frame);}
requestAnimationFrame(frame);
