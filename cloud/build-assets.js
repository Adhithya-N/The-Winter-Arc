import {copyFile,mkdir,readdir,writeFile} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {portraitAssets} from '../portraits.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const out=resolve(root,'cloud-public')
const allowed=['index.html','app.js','core.js','art.js','legends.js','portraits.js','style.css','sw.js','manifest.webmanifest','arc-180.png','arc-192.png','arc-512.png',...Object.values(portraitAssets).filter(p=>p.type==='image').map(p=>p.url)]
if(allowed.some(f=>!/^[-a-zA-Z0-9_.]+$/.test(f)))throw new Error('Unexpected asset path')
await mkdir(out,{recursive:true})
for(const file of await readdir(out,{withFileTypes:true})){
 if(!file.isFile())throw new Error('Unexpected directory in the generated asset folder')
 if(!allowed.includes(file.name)&&!['logo.png','_headers'].includes(file.name))throw new Error('Unexpected file in the generated asset folder')
}
for(const f of allowed)await copyFile(resolve(root,f),resolve(out,f))
// Local source currently has no logo.png; use the existing Winter Arc icon instead.
await copyFile(resolve(root,'arc-192.png'),resolve(out,'logo.png'))
await writeFile(resolve(out,'_headers'),`/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
`)
console.log('Prepared '+(allowed.length+2)+' public assets. No source tests, credentials, or database files copied.')
