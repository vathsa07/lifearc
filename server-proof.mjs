// Structural submission validation only. This does not decode pixels or prove any
// real-world activity took place. Re-encoded JPEGs are the pilot's only format.
import {createHash,randomUUID} from 'node:crypto';
export const MAX_PROOF_BYTES = 300 * 1024;
export const MAX_PROOF_DIMENSION = 1600;
export const PROOF_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export class ProofError extends Error {
  constructor(status,message) {super(message);this.status=status;}
}
const malformed=()=>{throw new ProofError(400,'Choose a valid JPEG image for the required evidence submission.');};

function jpegDimensions(bytes) {
  const length=bytes.length;
  if(length<20||bytes[0]!==0xff||bytes[1]!==0xd8||bytes[length-2]!==0xff||bytes[length-1]!==0xd9) malformed();
  let offset=2,frame=null,scans=0,hasQuant=false,hasHuffman=false;
  while(offset<length) {
    if(bytes[offset++]!==0xff) malformed();
    while(offset<length&&bytes[offset]===0xff) offset++;
    if(offset>=length) malformed();
    const code=bytes[offset++];
    if(code===0xd9) {
      if(offset!==length||!frame||!scans||!hasQuant||!hasHuffman) malformed();
      return {width:frame.width,height:frame.height};
    }
    // Restart markers are only valid inside entropy-coded data; nested SOI, TEM,
    // stuffed markers and unsupported frames are not accepted.
    if(code<0xc0||code===0xd8||(code>=0xd0&&code<=0xd7)||offset+2>length) malformed();
    const size=bytes.readUInt16BE(offset),data=offset+2,end=offset+size;
    if(size<2||end>length-2) malformed();
    if([0xc0,0xc1,0xc2].includes(code)) {
      if(frame||size<11) malformed();
      const precision=bytes[data],height=bytes.readUInt16BE(data+1),width=bytes.readUInt16BE(data+3),n=bytes[data+5];
      if(precision!==8||n<1||n>4||size!==8+3*n||!width||!height) malformed();
      if(width>MAX_PROOF_DIMENSION||height>MAX_PROOF_DIMENSION) {
        throw new ProofError(400,'Evidence image must be at most 1600 × 1600 pixels.');
      }
      const components=new Set();
      for(let i=0;i<n;i++) {
        const base=data+6+3*i,id=bytes[base],sampling=bytes[base+1],table=bytes[base+2];
        if(components.has(id)||(sampling>>4)<1||(sampling>>4)>4||(sampling&15)<1||(sampling&15)>4||table>3) malformed();
        components.add(id);
      }
      frame={width,height,components};
    } else if(code===0xdb) {
      // DQT: check the table descriptor and the table payload lengths.
      let p=data;
      while(p<end) {
        const descriptor=bytes[p++],precision=descriptor>>4,id=descriptor&15;
        if(precision>1||id>3) malformed();
        p+=precision?128:64;
        if(p>end) malformed();
      }
      if(p!==end||size===2) malformed();
      hasQuant=true;
    } else if(code===0xc4) {
      // DHT: each table has 16 code-length counts followed by that symbol count.
      let p=data;
      while(p<end) {
        if(p+17>end) malformed();
        const descriptor=bytes[p++];
        if((descriptor>>4)>1||(descriptor&15)>3) malformed();
        let symbols=0;for(let j=0;j<16;j++) symbols+=bytes[p++];
        if(!symbols||symbols>256||p+symbols>end) malformed();
        p+=symbols;
      }
      if(p!==end||size===2) malformed();
      hasHuffman=true;
    } else if(code===0xda) {
      if(!frame||size<8) malformed();
      const count=bytes[data];
      if(!count||count>frame.components.size||size!==6+2*count) malformed();
      const scanSet=new Set();
      for(let i=0;i<count;i++) {
        const selector=bytes[data+1+2*i],tables=bytes[data+2+2*i];
        if(!frame.components.has(selector)||scanSet.has(selector)||(tables>>4)>3||(tables&15)>3) malformed();
        scanSet.add(selector);
      }
      const ss=bytes[data+1+2*count],se=bytes[data+2+2*count],approx=bytes[data+3+2*count];
      if(ss>63||se>63||ss>se||(approx>>4)>13||(approx&15)>13) malformed();
      // Scan entropy bytes until the next unstuffed, non-restart marker.
      let p=end,hasData=false,found=false;
      while(p<length) {
        if(bytes[p++]!==0xff) {hasData=true;continue;}
        const markerAt=p-1;
        while(p<length&&bytes[p]===0xff) p++;
        if(p>=length) malformed();
        const marker=bytes[p++];
        if(marker===0x00) {hasData=true;continue;}
        if(marker>=0xd0&&marker<=0xd7) continue;
        if(!hasData) malformed();
        offset=markerAt;found=true;break;
      }
      if(!found) malformed();
      scans++;
      continue;
    } else if(code===0xdd) {
      if(size!==4) malformed();
    } else if(code===0xe0||code===0xe2||code===0xee) {
      // JFIF/ICC/Adobe application segments are bounded by the segment length.
      // Do not accept EXIF/XMP or other app/COM data, to minimize accidental
      // private metadata that browser canvas re-encoding normally strips.
    } else {
      malformed();
    }
    offset=end;
  }
  malformed();
}
export function parseProof(proof) {
  const encoded=proof&&typeof proof==='object'&&!Array.isArray(proof)?proof.imageBase64:null;
  if(typeof encoded!=='string'||!encoded.length) {
    throw new ProofError(400,'Attach a JPEG evidence image before completing this quest.');
  }
  if(encoded.length>Math.ceil(MAX_PROOF_BYTES/3)*4) {
    throw new ProofError(413,'Evidence image must be no larger than 300 KiB.');
  }
  if(encoded.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) malformed();
  const bytes=Buffer.from(encoded,'base64');
  if(bytes.length>MAX_PROOF_BYTES) throw new ProofError(413,'Evidence image must be no larger than 300 KiB.');
  if(bytes.toString('base64')!==encoded) malformed();
  const {width,height}=jpegDimensions(bytes);
  return {proofId:randomUUID(),digest:createHash('sha256').update(bytes).digest('hex'),
    status:'submitted-unverified',source:'server',width,height,mime:'image/jpeg',bytes};
}
