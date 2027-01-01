// D1 persists complete states in bounded parts. No private data goes in static assets.
// Use one consistent snapshot query, then an atomic revision-guarded batch to commit.
export const PART_SIZE=262144 // UTF-16 units, at most 786432 UTF-8 bytes per part.
export const MAX_PARTS=128 // fail closed before a batch or Worker memory becomes unsafe.
export function splitState(json){
 const parts=[]
 for(let start=0;start<json.length;){
  let end=Math.min(start+PART_SIZE,json.length)
  // Do not split an astral Unicode character across SQL string bindings.
  if(end<json.length&&json.charCodeAt(end-1)>=0xd800&&json.charCodeAt(end-1)<=0xdbff)end--
  parts.push(json.slice(start,end))
  start=end
  if(parts.length>MAX_PARTS)throw new Error('Cloud state capacity reached')
 }
 return parts
}
const META='SELECT revision, write_token, day, settle_at, part_count FROM arc_profiles WHERE id=?'
const READ=`SELECT p.revision, p.write_token, p.day, p.settle_at, p.part_count, c.part, c.payload
 FROM arc_profiles p LEFT JOIN arc_state_parts c ON c.profile_id=p.id
 WHERE p.id=? ORDER BY c.part`
const INIT='INSERT INTO arc_profiles(id) VALUES(?) ON CONFLICT(id) DO NOTHING'
const CLAIM=`UPDATE arc_profiles SET revision=?, write_token=?, day=?, settle_at=?, part_count=?
 WHERE id=? AND revision=? AND write_token IS ?`
const PUT=`INSERT INTO arc_state_parts(profile_id,part,payload)
 SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM arc_profiles WHERE id=? AND write_token=?)
 ON CONFLICT(profile_id,part) DO UPDATE SET payload=excluded.payload`
const TRIM=`DELETE FROM arc_state_parts WHERE profile_id=? AND part>=?
 AND EXISTS(SELECT 1 FROM arc_profiles WHERE id=? AND write_token=?)`
export class D1Store{
 constructor(db){if(!db)throw new Error('Missing database binding');this.db=db}
 async meta(id){return this.db.prepare(META).bind(id).first()}
 async load(id){
  const {results:rows}=await this.db.prepare(READ).bind(id).all()
  if(!rows.length)return {revision:0,token:null,parts:[],state:null}
  const {revision,write_token:token,part_count:count}=rows[0]
  // A missing or damaged record must not silently turn into an empty journal.
  if(count===0&&revision===0&&token===null&&rows.length===1&&rows[0].part===null)return {revision,token,parts:[],state:null}
  if(rows.length!==count||count<1||count>MAX_PARTS||rows.some((r,i)=>r.part!==i||typeof r.payload!=='string'))throw new Error('Stored state incomplete')
  const parts=rows.map(r=>r.payload)
  const state=JSON.parse(parts.join(''))
  if(!state||state.revision!==revision)throw new Error('Stored revision mismatch')
  return {revision,token,parts,state}
 }
 async save(id,previous,state,token=crypto.randomUUID()){
  const revision=previous.revision+1
  if(state.revision!==revision)throw new Error('Incorrect state revision')
  const parts=splitState(JSON.stringify(state))
  const timer=state.timer
  const settleAt=timer&&timer.start!==null?timer.start+timer.left:null
  const stmt=(sql,...args)=>this.db.prepare(sql).bind(...args)
  const batch=[stmt(INIT,id),stmt(CLAIM,revision,token,state.today,settleAt,parts.length,id,previous.revision,previous.token)]
  // Unchanged chunks are left in place. Every mutation is conditional on this unique claim.
  for(let i=0;i<parts.length;i++)if(parts[i]!==previous.parts[i])batch.push(stmt(PUT,id,i,parts[i],id,token))
  if(parts.length<previous.parts.length)batch.push(stmt(TRIM,id,parts.length,id,token))
  const results=await this.db.batch(batch)
  if(results.some(r=>r.success===false))throw new Error('Cloud write failed')
  return results[1].meta.changes===1?token:null
 }
}
