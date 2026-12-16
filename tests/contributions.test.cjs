const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function contributionCents('),end=html.indexOf('function renderReports(){',start);
assert.ok(start>0&&end>start);new vm.Script(html.slice(html.indexOf('const SUPABASE_URL'),html.lastIndexOf('</script>')));
const samples=[
 {id:'1',number:'PED-1',customer:'Cliente A',product:'Agenda',date:'2026-12-01',qty:10,total:250,cost:100,received:100},
 {id:'2',number:'PED-2',customer:'Cliente B',product:'Sacola',date:'2026-12-02',total:50,cost:60,received:50},
 {id:'3',number:'PED-3',customer:'Cliente C',product:'Calendário',date:'2026-11-02',total:100,cost:0,received:100,contributionPayments:{tithe:{amountCents:1000,paidAt:'2026-11-05T12:00:00Z'}}},
 {id:'4',number:'PED-4',customer:'<script>alert(1)</script>',product:'Chaveiro',date:'2026-12-03',total:200,received:0},
 {id:'5',number:'PED-5',date:'2026-10-01',total:150,cost:30,received:150,contributionPayments:{tithe:{amountCents:1200},offering:{amountCents:1200}}},
 {id:'6',number:'PED-6',date:'2027-01-01',total:200,cost:50,received:0},
 {id:'7',number:'PED-7',date:'',total:100,cost:50,received:0}
];
let edits=0,saves=0,alerts=[],renders=0;const dom=new Map();
function node(id){if(!dom.has(id))dom.set(id,{value:id==='contributionMonth'?'__current__':'',textContent:'',innerHTML:'',style:{},classList:{add(){}},querySelectorAll:()=>[]});return dom.get(id)}
class Clock extends Date{constructor(...args){super(...(args.length?args:['2026-12-16T12:00:00Z']))}}
const ctx=vm.createContext({db:{orders:samples},document:{getElementById:node},money:v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),dateBR:s=>s||'-',htmlSafe:v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])),openOrder(){edits++},Date:Clock,Number,Math,Intl,currentUser:{id:'demo'},cloudReady:true,conflict:false,alert:m=>alerts.push(m),confirm:()=>true,save:()=>saves++,renderAll:()=>renders++,closeModal(){},toast(){},parseOrderNumber:id=>{const val=node(id).value.trim().replace(',','.');return val&&Number.isFinite(Number(val))?Number(val):null}});
vm.runInContext(html.slice(start,end),ctx);
const plain=x=>JSON.parse(JSON.stringify(x)),calc=o=>plain(ctx.contributionForOrder(o));
assert.equal(ctx.contributionCurrentMonth(),'2026-12');
let a=calc(samples[0]);assert.equal(a.gross,25000);assert.equal(a.cost,10000);assert.equal(a.profit,15000);assert.equal(a.tithe,1500);assert.equal(a.offering,1500);assert.equal(a.pendingTotal,3000);assert.equal(a.remaining,12000);assert.equal(a.payment,'partial');
let b=calc(samples[1]);assert.equal(b.profit,-1000);assert.equal(b.tithe,0);assert.equal(b.offering,0);assert.equal(b.tithePayment.status,'none');
let c=calc(samples[2]);assert.equal(c.tithePayment.status,'paid');assert.equal(c.offeringPayment.status,'pending');assert.equal(c.pendingTotal,1000);
assert.equal(calc(samples[3]).valid,false);assert.equal(calc(samples[3]).pendingTotal,null);
assert.equal(calc({total:1.01,cost:.96,received:1.01}).tithe,1);
assert.equal(calc({total:1.04,cost:1,received:0}).tithe,0);
assert.equal(calc({total:100,cost:'',received:0}).valid,false);
assert.equal(calc({total:-1,cost:0,received:0}).valid,false);
assert.equal(ctx.contributionCostAmount('total',100,null,null).totalCents,10000);
assert.deepEqual(plain(ctx.contributionCostAmount('unit',null,25,2.4)),{method:'unit',quantity:25,unitCost:2.4,totalCents:6000});
assert.equal(ctx.contributionCostAmount('unit',null,3,1.335).totalCents,401);
assert.equal(ctx.contributionCostAmount('unit',null,0,3),null);
assert.equal(ctx.contributionCostAmount('unit',null,3,-1),null);
assert.equal(ctx.contributionCostAmount('total',null,null,null),null);
assert.equal(ctx.contributionCostAmount('unit',null,3,'   '),null);
const summary=plain(ctx.contributionSummary(samples,'2026-12','2026-12'));
assert.equal(summary.period.pendingTotal,3000);assert.equal(summary.previous.pendingTotal,1000);assert.equal(summary.pendingTotal,4000);assert.equal(summary.pendingTithe,1500);assert.equal(summary.pendingOffering,2500);assert.deepEqual(summary.previousRows.map(r=>r.order.id),['3']);
assert.equal(ctx.contributionSummary(samples,'2026-11','2026-12').pendingTotal,1000);
assert.equal(ctx.contributionSummary(samples,'2026-11','2026-12').includePrevious,false);
assert.equal(ctx.contributionSummary(samples,'','2026-12').pendingTotal,8000);
assert.deepEqual(plain(ctx.contributionRows(samples,{month:'2026-12',payment:'paid'})).map(r=>r.order.id),['2']);
assert.deepEqual(plain(ctx.contributionRows(samples,{search:'agenda'})).map(r=>r.order.id),['1']);
assert.deepEqual(plain(ctx.contributionRows(samples,{settlement:'paid'})).map(r=>r.order.id),['5']);
assert.deepEqual(plain(ctx.contributionRows(samples,{beforeMonth:'2026-12',settlement:'pending'})).map(r=>r.order.id),['3']);
assert.ok(plain(ctx.contributionMonthOptions([],'2026-12')).some(x=>x.value==='2026-12'));
const before=JSON.stringify(samples);
ctx.renderContributions();assert.equal(node('contributionMonth').value,'2026-12');assert.match(node('contributionCards').innerHTML,/Dízimos \(10%\)/);assert.match(node('contributionBalances').innerHTML,/Pendências de meses anteriores/);assert.match(node('contributionBalances').innerHTML,/Total pendente \(mês \+ anteriores\)/);
assert.match(node('contributionWarnings').textContent,/ausente\/inválido/);assert.match(node('contributionPreviousTable').innerHTML,/PED-3/);assert.doesNotMatch(node('contributionPreviousTable').innerHTML,/PED-5/);
assert.match(node('contributionTable').innerHTML,/&lt;script&gt;/);assert.ok(!node('contributionTable').innerHTML.includes('<script>'));assert.match(node('contributionTable').innerHTML,/Lançar custo/);assert.match(node('contributionTable').innerHTML,/Marcar pago/);
assert.equal(JSON.stringify(samples),before);assert.equal(edits,0);assert.equal(saves,0);
ctx.setContributionPayment('1','tithe','paid');assert.equal(calc(samples[0]).tithePayment.status,'paid');assert.equal(calc(samples[0]).offeringPayment.status,'pending');assert.equal(saves,1);
ctx.openContributionCost('1');node('contributionCostMethod').value='unit';node('contributionCostQty').value='10';node('contributionUnitCost').value='5,00';ctx.refreshContributionCost();assert.match(node('contributionCostPreview').textContent,/50,00/);ctx.saveContributionCost();
assert.equal(samples[0].cost,50);assert.equal(samples[0].contributionCost.totalCents,5000);assert.equal(calc(samples[0]).tithe,2000);
assert.equal(calc(samples[0]).tithePayment.status,'partial');assert.equal(calc(samples[0]).tithePayment.paid,1500);assert.equal(calc(samples[0]).tithePayment.outstanding,500);
assert.equal(calc(samples[0]).offeringPayment.outstanding,2000);
ctx.setContributionPayment('1','tithe','paid');assert.equal(calc(samples[0]).tithePayment.paid,2000);assert.equal(calc(samples[0]).tithePayment.outstanding,0);
ctx.setContributionPayment('1','offering','paid');assert.equal(calc(samples[0]).pendingTotal,0);
ctx.setContributionPayment('1','offering','pending');assert.equal(calc(samples[0]).pendingTotal,2000);assert.equal(calc(samples[0]).tithePayment.status,'paid');
ctx.openContributionCost('1');node('contributionCostMethod').value='total';node('contributionCostTotal').value='80,00';ctx.saveContributionCost();assert.equal(samples[0].cost,80);assert.equal(samples[0].contributionCost.method,'total');assert.equal(calc(samples[0]).tithePayment.paid,2000);assert.equal(calc(samples[0]).tithePayment.outstanding,0);
assert.equal(calc(JSON.parse(JSON.stringify(samples[0]))).tithePayment.paid,2000);
ctx.setContributionPayment('3','offering','paid');assert.equal(ctx.contributionSummary(samples,'2026-12','2026-12').previous.pendingTotal,0);
ctx.conflict=true;const beforeBlocked=JSON.stringify(samples);ctx.setContributionPayment('1','tithe','pending');assert.equal(JSON.stringify(samples),beforeBlocked);assert.ok(alerts.length>0);
ctx.conflict=false;node('contributionMonth').value='2026-11';ctx.renderContributions();assert.equal(node('contributionPrevious').style.display,'none');
assert.ok(html.includes('data-page="dizimos"'));assert.ok(html.includes('renderReports();renderContributions();initCosts()'));
console.log('PASS: custos total e unitário, centavos, pagamento independente, alterações no lucro preservam valor pago, saldo anterior, mês atual, filtros, bloqueio em conflito e persistência JSON (simulados).');
