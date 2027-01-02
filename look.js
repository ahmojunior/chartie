// is every size of app/icon.ico inside the built files, byte for byte?
const fs=require("fs"),ico=fs.readFileSync("app/icon.ico"),n=ico.readUInt16LE(4),out=[];
for(const f of ["dist/unzipped/chartie.exe","dist/chartie.exe"]){const b=fs.readFileSync(f),hit=[];
 for(let i=0;i<n;i++){const e=6+16*i,size=ico.readUInt32LE(e+8),at=ico.readUInt32LE(e+12);if(b.includes(ico.subarray(at,at+size)))hit.push(ico[e]||256)}
 out.push(`${f}: ${hit.length} of ${n} sizes (${hit.join(" ")})`)}
console.log("::notice::"+out.join("; "));
