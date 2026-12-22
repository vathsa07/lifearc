// India-date streaks are paired: each friendship counts days on which both
// current crew members sent an active Instant. Today can still be in progress.
export const instantShift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export function instantStreak(days,today){
 const set=new Set(days.filter(d=>typeof d==='string'&&d<=today));
 const todayDone=set.has(today);let cursor=todayDone?today:instantShift(today,-1),streak=0;
 while(set.has(cursor)){streak++;cursor=instantShift(cursor,-1)}
 return {streak,todayDone};
}
export const INSTANT_MAX_PHOTO=150000;
export const INSTANT_MAX_AUDIO=190000;
export const INSTANT_CLIP_SECONDS=15;
export const INSTANT_TTL=24*60*60*1000;
export function instantAudioMime(bytes,mime){
 if(!bytes||bytes.length<64||bytes.length>INSTANT_MAX_AUDIO)return false;
 if(mime==='audio/webm')return bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3;
 if(mime==='audio/ogg')return String.fromCharCode(...bytes.slice(0,4))==='OggS';
 if(mime==='audio/mp4')return String.fromCharCode(...bytes.slice(4,8))==='ftyp';
 return false;
}
