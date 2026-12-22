import test from 'node:test';
import assert from 'node:assert/strict';
import {metroInitial,metroAdvance,metroUndo,metroTiles,metroPuzzle} from '../web/daily-puzzles.js';
import {readFileSync} from 'node:fs';
function shortest(p,start=metroInitial(p),target=x=>x.won){
 const queue=[start],seen=new Set([start.current+':'+start.tickets]);
 for(let i=0;i<queue.length;i++){
  const route=queue[i];if(target(route))return route;
  for(const tile of metroTiles(p,route).filter(t=>t.near)){
   const next=metroAdvance(p,route,tile.i),key=next.current+':'+next.tickets;
   if(!seen.has(key)){seen.add(key);queue.push(next)}
  }
 }
 return null;
}
test('Metro accepts only adjacent open tiles and restores ticket state on undo',()=>{
 for(let i=0;i<365;i++){
  const p=metroPuzzle(new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10)),initial=metroInitial(p);
  const solved=shortest(p);assert.ok(solved?.won);assert.equal(solved.moves,p.best);assert.equal(solved.tickets,3);
  assert.equal(metroAdvance(p,initial,p.start),null);assert.equal(metroAdvance(p,initial,25),null);
  assert.equal(metroAdvance(p,solved,p.start),null);
  assert.equal(metroTiles(p,initial).filter(x=>x.uncollected).length,2);
  const undone=metroUndo(p,solved);assert.equal(undone.won,false);assert.equal(undone.moves,p.best-1);
  assert.equal(metroAdvance(p,undone,p.end).won,true);
  const firstTicket=shortest(p,initial,x=>x.tickets!==0);
  assert.equal(metroUndo(p,firstTicket).tickets,0);
 }
});
test('reaching the station early does not finish the route',()=>{
 const p={start:0,end:1,stops:[2,6],walls:[]},initial=metroInitial(p);
 const early=metroAdvance(p,initial,1);assert.equal(early.won,false);assert.equal(early.tickets,0);
 const first=metroAdvance(p,early,2);assert.equal(first.tickets,1);
 const second=metroAdvance(p,metroAdvance(p,first,7),6);assert.equal(second.tickets,3);
 assert.equal(metroAdvance(p,second,1).won,true);
});
test('Metro dialog click flow shows tickets, supports undo, saves the win and allows replay without duplication',async()=>{
 const storage=new Map(),listeners={};let dialog;
 globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 globalThis.document={addEventListener(){},dispatchEvent(){},createElement(){return dialog={open:false,innerHTML:'',setAttribute(){},addEventListener:(name,fn)=>listeners[name]=fn,showModal(){this.open=true},close(){this.open=false},querySelector(){return null}}},body:{append(){}}};
 const {startGame}=await import('../web/daily-hub.js');
 const day=new Date(Date.now()+19800000).toISOString().slice(0,10),p=metroPuzzle(day),route=shortest(p);
 const click=(daily,id)=>listeners.click({target:{closest:()=>({dataset:{daily,id:String(id??'')}})},preventDefault(){},stopPropagation(){}});
 startGame('metro');
 assert.match(dialog.innerHTML,/0\/2 tickets/);
 assert.equal((dialog.innerHTML.match(/data-daily="metro-move"/g)||[]).length,25);
 assert.match(dialog.innerHTML,/metro-ticket/);assert.match(dialog.innerHTML,/metro-station/);
 click('metro-move',route.path[1]);assert.match(dialog.innerHTML,/1 moves/);
 click('metro-undo');assert.match(dialog.innerHTML,/0 moves/);
 for(const at of route.path.slice(1))click('metro-move',at);
 assert.match(dialog.innerHTML,/You found the shortest route/);
 const first=storage.get('lifearc.daily.v1');assert.equal(JSON.parse(first).scores[day].metro.moves,p.best);
 click('metro-practice');assert.match(dialog.innerHTML,/0\/2 tickets/);
 for(const at of route.path.slice(1))click('metro-move',at);
 assert.match(dialog.innerHTML,/saved daily score is unchanged/);
 assert.equal(storage.get('lifearc.daily.v1'),first);
});
test('Today begins with existing Ideas cards and retains daily win and progress navigation',()=>{
 const app=readFileSync('web/app.js','utf8'),css=readFileSync('web/styles/feedback.css','utf8');
 assert.match(app,/let tab='today'/);
 assert.match(app,/today:todayHome,progress:progressPageHub/);
 assert.match(app,/growthIntro\(\{front:true\}\)[^\n]+\+ideasToday\(\)/);
 assert.match(app,/growthRewards\(\)\+arcToday\(identity\(\).name/);
 assert.match(css,/\.quest\.simple-quest\.ui-row\{display:grid/);
 assert.match(css,/\.qactions \.primary\{[^}]*white-space:nowrap/);
});
