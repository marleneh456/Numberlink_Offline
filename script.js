'use strict';
const MODES={easy:{n:5,pairs:4,min:3,max:10},medium:{n:7,pairs:6,min:4,max:15},hard:{n:9,pairs:7,min:5,max:23}};
const COLORS=['#397ff0','#f97316','#ef4146','#08afc9','#20c45b','#e9ac05','#a34bf1','#ec4899','#14b8a6','#8a9bad'];
const $=id=>document.getElementById(id);
const rand=n=>Math.floor(Math.random()*n);
const adjacent=(a,b,n)=>Math.abs(Math.floor(a/n)-Math.floor(b/n))+Math.abs(a%n-b%n)===1;
function neighbors(a,n){const r=Math.floor(a/n),c=a%n;return [r>0?a-n:-1,r<n-1?a+n:-1,c>0?a-1:-1,c<n-1?a+1:-1].filter(x=>x>=0);}
function distance(a,b,n){return Math.abs(Math.floor(a/n)-Math.floor(b/n))+Math.abs(a%n-b%n);}
// Randomize a Hamiltonian path with endpoint backbite moves. Every move preserves a full, non-crossing path.
function generate(mode){
  const {n,pairs,min,max}=MODES[mode];let walk=[];
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)walk.push(r*n+(r%2?n-1-c:c));
  for(let t=0;t<n*n*65;t++){
    if(rand(2))walk.reverse();
    const options=neighbors(walk[0],n).filter(x=>x!==walk[1]);
    if(!options.length)continue;
    const k=walk.indexOf(options[rand(options.length)]);
    if(k>1)walk=walk.slice(0,k).reverse().concat(walk.slice(k));
  }
  let best=null,bestScore=-Infinity;
  // Split the randomized path into numbered paths; favor separated endpoints and varied bends.
  for(let trial=0;trial<100;trial++){
    let at=0,remain=n*n,parts=[],score=0;
    for(let i=0;i<pairs;i++){
      const left=pairs-i-1,lo=Math.max(min,remain-left*max),hi=Math.min(max,remain-left*min);
      const len=lo+rand(hi-lo+1),p=walk.slice(at,at+len);parts.push(p);at+=len;remain-=len;
      const d=distance(p[0],p.at(-1),n);let turns=0;
      for(let j=2;j<p.length;j++)if(p[j]-p[j-1]!==p[j-1]-p[j-2])turns++;
      score+=(d===1?-15:Math.min(d,5)*1.5)+(turns===0?-3:Math.min(turns,5)) + Math.random()*2;
      if(mode==='hard')score+=Math.min(turns,9)*.6;
    }
    if(score>bestScore){bestScore=score;best=parts;}
  }
  // Shuffle labels independently of their place in the full path.
  for(let i=best.length-1;i>0;i--){const j=rand(i+1);[best[i],best[j]]=[best[j],best[i]];}
  return best.map(p=>rand(2)?p.slice().reverse():p);
}
let mode='easy',n=5,solution=[],paths=[],ends=new Map(),history=[],active=null,gesture=null,won=false,soundOn=true,audio=null;
const board=$('board'),cells=$('cells'),dots=$('dots'),lines=$('lines');
const clone=p=>p.map(x=>x.slice());
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function storageGet(k){try{return localStorage.getItem('numberlink:'+k);}catch{return null;}}
function storageSet(k,v){try{localStorage.setItem('numberlink:'+k,v);}catch{}}
function announce(text){$('status').textContent=text;}
function tone(type='step'){
  if(!soundOn)return;
  try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio??=new Audio();if(audio.state==='suspended')audio.resume().catch(()=>{});
    const notes=type==='win'?[523,659,784,1047]:type==='pair'?[440,660]:[300];
    notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.085;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.001,t+.13);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.14);});
  }catch{}
}
function complete(i){const p=paths[i],s=solution[i];return p.length>1&&((p[0]===s[0]&&p.at(-1)===s.at(-1))||(p[0]===s.at(-1)&&p.at(-1)===s[0]));}
function owner(cell){if(ends.has(cell))return ends.get(cell);return paths.findIndex(p=>p.includes(cell));}
function save(){storageSet('game',JSON.stringify({mode,solution,paths}));}
function checkpoint(before){if(!same(before,paths)){history.push(before);if(history.length>120)history.shift();save();render();}}
function build(){
  n=MODES[mode].n;ends=new Map();solution.forEach((p,i)=>{ends.set(p[0],i);ends.set(p.at(-1),i);});
  board.style.setProperty('--n',n);board.setAttribute('aria-rowcount',n);board.setAttribute('aria-colcount',n);lines.setAttribute('viewBox',`0 0 ${n*100} ${n*100}`);cells.replaceChildren();dots.replaceChildren();
  for(let i=0;i<n*n;i++){
    const b=document.createElement('button');b.type='button';b.className='cell'+(i%n===n-1?' last-col':'')+(Math.floor(i/n)===n-1?' last-row':'');b.dataset.cell=i;b.setAttribute('role','gridcell');b.setAttribute('aria-rowindex',Math.floor(i/n)+1);b.setAttribute('aria-colindex',i%n+1);b.tabIndex=i===solution[0][0]?0:-1;cells.append(b);
  }
  for(const [i,color] of ends){const d=document.createElement('div');d.className='dot';d.dataset.color=color;d.textContent=color;d.style.setProperty('--dot',COLORS[color]);d.style.gridArea=`${Math.floor(i/n)+1} / ${i%n+1}`;dots.append(d);}
  document.querySelectorAll('.mode').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));$('size').textContent=`${n} × ${n}`;
  resize();render();
}
function resize(){board.style.setProperty('--cell',board.clientWidth/n);}
new ResizeObserver(resize).observe(board);
function render(){
  lines.replaceChildren();const filled=new Set(ends.keys());let count=0;
  paths.forEach((p,i)=>{
    p.forEach(x=>filled.add(x));if(complete(i))count++;
    if(p.length<2)return;
    const poly=document.createElementNS('http://www.w3.org/2000/svg','polyline');poly.setAttribute('points',p.map(x=>`${(x%n)*100+50},${Math.floor(x/n)*100+50}`).join(' '));poly.setAttribute('stroke',COLORS[i]);poly.setAttribute('stroke-width','29');poly.setAttribute('stroke-linecap','round');poly.setAttribute('stroke-linejoin','round');poly.setAttribute('fill','none');lines.append(poly);
  });
  dots.querySelectorAll('.dot').forEach(d=>d.classList.toggle('active',Number(d.dataset.color)===active));
  Array.from(cells.children).forEach((b,i)=>{const o=owner(i);b.setAttribute('aria-label',`Row ${Math.floor(i/n)+1}, column ${i%n+1}, ${ends.has(i)?'number '+o:o>=0?'path '+o:'empty'}`);});
  $('pairs').textContent=`${count} / ${solution.length}`;const percent=Math.round(filled.size/(n*n)*100);$('fill').textContent=`${percent}%`;$('meter-fill').style.width=`${percent}%`;$('meter-fill').parentElement.setAttribute('aria-valuenow',percent);$('undo').disabled=!history.length;
  const success=count===solution.length&&filled.size===n*n;
  $('win').hidden=!success;$('hint').disabled=success;
  if(success&&!won){active=null;dots.querySelectorAll('.active').forEach(d=>d.classList.remove('active'));announce('Great job! You solved the puzzle.');tone('win');}
  else if(!success&&won)announce('Keep connecting the matching numbers.');
  else if(count===solution.length&&!success)announce('All pairs connected. Now fill the remaining empty squares.');
  won=success;
}
function newPuzzle(next=mode,ask=true){
  if(ask&&!won&&paths.some(p=>p.length>1)&&!confirm('Start a new puzzle? Your current paths will be lost.'))return;
  mode=next;solution=generate(mode);paths=solution.map(()=>[]);history=[];active=null;gesture=null;won=false;announce('Drag from a number to its matching number.');build();save();
}
function start(cell){
  if(cell<0||won)return;
  const end=ends.get(cell),own=owner(cell);
  // Tapping an adjacent empty cell or the matching endpoint continues the selected path.
  if(active!==null&&paths[active].length&&adjacent(paths[active].at(-1),cell,n)&&(!ends.has(cell)||end===active)&& (own===-1||own===active)){
    if(advance(cell))return;
  }
  if(ends.has(cell)){active=end;paths[end]=[cell];announce(`Connect number ${end} to its match.`);render();return;}
  if(own>=0){active=own;const idx=paths[own].indexOf(cell);paths[own]=paths[own].slice(0,idx+1);announce(`Continue path ${own}.`);render();return;}
  active=null;render();
}
function advance(cell){
  if(active===null||cell<0||won)return false;const i=active,p=paths[i];if(!p.length||p.at(-1)===cell||!adjacent(p.at(-1),cell,n))return false;
  const idx=p.indexOf(cell);if(idx>=0){paths[i]=p.slice(0,idx+1);render();return true;}
  if(complete(i))return false;
  const o=owner(cell);if(o!==-1&&o!==i)return false;
  p.push(cell);
  if(ends.has(cell)){active=null;announce(`Number ${i} connected!`);tone('pair');}
  render();return true;
}
function cellFromXY(x,y){if(x<0||y<0||x>=n||y>=n)return -1;return Math.floor(y)*n+Math.floor(x);}
function coords(e){const r=board.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*n,y:(e.clientY-r.top)/r.height*n};}
board.addEventListener('pointerdown',e=>{
  if(e.button!==0||gesture||won)return;const q=coords(e),cell=cellFromXY(q.x,q.y);if(cell<0)return;e.preventDefault();gesture={id:e.pointerId,before:clone(paths),x:q.x,y:q.y};board.setPointerCapture(e.pointerId);start(cell);
});
board.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;const q=coords(e),dx=q.x-gesture.x,dy=q.y-gesture.y,steps=Math.min(160,Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*5)));
  for(let k=1;k<=steps;k++){const cell=cellFromXY(gesture.x+dx*k/steps,gesture.y+dy*k/steps);if(cell>=0)advance(cell);}
  gesture.x=q.x;gesture.y=q.y;
});
function endGesture(e){if(!gesture||gesture.id!==e.pointerId)return;const before=gesture.before;gesture=null;checkpoint(before);}
board.addEventListener('pointerup',endGesture);board.addEventListener('pointercancel',endGesture);board.addEventListener('lostpointercapture',endGesture);
// Keyboard navigation and drawing, with a roving focus target.
board.addEventListener('keydown',e=>{
  const cell=Number(e.target.dataset.cell);if(!Number.isInteger(cell))return;
  let target=cell;
  if(e.key==='ArrowUp'&&cell>=n)target-=n;else if(e.key==='ArrowDown'&&cell<n*n-n)target+=n;else if(e.key==='ArrowLeft'&&cell%n>0)target--;else if(e.key==='ArrowRight'&&cell%n<n-1)target++;else if(e.key==='Enter'||e.key===' '){e.preventDefault();const before=clone(paths);start(cell);checkpoint(before);return;}else if(e.key==='Escape'){active=null;render();return;}else return;
  e.preventDefault();cells.children[cell].tabIndex=-1;cells.children[target].tabIndex=0;cells.children[target].focus();
});
$('undo').addEventListener('click',()=>{if(!history.length)return;paths=history.pop();active=null;announce('Last move undone.');save();render();});
$('reset').addEventListener('click',()=>{const before=clone(paths);paths=solution.map(()=>[]);active=null;announce('Puzzle reset. Try a new route!');checkpoint(before);render();});
$('hint').addEventListener('click',()=>{
  if(won)return;const before=clone(paths);let i=-1,target=null,prefix=0;
  // Prefer extending a partially drawn path, then start a new one, then repair a differing completed path.
  const order=[...solution.keys()].sort((a,b)=>{const rank=x=>paths[x].length&&!complete(x)?0:!paths[x].length?1:2;return rank(a)-rank(b);});
  for(const k of order){const p=paths[k],s=solution[k];const t=p[0]===s.at(-1)?s.slice().reverse():s.slice();let m=0;while(m<p.length&&p[m]===t[m])m++;if(m<t.length||p.length!==t.length){i=k;target=t;prefix=m;break;}}
  if(i<0)return;
  const next=target.slice(0,Math.min(target.length,Math.max(2,prefix+1)));let conflicts=0;
  paths.forEach((p,j)=>{if(j===i)return;const k=p.findIndex(c=>next.includes(c));if(k>=0){paths[j]=p.slice(0,k);conflicts++;}});
  paths[i]=next;active=complete(i)?null:i;announce(`Hint: number ${i} ${prefix<before[i].length?'adjusted':'extended'}${conflicts?' (conflicting path shortened)':''}.`);tone('step');checkpoint(before);render();
});
$('new').addEventListener('click',()=>newPuzzle());$('again').addEventListener('click',()=>newPuzzle(mode,false));
document.querySelectorAll('.mode').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.mode!==mode)newPuzzle(b.dataset.mode);}));
function setTheme(dark){document.body.classList.toggle('dark',dark);$('theme').setAttribute('aria-pressed',String(dark));storageSet('dark',String(dark));}
function setSound(on){soundOn=on;$('sound').setAttribute('aria-pressed',String(on));$('sound').querySelector('span').textContent=on?'Sound':'Muted';storageSet('sound',String(on));}
$('theme').addEventListener('click',()=>setTheme(!document.body.classList.contains('dark')));$('sound').addEventListener('click',()=>{setSound(!soundOn);if(soundOn)tone();});
// Validate persisted data before restoring; private browsers may disable local storage for local files.
function valid(data){
  if(!data||!MODES[data.mode])return false;const {n,pairs}=MODES[data.mode];if(!Array.isArray(data.solution)||!Array.isArray(data.paths)||data.solution.length!==pairs||data.paths.length!==pairs)return false;
  const used=new Set(),endMap=new Map();const isCell=x=>Number.isInteger(x)&&x>=0&&x<n*n;
  for(let i=0;i<pairs;i++){const p=data.solution[i];if(!Array.isArray(p)||p.length<2)return false;for(let j=0;j<p.length;j++){if(!isCell(p[j])||used.has(p[j])||(j>0&&!adjacent(p[j-1],p[j],n)))return false;used.add(p[j]);}endMap.set(p[0],i);endMap.set(p.at(-1),i);}
  if(used.size!==n*n)return false;used.clear();
  for(let i=0;i<pairs;i++){const p=data.paths[i];if(!Array.isArray(p))return false;if(p.length&&endMap.get(p[0])!==i)return false;for(let j=0;j<p.length;j++){const c=p[j];if(!isCell(c)||used.has(c)||(j>0&&!adjacent(p[j-1],c,n))||(endMap.has(c)&&(endMap.get(c)!==i||(j>0&&j!==p.length-1))))return false;used.add(c);}}return true;
}
setTheme(storageGet('dark')==='true');setSound(storageGet('sound')!=='false');
let restored=null;try{restored=JSON.parse(storageGet('game'));}catch{}
if(valid(restored)){mode=restored.mode;solution=restored.solution;paths=restored.paths;build();if(paths.some(p=>p.length>1)&&!won)announce('Your puzzle has been restored.');}else newPuzzle('easy',false);
