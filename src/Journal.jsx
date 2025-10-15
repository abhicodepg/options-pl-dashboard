import React, { useEffect, useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from './components/ui/card';
import { Button } from './components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from './components/ui/table';
import db from './db';

const GREEN = '#10b981'; const RED = '#ef4444';
const sum = arr => arr.reduce((a,b)=>a+(+b||0),0);

function groupByDay(entries){
  const map={};
  for(const e of entries){
    const d=new Date(e.date);
    const k = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const v = Number(e.pnl);
    map[k]=(map[k]||0)+(Number.isFinite(v)?v:0);
  }
  return map;
}

function Calendar({ entries }){
  const [cursor, setCursor]=useState(()=>{const t=new Date();return new Date(t.getFullYear(),t.getMonth(),1)});
  const daily=useMemo(()=>groupByDay(entries),[entries]);
  const y=cursor.getFullYear(), m=cursor.getMonth();
  const first=new Date(y,m,1), start=first.getDay(), days=new Date(y,m+1,0).getDate();
  const cells=[]; for(let i=0;i<start;i++) cells.push(null); for(let d=1;d<=days;d++) cells.push(new Date(y,m,d));
  const label = d => { const k = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); const v = daily[k]; if(v==null) return ''; return (v>0?'+':'')+v.toFixed(0); };
  const color = d => { const k = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); const v = daily[k]||0; if(v>0) return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-900'; if(v<0) return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/20 dark:text-rose-300 dark:border-rose-900'; return 'bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'; };
  return (<Card><CardHeader><CardTitle>Monthly P&L Calendar</CardTitle></CardHeader><CardContent>
    <div className="flex justify-between mb-3">
      <Button variant="outline" onClick={()=>setCursor(new Date(y,m-1,1))}>Prev</Button>
      <div className="text-sm font-medium">{cursor.toLocaleString(undefined,{month:'long',year:'numeric'})}</div>
      <Button variant="outline" onClick={()=>setCursor(new Date(y,m+1,1))}>Next</Button>
    </div>
    <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 mb-1"><div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div></div>
    <div className="grid grid-cols-7 gap-1">{cells.map((d,i)=>(<div key={i} className={'rounded-lg border p-2 h-16 '+(d?color(d):'bg-transparent border-transparent') }>{d&&<div className="text-xs font-semibold">{d.getDate()}</div>}{d&&<div className="text-[10px]">{label(d)}</div>}</div>))}</div>
  </CardContent></Card>)
}

export default function Journal(){
  const [entries,setEntries]=useState([]);
  const [filter,setFilter]=useState('all');
  const [editingId,setEditingId]=useState(null);
  const [draft,setDraft]=useState({ title:'',content:'',type:'profit',pnl:'' });

  const refresh=async()=> setEntries(await db.entries.toArray());
  useEffect(()=>{ refresh(); },[]);

  const todayKey = (()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0') })();
  const byDay = useMemo(()=>groupByDay(entries),[entries]);
  const todayTotal = byDay[todayKey] || 0;
  const wins = entries.filter(e=>Number(e.pnl)>0).length;
  const losses = entries.filter(e=>Number(e.pnl)<0).length;
  const pieWinsLosses = [{name:'Wins',value:wins},{name:'Losses',value:losses}];
  const pos = sum(entries.filter(e=>Number(e.pnl)>0).map(e=>Number(e.pnl)));
  const neg = Math.abs(sum(entries.filter(e=>Number(e.pnl)<0).map(e=>Number(e.pnl))));
  const pieProfitLoss = [{name:'Profit $',value:pos},{name:'Loss $',value:neg}];

  const list = entries.filter(e=>filter==='all'?true:(e.type===filter)).sort((a,b)=>new Date(b.date)-new Date(a.date));

  const startEdit=(e)=>{ setEditingId(e.id); setDraft({ title:e.title||'', content:e.content||'', type:e.type||'profit', pnl: Number.isFinite(e.pnl)?e.pnl:''}); }
  const cancel=()=>{ setEditingId(null); setDraft({ title:'',content:'',type:'profit',pnl:''}); }
  const save=async(id)=>{ await db.entries.update(id,{ ...draft, pnl: draft.pnl===''?null:Number(draft.pnl)}); await refresh(); cancel(); }
  const del=async(id)=>{ if(!confirm('Delete entry?')) return; await db.entries.delete(id); await refresh(); }
  const exportJSON=async()=>{ const all=await db.entries.toArray(); const blob=new Blob([JSON.stringify(all,null,2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='journal.json'; a.click(); URL.revokeObjectURL(url); }

  return (
    <div className="container py-6 space-y-6">
      <div className="grid md:grid-cols-3 gap-6">
        <Card className="md:col-span-1"><CardHeader><CardTitle>Today</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className={(todayTotal>0?'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300':todayTotal<0?'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300':'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300')+' rounded-xl p-4'}>
              <div className="text-xs">Net P&L</div><div className="text-2xl font-bold">{(todayTotal>0?'+':'')+todayTotal.toFixed(2)}</div>
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400">Entries: {entries.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Wins vs Losses (count)</CardTitle></CardHeader>
          <CardContent className="flex items-center justify-center h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie dataKey="value" data={pieWinsLosses} innerRadius={60} outerRadius={100} paddingAngle={4}>
                  <Cell fill={GREEN}/><Cell fill={RED}/>
                </Pie>
                <Tooltip/><Legend/>
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Profit vs Loss (amount)</CardTitle></CardHeader>
          <CardContent className="flex items-center justify-center h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie dataKey="value" data={pieProfitLoss} innerRadius={60} outerRadius={100} paddingAngle={4}>
                  <Cell fill={GREEN}/><Cell fill={RED}/>
                </Pie>
                <Tooltip/><Legend/>
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
      <Calendar entries={entries}/>
      <Card>
        <CardHeader className="flex items-center justify-between"><CardTitle>Journal Entries</CardTitle>
          <div className="flex gap-2 items-center">
            <select className="input" value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="all">All</option><option value="profit">Profit</option><option value="loss">Loss</option><option value="recovery">Recovery</option>
            </select>
            <Button variant="outline" onClick={exportJSON}>Export JSON</Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <THead><TR><TH>Date</TH><TH>Type</TH><TH>Title</TH><TH>Details</TH><TH>P&L</TH><TH>Actions</TH></TR></THead>
            <TBody>
              {list.length===0 && <TR><TD colSpan={6}>No entries yet.</TD></TR>}
              {list.map(e=>{ const editing=editingId===e.id; return (
                <TR key={e.id}>
                  <TD>{new Date(e.date).toLocaleString()}</TD>
                  <TD className="capitalize">{editing?<select className="input" value={draft.type} onChange={ev=>setDraft({...draft,type:ev.target.value})}>
                    <option value="profit">Profit</option><option value="loss">Loss</option><option value="recovery">Recovery</option>
                  </select>:(e.type||'—')}</TD>
                  <TD>{editing?<input className="input" value={draft.title} onChange={ev=>setDraft({...draft,title:ev.target.value})}/>:(e.title||'—')}</TD>
                  <TD style={{minWidth:'300px'}}>{editing?<textarea className="input" rows="2" value={draft.content} onChange={ev=>setDraft({...draft,content:ev.target.value})}/>:(e.content||'—')}</TD>
                  <TD className={(e.pnl>0?'text-emerald-600':e.pnl<0?'text-rose-600':'')}>{editing?<input className="input" type="number" value={draft.pnl} onChange={ev=>setDraft({...draft,pnl:ev.target.value})}/>:(Number.isFinite(e.pnl)?e.pnl.toFixed(2):'—')}</TD>
                  <TD className="whitespace-nowrap">
                    {!editing && <Button variant="outline" onClick={()=>startEdit(e)}>Edit</Button>}
                    {editing && <Button className="mr-2" onClick={()=>save(e.id)}>Save</Button>}
                    {editing && <Button variant="outline" onClick={cancel}>Cancel</Button>}
                    <Button variant="outline" className="ml-2" onClick={async()=>{ if(!confirm('Delete entry?')) return; await db.entries.delete(e.id); await refresh(); }}>Delete</Button>
                  </TD>
                </TR>
              )})}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
