import sharp from '../../node_modules/sharp/lib/index.js';
import fs from 'fs';
// SVGs have explicit width/height at 72dpi; density 288 = 4x supersample, then resize down (lanczos).
const r=(f,w,h,o)=>sharp(fs.readFileSync('out/'+f),{density:288}).resize(w,h).png().toFile('out/'+o);
await r('mark.svg',512,512,'mark-512.png');
await r('icon-tile.svg',512,512,'icon-512.png');
await r('icon-tile-small.svg',64,64,'icon-64.png');
await r('lockup.svg',760,200,'lockup.png');
await r('cover.svg',1640,624,'cover.png');
await r('og.svg',1200,630,'og.png');
await r('icon-full.svg',1080,1080,'fb-profile.png');
console.log('done');
