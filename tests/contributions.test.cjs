const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function contributionCents('),end=html.indexOf('function renderReports(){',start);
assert.ok(start>0&&end>start);
const script=html.slice(html.indexOf('const SUPABASE_URL'),html.lastIndexOf('</script>'));
new vm.Script(script);
const samples=[
 {id:'1',number:'PED-1',customer:'Cliente A',product:'Agenda',date:'2026-12-01',total:250,cost:100,received:100},
 {id:'2',number:'PED-2',customer:'Cliente B',product:'Sacola',date:'2026-12-02',total:50,cost:60,received:50},
 {id:'3',number:'PED-3',customer:'Cliente C',product:'Calendário',date:'2026-11-02',total:100,cost:0,received:100},
 {id:'4',number:'PED-4',customer:'<script>alert(1)</script>',product:'Chaveiro',date:'2026-12-03',total:200,received:0}
];
let edits=0;const dom=new Map();
function node(id){if(!dom.has(id))dom.set(id,{value:'',textContent:'',innerHTML:'',querySelectorAll:()=>[]});return dom.get(id)}
const ctx=vm.createContext({db:{orders:samples},document:{getElementById:node},money:v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),dateBR:s=>s||'-',htmlSafe:v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])),openOrder(){edits++},Date,Number,Math});
vm.runInContext(html.slice(start,end),ctx);
const plain=x=>JSON.parse(JSON.stringify(x)),calc=o=>plain(ctx.contributionForOrder(o));
let a=calc(samples[0]);assert.equal(a.gross,25000);assert.equal(a.cost,10000);assert.equal(a.profit,15000);assert.equal(a.tithe,1500);assert.equal(a.offering,1500);assert.equal(a.contributions,3000);assert.equal(a.remaining,12000);assert.equal(a.payment,'partial');
let b=calc(samples[1]);assert.equal(b.profit,-1000);assert.equal(b.tithe,0);assert.equal(b.offering,0);assert.equal(b.remaining,-1000);
let c=calc(samples[2]);assert.equal(c.cost,0);assert.equal(c.tithe,1000);
assert.equal(calc(samples[3]).valid,false);assert.equal(calc(samples[3]).tithe,null);
assert.equal(calc({total:1.01,cost:.96,received:1.01}).tithe,1);
assert.equal(calc({total:1.04,cost:1,received:0}).tithe,0);
assert.equal(calc({total:100,cost:'',received:0}).valid,false);
assert.equal(calc({total:-1,cost:0,received:0}).valid,false);
const rows=plain(ctx.contributionRows(samples));const sums=plain(ctx.contributionTotals(rows));
assert.deepEqual(sums,{gross:40000,cost:16000,profit:24000,tithe:2500,offering:2500,contributions:5000,remaining:19000,valid:3,invalid:1,zeroCost:1});
assert.deepEqual(plain(ctx.contributionRows(samples,{month:'2026-12',payment:'paid'})).map(r=>r.order.id),['2']);
assert.deepEqual(plain(ctx.contributionRows(samples,{search:'agenda'})).map(r=>r.order.id),['1']);
assert.deepEqual(plain(ctx.contributionRows(samples,{payment:'pending'})).map(r=>r.order.id),['4','1']);
const before=JSON.stringify(samples);
ctx.renderContributions();
assert.match(node('contributionCards').innerHTML,/Dízimos \(10%\)/);
assert.match(node('contributionWarnings').textContent,/custo R\$ 0,00/);
assert.match(node('contributionWarnings').textContent,/ausente\/inválido/);
assert.match(node('contributionTable').innerHTML,/&lt;script&gt;/);
assert.ok(!node('contributionTable').innerHTML.includes('<script>'));
assert.equal(JSON.stringify(samples),before);assert.equal(edits,0);
node('contributionMonth').value='2026-12';node('contributionPayment').value='paid';ctx.renderContributions();assert.match(node('contributionTable').innerHTML,/PED-2/);assert.doesNotMatch(node('contributionTable').innerHTML,/PED-1/);
assert.ok(html.includes('data-page="dizimos"'));assert.ok(html.includes('renderReports();renderContributions();initCosts()'));
console.log('PASS: cálculo por pedido, custo, lucro negativo, 10% duplo, arredondamento em centavos, filtros, custo ausente/zerado, soma e interface de consulta.');
