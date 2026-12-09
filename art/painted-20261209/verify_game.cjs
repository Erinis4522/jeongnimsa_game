const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = __dirname, web = path.join(root, 'implementation'), live = 'C:/Users/ksb/Desktop/jeongnimsa_game/web';
class El {
  constructor(tag='div') { this.tagName=tag; this.children=[]; this.dataset={}; this.style={setProperty:(k,v)=>{this.style[k]=v}}; this.className=''; this.clientWidth=1280; this.clientHeight=800;
    this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ')},toggle:(c,on)=>{if(on===undefined)on=!this.classList.contains(c); on?this.classList.add(c):this.classList.remove(c)}};
  }
  append(...nodes){nodes.forEach(n=>{this.children.push(n);n.parentElement=this})}
  replaceChildren(...n){this.children=[];this.append(...n)}
  set innerHTML(v){this.children=[];this.html=v}
  remove(){this.parentElement.children=this.parentElement.children.filter(n=>n!==this)}
  querySelectorAll(sel){return this.children.flatMap(n=>[...(n.classList.contains(sel.slice(1))?[n]:[]),...n.querySelectorAll(sel)])}
  getBoundingClientRect(){
    if(this.classList.contains('spot-panel')) {
      const b=this.parentElement, size=parseFloat(b.style['--panel']), i=b.children.filter(n=>n.classList.contains('spot-panel')).indexOf(this), stacked=b.classList.contains('stacked');
      const left=8+(stacked?0:i*(size+10)),top=8+(stacked?i*(size+10):0);return {left,top,width:size,height:size,right:left+size,bottom:top+size};
    }
    return {left:0,top:0,width:this.clientWidth,height:this.clientHeight,right:this.clientWidth,bottom:this.clientHeight};
  }
}
const context={console,document:{createElement:t=>new El(t)},Effects:class{clear(){} image(){} text(){} update(){} cross(){}},Sound:{miss(){},good(){},bonus(){},wrong(){}}};
context.window=context;
vm.createContext(context);
const run=s=>vm.runInContext(s,context);
for(const f of ['js/options.js','js/core.js','js/painted-scenes.js']) run(fs.readFileSync(path.join(web,f),'utf8'));
context.Art={PAGODA:['tower/base',...[1,2,3,4,5].map(n=>'tower/floor_'+n)],img:(id,cls='')=>{const im=new El('img');im.dataset.art=id;im.className=cls;return im}};
context.Pictures={spot:(_,id)=>context.Art.img('painted/'+id+'_a','spot-base')};
run(fs.readFileSync(path.join(web,'js/games/spot.js'),'utf8'));
const scenes=context.PAINTED_SCENES, levels=['easy','normal','hard'];
let rounds=0;
for(const theme of Object.keys(scenes)) for(const difficulty of levels) for(const [width,height] of [[1280,800],[600,360],[640,1000]]) {
  let score=0,note=''; const arena=new El();arena.clientWidth=width;arena.clientHeight=height;
  const config={theme,difficulty,seed:42612};
  const game=context.GAMES.spot_difference.create({root:arena,config,addScore:n=>score+=n,note:s=>note=s});
  assert(game.layout());let now=0; const sequence=[];
  for(let round=0;round<6;round++) {
    const state=game.debug(),n=levels.indexOf(difficulty)+3;sequence.push(state.scene);
    if(round)assert.notEqual(sequence[round],sequence[round-1]);
    assert.equal(state.diffs.length,n);const panels=arena.querySelectorAll('.spot-panel');
    assert.equal(panels.length,2);assert.equal(arena.querySelectorAll('.spot-edit').length,n);
    for(const d of state.diffs){assert(d.hit.w*state.size/600>=44-1e-6);assert(d.hit.h*state.size/600>=44-1e-6)}
    // An off-board tap is ignored; an incorrect tap briefly blocks input.
    game.tap({clientX:-20,clientY:-20},now);assert.equal(game.debug().found.length,0);
    const p=panels[0].getBoundingClientRect();
    game.tap({clientX:p.left+state.size*.99,clientY:p.top+state.size*.02},now);
    assert.equal(game.debug().found.length,0);now+=501;game.update(now);
    for(let i=0;i<n;i++) {
      const d=state.diffs[i],b=panels[i%2].getBoundingClientRect();
      const e={clientX:b.left+(d.rect.x+d.rect.w/2)/600*b.width,clientY:b.top+(d.rect.y+d.rect.h/2)/600*b.height};
      game.tap(e,now);assert.equal(game.debug().found.length,i+1,`${theme} ${difficulty} ${state.scene} ${d.label}`);
      const before=score;game.tap(e,now);assert.equal(score,before,'duplicate hit scored');now+=1;
    }
    assert.equal(score,(round+1)*(n*100+300));now+=500;game.update(now);rounds++;
  }
  const mirror=context.GAMES.spot_difference.create({root:new El(),config,addScore(){},note(){}});
  assert.equal(mirror.debug().scene,sequence[0]);mirror.destroy();game.destroy();
}
// Inventory and all three games' preload lists must refer to actual raster assets.
const c={window:null,console};c.window=c;vm.createContext(c);
for(const f of ['js/options.js','js/scenes.js','js/placeholders.js','js/painted-scenes.js','js/art.js']) {
  const file=fs.existsSync(path.join(web,f))?path.join(web,f):path.join(live,f);vm.runInContext(fs.readFileSync(file,'utf8'),c);
}
for(const f of ['mice','tower','spot']) {
  const file=f==='spot'?path.join(web,'js/games/spot.js'):path.join(live,'js/games/'+f+'.js');vm.runInContext(fs.readFileSync(file,'utf8'),c);
}
const slots=vm.runInContext('ART_SLOTS',c);
for(const s of slots){const file=path.join(root,'assets',s.id+'.png');assert(fs.existsSync(file)||fs.existsSync(path.join(live,'assets',s.id+'.png')),s.id)}
for(const g of Object.values(c.GAMES))for(const t of Object.keys(scenes))for(const id of g.art(t))assert(slots.some(s=>s.id===id),id);
for(const name of ['index.html','art-slots.html'])for(const m of fs.readFileSync(path.join(web,name),'utf8').matchAll(/<script src="([^"]+)"/g))assert(fs.existsSync(path.join(web,m[1]))||fs.existsSync(path.join(live,m[1])),m[1]);
const result={status:'passed',simulatedRounds:rounds,themes:3,difficulties:3,viewports:3,assetSlots:slots.length,checks:['score and completion','duplicate taps','incorrect-tap cooldown','scene cycling','deterministic first scene','44px minimum hit areas','painted patch count','all game asset references','HTML script references']};
fs.writeFileSync(path.join(root,'game-checks.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
