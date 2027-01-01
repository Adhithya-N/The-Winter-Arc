// Test-only D1 binding backed by Node's real SQLite database.
// The production Worker imports neither this module nor Node SQLite.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const schema=readFileSync(new URL('./schema.sql',import.meta.url),'utf8')
export class TestD1{
 constructor(path=':memory:'){
  this.db=new DatabaseSync(path)
  this.db.exec(schema)
  this.reads=0;this.batches=0
 }
 prepare(sql){
  const db=this.db,owner=this
  return {bind(...args){
   return {sql,args,
    async first(){owner.reads++;return db.prepare(sql).get(...args)??null},
    async all(){owner.reads++;return {success:true,results:db.prepare(sql).all(...args)}},
    async run(){return {success:true,meta:{changes:Number(db.prepare(sql).run(...args).changes)}}}
   }
  }}
 }
 async batch(statements){
  this.batches++
  this.db.exec('BEGIN IMMEDIATE')
  try{
   const results=statements.map(({sql,args})=>({
    success:true,meta:{changes:Number(this.db.prepare(sql).run(...args).changes)}
   }))
   this.db.exec('COMMIT')
   return results
  }catch(e){this.db.exec('ROLLBACK');throw e}
 }
 close(){this.db.close()}
}
