// A short, standard PCM WAV is accepted by the existing private voice endpoint.
// Normalize browser-dependent WebM/MP4 captures into mono 16 kHz audio.
export const VOICE_SECONDS=12;
export const VOICE_RATE=16000;
export const VOICE_MAX_WAV_BYTES=44+VOICE_SECONDS*VOICE_RATE*2;
export const VOICE_MAX_CAPTURE_BYTES=1024*1024;
export const VOICE_MODEL='@cf/openai/whisper-large-v3-turbo';

export function voiceWav(channels,rate){
 if(!Array.isArray(channels)||!channels.length||channels.length>8||!Number.isFinite(rate)||rate<8000||rate>192000)return null;
 const count=Math.min(...channels.map(x=>x.length));
 const samples=Math.min(VOICE_SECONDS*VOICE_RATE,Math.floor(count*VOICE_RATE/rate));
 if(samples<VOICE_RATE/4)return null;
 const bytes=new Uint8Array(44+samples*2),view=new DataView(bytes.buffer);
 const tag=(offset,value)=>{for(let i=0;i<value.length;i++)bytes[offset+i]=value.charCodeAt(i)};
 tag(0,'RIFF');view.setUint32(4,bytes.length-8,true);tag(8,'WAVE');tag(12,'fmt ');view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,VOICE_RATE,true);view.setUint32(28,VOICE_RATE*2,true);
 view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,samples*2,true);
 // Average the source samples in each target interval to downsample without clipping.
 const step=rate/VOICE_RATE;let peak=0;
 for(let i=0;i<samples;i++){
  const start=Math.min(count-1,Math.floor(i*step)),end=Math.min(count,Math.max(start+1,Math.floor((i+1)*step)));let sum=0;
  for(const channel of channels)for(let j=start;j<end;j++)sum+=Number.isFinite(channel[j])?channel[j]:0;
  const sample=Math.max(-1,Math.min(1,sum/((end-start)*channels.length)));peak=Math.max(peak,Math.abs(sample));
  view.setInt16(44+i*2,Math.round(sample<0?sample*32768:sample*32767),true);
 }
 return peak>=0.001?bytes:null;
}
export function validVoiceWav(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<44+VOICE_RATE/2||bytes.length>VOICE_MAX_WAV_BYTES||bytes.length%2)return false;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),tag=(o,n)=>String.fromCharCode(...bytes.subarray(o,o+n));
 return tag(0,4)==='RIFF'&&view.getUint32(4,true)===bytes.length-8&&tag(8,4)==='WAVE'&&tag(12,4)==='fmt '&&view.getUint32(16,true)===16&&view.getUint16(20,true)===1&&view.getUint16(22,true)===1&&view.getUint32(24,true)===VOICE_RATE&&view.getUint32(28,true)===VOICE_RATE*2&&view.getUint16(32,true)===2&&view.getUint16(34,true)===16&&tag(36,4)==='data'&&view.getUint32(40,true)===bytes.length-44;
}
