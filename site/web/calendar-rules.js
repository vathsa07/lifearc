// A scratch is a private self-reported checkmark, never a verified win or XP.
export const SCRATCH_FIRST='2000-01-01';
export function validScratchDay(day,today){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<SCRATCH_FIRST||day>today)return false;
 const d=new Date(day+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day
}
export function calendarMonth(month){
 const [y,m]=month.split('-').map(Number),start=new Date(Date.UTC(y,m-1,1)),days=new Date(Date.UTC(y,m,0)).getUTCDate();
 const offset=(start.getUTCDay()+6)%7;
 return {offset,days,dates:Array.from({length:days},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))}
}
export function adjacentMonth(month,delta){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7)}
