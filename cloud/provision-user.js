// Run only on the owner's trusted laptop after account provisioning is approved.
// This writes separate local private files. It does not connect to Cloudflare.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {newAccessKey,accessHash} from './auth.js'
const slot=Number(process.argv[2])
const destination=process.argv[3]
if(!Number.isInteger(slot)||slot<1||slot>5||!destination)throw new Error('Usage: node cloud/provision-user.js <slot 1-5> <new private folder>')
const folder=resolve(destination)
await mkdir(folder,{mode:0o700}) // Fail if the folder already exists; never overwrite previous keys.
const id=crypto.randomUUID(),key=newAccessKey(),hash=await accessHash(key)
const sql=`INSERT INTO arc_accounts(id,slot,key_hash,active) VALUES('${id}',${slot},'${hash}',1);\n`
await writeFile(join(folder,'account.sql'),sql,{mode:0o600,flag:'wx'})
await writeFile(join(folder,'private-access-key.txt'),key+'\n',{mode:0o600,flag:'wx'})
console.log('Created account SQL (hash only) and a separate private key file. No cloud changes. Store the key securely; never upload or commit it.')
