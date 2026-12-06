import sharp from '../../node_modules/sharp/lib/index.js';
import fs from 'fs';
const P='../../public/', B=P+'brand/'; fs.mkdirSync(B,{recursive:true});
const svg=f=>fs.readFileSync('out/'+f);
const r=(f,w,h,o)=>sharp(svg(f),{density:288}).resize(w,h,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png({compressionLevel:9}).toFile(o);
// nav / schema logo: transparent mark
await r('mark.svg',256,256,P+'logo.png');
// favicon + app icons
await r('icon-tile.svg',512,512,'../../app/icon.png');
await r('icon-full-small.svg',180,180,'../../app/apple-icon.png');
await r('icon-full.svg',192,192,P+'icon-192.png');
await r('icon-full.svg',512,512,P+'icon-512.png');
// maskable: mark inside the central 80% safe zone (already ~58%)
// favicon.ico: PNG-in-ICO, 16/32/48
const sizes=[16,32,48];
const pngs=await Promise.all(sizes.map(s=>sharp(svg('icon-tile-small.svg'),{density:600}).resize(s,s).png().toBuffer()));
const head=Buffer.alloc(6);head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4);
let off=6+16*sizes.length;const ents=[];
pngs.forEach((b,i)=>{const e=Buffer.alloc(16);e[0]=sizes[i];e[1]=sizes[i];e.writeUInt16LE(1,4);e.writeUInt16LE(32,6);e.writeUInt32LE(b.length,8);e.writeUInt32LE(off,12);off+=b.length;ents.push(e)});
const ico=Buffer.concat([head,...ents,...pngs]);
fs.writeFileSync(P+'favicon.ico',ico);fs.writeFileSync('../../app/favicon.ico',ico);
// social
await r('og.svg',1200,630,P+'og-image.png');
await r('icon-full.svg',1080,1080,B+'facebook-profile-1080.png');
await r('cover.svg',1640,624,B+'facebook-cover-1640x624.png');
await r('lockup.svg',1520,400,B+'logo-lockup-light.png');
await r('lockup-dark.svg',1520,400,B+'logo-lockup-dark.png');
await r('mark.svg',1024,1024,B+'logo-mark-1024.png');
for(const f of ['mark.svg','lockup.svg','lockup-dark.svg']) fs.copyFileSync('out/'+f,B+f.replace('mark','logo-mark').replace('lockup','logo-lockup'));
console.log('exported');
