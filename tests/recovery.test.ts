import {test,expect} from 'vitest'
import fs from 'node:fs'
import {defaults,day,type Q,type Result,Attempt} from '../src/domain'
import {adaptivePlan,balanced,mixes,recoverySet} from '../src/engine/recovery'
import {eligible,ordinary,levelOf} from '../src/engine/skills'
import {generate} from '../src/engine/quant'
import {scoreHistory} from '../src/engine/scores'
const bank:Q[]=JSON.parse(fs.readFileSync('public/bank/quant.json','utf8'))
const qs=bank.filter(q=>ordinary(q)&&eligible(q)&&q.skill==='percentages')
const time=new Date(2026,11,17,9).getTime()
function row(q:Q,i:number,win=false):Result{
 return Attempt.parse({id:'row'+i,session:'set'+i,at:time+i,q,value:win?q.answer:['negative'],points:+win,total:1,seconds:32,assisted:false,first:true,changed:0,timeout:false,flag:false,diagnosis:{cause:'wrong_percentage_base',factors:[],why:'',evidence:[],follow:[],confidence:'likely'}})
}
test('all difficulty defaults meet the requested proportions with adequate supply',()=>{
 const pool=Array.from({length:5},(_,i)=>Array.from({length:100},()=>({items:[{...qs[0],quality:{...qs[0].quality!,level:i+1}}]}))).flat()
 for(const mix of Object.values(mixes)){
 const counts=[0,0,0,0,0]
 let n=0
 balanced(pool,mix,g=>{if(n===100)return false;counts[levelOf(g.items[0])-1]++;n++;return true})
 expect(counts).toEqual(mix)
 }
})
test('recurrence, guided work, delayed fresh reassessment and exit without changing mock estimates',()=>{
 const rows=qs.slice(0,4).map((q,i)=>row(q,i))
 const plan=()=>adaptivePlan('GRE',rows,[],defaults)
 expect(plan()).toMatchObject({skill:'percentages',pace:'Recovery',count:4})
 const initial=recoverySet(plan(),bank,rows,[])
 expect(initial.length).toBeGreaterThan(2)
 const guided=initial.map((q,i)=>({...row(q,10+i,true),session:'guided',assisted:true,coaching:{kind:'remediation' as const,recovery:true,skill:q.skill}}))
 rows.push(...guided)
 expect(plan().due).toBe(day(2,new Date(time)))
 const fresh=recoverySet(plan(),bank,rows,[])
 expect(fresh.length).toBeGreaterThanOrEqual(2)
 expect(fresh.every(q=>!rows.some(a=>a.q.id===q.id||a.q.fingerprint===q.fingerprint)&&ordinary(q)&&eligible(q)&&!q.protected)).toBe(true)
 rows.push(...fresh.map((q,i)=>({...row(q,20+i,true),at:time+3*86400000,session:'check',coaching:{kind:'checkpoint' as const,recovery:true,skill:q.skill}})))
 expect(plan()).toMatchObject({passed:true,pace:'Normal'})
 expect(scoreHistory('GRE',[],rows)).toEqual([])
 rows.at(-1)!.certainty=1
 expect(plan().passed).toBe(false)
})
test('advanced needs sustained, independent, timely hard performance',()=>{
 const all=Array.from({length:22},(_,i)=>row({...generate(i+111,'linear',3),difficulty:3,quality:undefined},i,true))
 expect(adaptivePlan('GRE',all,[],defaults).pace).toBe('Advanced')
 expect(adaptivePlan('GRE',all.map(a=>({...a,assisted:true})),[],defaults).pace).toBe('Normal')
 expect(adaptivePlan('TOEFL',all,[],defaults).pace).toBe('Normal')
})
