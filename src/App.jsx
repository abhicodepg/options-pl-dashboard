import React, { useEffect, useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, ReferenceLine, CartesianGrid } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from './components/ui/card';
import { Button } from './components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from './components/ui/table';
import Journal from './Journal';
import db from './db';

function useLocalStorage(key, initialValue){
  const [state,setState]=useState(()=>{ try{ const raw=localStorage.getItem(key); return raw?JSON.parse(raw):initialValue }catch{ return initialValue }});
  useEffect(()=>{ try{ localStorage.setItem(key, JSON.stringify(state)); }catch{} },[key,state]);
  return [state,setState];
}

const Stat = ({label,value,sub,tone}) => (
  <div className="footer-stat">
    <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
    <div className={"text-lg font-semibold "+(tone==='pos'?'text-emerald-600':tone==='neg'?'text-rose-600':'')}>{value}</div>
    {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
  </div>
);

function CurrencySwitch({value,onChange}){
  return (
    <div onClick={()=>onChange(!value)} className={'switch '+(value?'switch-on':'')} role="switch" aria-checked={value}>
      <span className="switch-dot"></span>
    </div>
  )
}

function ProjectedPL({ entry, contracts, rate }){
  const [showTable,setShowTable]=useLocalStorage('proj_show_table', false);
  const [useCAD,setUseCAD]=useLocalStorage('proj_use_cad', false);
  const e=parseFloat(entry), c=parseInt(contracts||'0',10), r=parseFloat(rate);
  const valid=[e,c,r].every(v=>Number.isFinite(v)) && e>0 && c>0 && r>0;
  const data = useMemo(()=>{
    if(!valid) return [];
    const rows=[]; for(let pct=-100;pct<=100;pct+=10){ const price=e*(1+pct/100); const perShare=price-e; const totalUSD=perShare*c*100; const totalCAD=totalUSD*r; rows.push({ pct, price, perShare, totalUSD, totalCAD }); }
    return rows;
  },[valid,e,c,r]);
  const fmt0=n=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:0}):'—';
  const fmt2=n=>Number.isFinite(n)?n.toFixed(2):'—';

  const breakEven=e; // 0% change
  const maxLoss = valid? (data[0]?.totalUSD ?? 0) : 0;
  const maxGain = valid? (data[data.length-1]?.totalUSD ?? 0) : 0;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Projection & Analysis</CardTitle>
          <div className="card-subtitle">10% intervals from -100% to +100%</div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs">USD</span>
          <CurrencySwitch value={useCAD} onChange={setUseCAD} />
          <span className="text-xs">CAD</span>
          <Button variant="outline" className="ml-3" onClick={()=>setShowTable(v=>!v)}>{showTable?'Hide data':'Show detailed data'}</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!valid ? <div className="text-sm text-slate-500">Enter valid entry and contracts to see projections.</div> : (<>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="pct" tickFormatter={v=>v+'%'} />
                <YAxis tickFormatter={v=>'$'+fmt0(v)} />
                <Tooltip formatter={(v,n)=>['$'+Number(v).toLocaleString(),n]} labelFormatter={l=>l+'%'} />
                <Legend />
                <ReferenceLine y={0} stroke="#888" />
                {!useCAD && <Line type="monotone" dataKey="totalUSD" name="Total P&L (USD)" stroke="#14b8a6" dot />}
                {useCAD && <Line type="monotone" dataKey="totalCAD" name="Total P&L (CAD)" stroke="#0ea5e9" dot />}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Break-even Price" value={`$${fmt2(breakEven)}`} />
            <Stat label="Max Loss" value={`$${fmt0(useCAD?maxLoss*r:maxLoss)}`} tone="neg" sub={useCAD?'CAD':'USD'} />
            <Stat label="Max Gain" value={`$${fmt0(useCAD?maxGain*r:maxGain)}`} tone="pos" sub={useCAD?'CAD':'USD'} />
            <Stat label="RR" value="1:1" sub="(symmetric projection)" />
          </div>

          {showTable && (
            <div className="overflow-x-auto">
              <Table>
                <THead><TR><TH>% Change</TH><TH>Projected Price</TH><TH>P/L per Share</TH><TH>Total {useCAD?'CAD':'USD'}</TH></TR></THead>
                <TBody>
                  {data.map(d=>{ const total = useCAD? d.totalCAD : d.totalUSD; const cls = total>0?'row-pos':total<0?'row-neg':''; return (
                    <TR key={d.pct} className={(total>0?'bg-emerald-50/40':total<0?'bg-rose-50/40':'')+' hover:bg-slate-50 dark:hover:bg-slate-900/40'}>
                      <TD>{d.pct}%</TD>
                      <TD>${fmt2(d.price)}</TD>
                      <TD className={cls}>${fmt2(d.perShare)}</TD>
                      <TD className={cls}>${fmt2(total)}</TD>
                    </TR>
                  )})}
                </TBody>
              </Table>
            </div>
          )}
        </>)}
      </CardContent>
    </Card>
  )
}

function ProfitLossCard({ rate, onLossDetected, onProjectionInputs }){
  const [buy,setBuy]=useLocalStorage('calc_buy','');
  const [sell,setSell]=useLocalStorage('calc_sell','');
  const [contracts,setContracts]=useLocalStorage('calc_contracts','');
  const [commission,setCommission]=useLocalStorage('calc_commission','0');
  const [hard,setHard]=useLocalStorage('hard_stop_pct','30');

  const b=parseFloat(buy), s=parseFloat(sell), c=parseInt(contracts||'0',10), comm=parseFloat(commission||'0');
  const valid=[b,c,comm,rate].every(v=>Number.isFinite(v)) && c>0 && comm>=0 && rate>0;
  const haveExit=Number.isFinite(s);
  const perShare=valid && haveExit ? (s - b - comm) : NaN;
  const totalUSD=Number.isFinite(perShare)? perShare*c*100 : NaN;
  const totalCAD=Number.isFinite(perShare)? totalUSD*rate : NaN;
  const percent=valid && haveExit && b!==0 ? ((s-b)/b)*100 : NaN;
  const isLoss=Number.isFinite(perShare) && perShare<0;

  useEffect(()=>{ if(onProjectionInputs && Number.isFinite(b) && Number.isFinite(c)) onProjectionInputs({entry:b,contracts:c,rate}); },[buy,contracts,rate]); // eslint-disable-line
  useEffect(()=>{ if(onLossDetected && isLoss){ onLossDetected({ firstEntry:b, firstExit:s, firstContracts:c, lossPerShare:(b - s) + comm, commission:comm }); } },[isLoss,buy,sell,contracts,commission]); // eslint-disable-line

  const h=Number(hard)/100;
  const rrValid=Number.isFinite(b)&&b>0&&Number.isFinite(h)&&h>0;
  const stop=rrValid? b*(1-h) : NaN;
  const risk=rrValid? (b - stop) : NaN;
  const t1=rrValid? b + risk*1 : NaN;
  const t2=rrValid? b + risk*2 : NaN;
  const t3=rrValid? b + risk*3 : NaN;

  const saveTrade=async(type)=>{
    if(!valid || !haveExit) return;
    await db.entries.add({ date:new Date().toISOString(), type, title: type==='profit'?'Profit Trade':'Loss Trade',
      content:`Entry ${b.toFixed(2)}, Exit ${s.toFixed(2)}, Comm ${comm.toFixed(2)}, Contracts ${c}. HardStop ${hard}% -> Stop ${isFinite(stop)?stop.toFixed(3):'—'}, Targets: [${isFinite(t1)?t1.toFixed(3):'—'}, ${isFinite(t2)?t2.toFixed(3):'—'}, ${isFinite(t3)?t3.toFixed(3):'—'}]`,
      pnl:Number(totalUSD.toFixed(2)) });
    alert('Saved to Journal');
  };

  return (
    <Card>
      <CardHeader>
        <div><CardTitle>Trade Setup & Risk</CardTitle><div className="card-subtitle">Inputs for entry, exit, contracts and stop</div></div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div><div className="label">Entry (USD)</div><input className="input" type="number" step="0.01" value={buy} onChange={e=>setBuy(e.target.value)} placeholder="3.00" /></div>
          <div><div className="label">Exit (USD, optional)</div><input className="input" type="number" step="0.01" value={sell} onChange={e=>setSell(e.target.value)} placeholder="for realized P/L" /></div>
          <div><div className="label">Contracts</div><input className="input" type="number" min="1" step="1" value={contracts} onChange={e=>setContracts(e.target.value)} placeholder="1" /></div>
          <div><div className="label">Commission (USD/share)</div><input className="input" type="number" step="0.01" value={commission} onChange={e=>setCommission(e.target.value)} placeholder="0.00" /></div>
          <div><div className="label">Hard Stop (%)</div><input className="input" type="number" step="0.1" value={hard} onChange={e=>setHard(e.target.value)} placeholder="30" /></div>
        </div>

        {rrValid && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Stat label="Stop Loss" value={`$${stop.toFixed(3)}`} tone="neg" />
            <Stat label="Risk / share" value={`$${risk.toFixed(3)}`} tone="neg" />
            <Stat label="Target 1 (1:1)" value={`$${t1.toFixed(3)}`} tone="pos" />
            <Stat label="Target 2 (1:2)" value={`$${t2.toFixed(3)}`} tone="pos" />
            <Stat label="Target 3 (1:3)" value={`$${t3.toFixed(3)}`} tone="pos" />
          </div>
        )}

        {valid && haveExit && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="P/L per share" value={`$${perShare.toFixed(2)}`} tone={perShare>=0?'pos':'neg'} />
              <Stat label="% return" value={`${percent.toFixed(2)}%`} tone={percent>=0?'pos':'neg'} />
              <Stat label="Total (USD)" value={`$${totalUSD.toFixed(2)}`} tone={totalUSD>=0?'pos':'neg'} sub="Contracts × 100" />
              <Stat label="Total (CAD)" value={`$${totalCAD.toFixed(2)}`} tone={totalCAD>=0?'pos':'neg'} />
            </div>
            <div className="flex gap-2">
              {perShare >= 0 && (
  <Button onClick={() => saveTrade('profit')}>Save Trade</Button>
)}
{perShare < 0 && (
  <Button className="bg-rose-600 hover:bg-rose-700" onClick={() => saveTrade('loss')}>Save Loss Trade</Button>
)}

            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function RecoveryCard({ lossContext, visible, onClear }){
  const [secondEntry,setSecondEntry]=useLocalStorage('rec_second_entry','');
  const [secondContracts,setSecondContracts]=useLocalStorage('rec_second_contracts','');
  const e1=lossContext?.firstEntry, c1=lossContext?.firstContracts, comm=lossContext?.commission||0;
  const e2=parseFloat(secondEntry), c2=parseInt(secondContracts||'0',10);
  const ok=[e1,c1,e2,c2].every(v=>Number.isFinite(v)) && c2>0;
  const totalShares=ok? (c1*100 + c2*100) : NaN;
  const totalCost=ok? (e1*c1*100 + e2*c2*100 + comm*(c1*100 + c2*100)) : NaN;
  const avgCost=ok? totalCost/totalShares : NaN;
  const lossPerShare=lossContext?.lossPerShare ?? NaN;
  const breakEven = ok && Number.isFinite(lossPerShare) ? (avgCost + lossPerShare) : NaN;
  const t10 = Number.isFinite(breakEven) ? breakEven*1.10 : NaN;
  if(!visible) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Recovery Planner</CardTitle><Button variant="outline" onClick={onClear}>Clear</Button></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div><div className="label">Second Entry (USD)</div><input className="input" type="number" step="0.01" value={secondEntry} onChange={e=>setSecondEntry(e.target.value)} placeholder="1.80" /></div>
          <div><div className="label">Second Contracts</div><input className="input" type="number" min="1" step="1" value={secondContracts} onChange={e=>setSecondContracts(e.target.value)} placeholder="1" /></div>
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          <Stat label="Average Cost" value={Number.isFinite(avgCost)?`$${avgCost.toFixed(2)}`:'—'} />
          <Stat label="Break-even sell" value={Number.isFinite(breakEven)?`$${breakEven.toFixed(2)}`:'—'} />
          <Stat label="+10% target" value={Number.isFinite(t10)?`$${t10.toFixed(2)}`:'—'} />
        </div>
        <Button variant="outline" onClick={async()=>{ if(!ok) return; await db.entries.add({ date:new Date().toISOString(), type:'recovery', title:'Recovery Plan', content:`Avg ${avgCost.toFixed(2)}, BE ${breakEven.toFixed(2)} (+10% ${t10.toFixed(2)})`, pnl:0 }); alert('Saved recovery plan'); }}>Save Recovery Plan</Button>
      </CardContent>
    </Card>
  )
}

export default function App(){
  const [tab,setTab]=useState('dashboard');
  const [rate,setRate]=useLocalStorage('fxRate',1.40);
  const [fxStatus,setFxStatus]=useState('');
  const [projectionInputs,setProjectionInputs]=useState({ entry:null, contracts:null, rate:null });
  const [recoveryVisible,setRecoveryVisible]=useState(false);
  const [lossContext,setLossContext]=useState(null);

  useEffect(()=>{ (async()=>{ try{ setFxStatus('Updating…'); const res=await fetch('https://api.exchangerate.host/latest?base=USD&symbols=CAD'); const data=await res.json(); if(data && data.rates && data.rates.CAD){ setRate(Number(data.rates.CAD.toFixed(4))); setFxStatus('Live'); } else setFxStatus('Manual'); }catch{ setFxStatus('Manual'); } })() },[setRate]);

  const onLossDetected = (ctx)=>{ setLossContext(ctx); setRecoveryVisible(true); };

  return (
    <div>
      <div className="bg-white/70 dark:bg-slate-900/70 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="container py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="text-sm font-semibold">Options P&L v12.3</div>
            <nav className="flex gap-2">
              <button onClick={()=>setTab('dashboard')} className={'px-3 py-1.5 rounded-lg text-sm '+(tab==='dashboard'?'bg-primary text-white':'hover:bg-slate-100 dark:hover:bg-slate-800')}>Dashboard</button>
              <button onClick={()=>setTab('journal')} className={'px-3 py-1.5 rounded-lg text-sm '+(tab==='journal'?'bg-primary text-white':'hover:bg-slate-100 dark:hover:bg-slate-800')}>Journal</button>
            </nav>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300">USD→CAD: <span className="font-semibold">{rate.toFixed(4)}</span> <span className="ml-2 text-slate-400">({fxStatus})</span></div>
        </div>
      </div>

      {tab==='dashboard' ? (
        <div className="container py-6 space-y-6">
          <div className="grid md:grid-cols-2 gap-6 items-start">
            <ProfitLossCard rate={rate} onLossDetected={onLossDetected} onProjectionInputs={setProjectionInputs}/>
            <ProjectedPL entry={projectionInputs.entry} contracts={projectionInputs.contracts} rate={projectionInputs.rate ?? rate}/>
          </div>
          <RecoveryCard lossContext={lossContext} visible={recoveryVisible} onClear={()=>{ setRecoveryVisible(false); setLossContext(null); }}/>
          <div className="text-center text-xs text-slate-500 dark:text-slate-400">Assumes 100 shares/contract. Commission is per share.</div>
        </div>
      ) : (
        <Journal/>
      )}
    </div>
  )
}
