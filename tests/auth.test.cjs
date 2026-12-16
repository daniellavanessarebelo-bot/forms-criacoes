const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const app=html.slice(html.indexOf('const SUPABASE_URL'),html.lastIndexOf('</script>'));
new vm.Script(app);
const core=app.slice(0,app.indexOf('function money(v)'));
const uid='demo-user', sample={orders:[{id:'o1'}],quotes:[],customers:[{id:'c1'}],products:[],finance:[],costs:[{id:'cost1'}],supplies:[{id:'s1'}]};
function setup({session=null,cloud={dados:sample,atualizado_em:'2026-01-01T00:00:00'+'.000Z'},loginError=null,sessionError=null,readError=null,writeError=null,conflict=false,local=null,missingSdk=false}={}){
 const elements=new Map(),store=new Map(),stats={reads:0,writes:0,renders:0,recovery:0,updated:0,writeType:null,filters:[]};let listener;
 if(local)store.set('forms_criacoes_gestao_v1',JSON.stringify(local));
 const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),get length(){return store.size},key:i=>[...store.keys()][i]};
 const element=id=>{if(!elements.has(id))elements.set(id,{style:{},textContent:'',value:'',checked:false,disabled:false,checkValidity:()=>true});return elements.get(id)};
 const client={auth:{onAuthStateChange(fn){listener=fn},getSession:async()=>sessionError?{error:sessionError}:{data:{session}},signInWithPassword:async()=>loginError?{error:loginError}:{data:{user:{id:uid}}},resetPasswordForEmail:async()=>{stats.recovery++;return {error:null}},updateUser:async()=>{stats.updated++;return {error:null}},signOut:async()=>{listener?.('SIGNED_OUT',null);return {error:null}}},from(table){assert.equal(table,'forms_dados');let mode='read';const q={select(){return q},eq(col,val){stats.filters.push([col,val]);return q},update(){stats.writes++;stats.writeType='update';mode='write';return q},insert(){stats.writes++;stats.writeType='insert';mode='write';return q},async maybeSingle(){if(mode==='read'){stats.reads++;return readError?{error:readError}:{data:structuredClone(cloud),error:null}}return writeError?{error:writeError}:conflict?{data:null,error:null}:{data:{atualizado_em:'2026-12-16T00:00:00Z'},error:null}}};return q}};
 const ctx=vm.createContext({document:{getElementById:element},window:missingSdk?{}:{supabase:{createClient:()=>client}},location:{hash:'',search:''},navigator:{onLine:true},localStorage,URLSearchParams,structuredClone,console,Date,JSON,confirm:()=>true,alert:()=>{},setTimeout:()=>1,clearTimeout:()=>{},renderAll:()=>stats.renders++,closeModal:()=>{},toast:()=>{}});
 vm.runInContext(core,ctx);
 function run(code){return vm.runInContext(code,ctx)}
 function credentials(){element('loginEmail').value='test@example.com';element('loginPassword').value='fake-test-password'}
 return {run,element,stats,store,credentials,event:(e,s)=>listener(e,s)};
}
(async()=>{
 let t=setup({missingSdk:true});await t.run('initAuth()');assert.equal(t.element('formsApp').style.display,'none');assert.match(t.element('loginError').textContent,/não carregou/);
 t=setup({sessionError:{code:'refresh_token_not_found',status:400}});await t.run('initAuth()');assert.match(t.element('loginError').textContent,/sessão expirou/);assert.equal(t.element('loginForm').style.display,'');
 t=setup({sessionError:{name:'AuthRetryableFetchError',status:503}});await t.run('initAuth()');assert.equal(t.element('switchAccountBtn').style.display,'');await t.run('returnToLogin()');assert.equal(t.element('loginForm').style.display,'');
 t=setup({session:{user:{id:uid}}, cloud:{dados:{orders:'estrutura inválida'},atualizado_em:'2026-01-01T00:00:00Z'}});await t.run('initAuth()');assert.equal(t.stats.writes,0);assert.equal(t.element('formsApp').style.display,'none');assert.match(t.element('loginError').textContent,/dados inesperados/);
 t=setup({loginError:{code:'invalid_credentials',status:400}});await t.run('initAuth()');t.credentials();await t.run('loginForms()');assert.match(t.element('loginError').textContent,/E-mail ou senha inválidos/);assert.equal(t.stats.reads,0);
 t=setup({loginError:{name:'AuthRetryableFetchError',status:503}});await t.run('initAuth()');t.credentials();await t.run('loginForms()');assert.match(t.element('loginError').textContent,/conectar ao servidor/);assert.equal(t.element('loginBtn').disabled,false);
 t=setup({session:{user:{id:uid}},readError:{status:503}});await t.run('initAuth()');assert.equal(t.stats.reads,2);assert.equal(t.stats.writes,0);assert.equal(t.element('formsApp').style.display,'none');assert.equal(t.element('retryAccessBtn').style.display,'');
 t=setup({session:{user:{id:uid}},local:{...sample,orders:[{id:'local-only'}]}});await t.run('initAuth()');assert.equal(t.stats.writes,0);assert.equal(t.stats.renders,1);assert.equal(t.run('db.costs.length'),1);assert.equal(t.run('db.supplies.length'),1);assert.ok([...t.store.keys()].some(k=>k.includes('_copia_anterior_')));assert.equal(t.element('formsApp').style.display,'');t.run("db.orders.push({id:'o2'});save()");await t.run('syncCloud()');assert.equal(t.stats.writeType,'update');assert.ok(t.stats.filters.some(([k,v])=>k==='atualizado_em'&&v==='2026-01-01T00:00:00.000Z'));assert.match(t.element('cloudStatus').textContent,/sincronizados/);
 t=setup({session:{user:{id:uid}},conflict:true});await t.run('initAuth()');t.run("db.orders.push({id:'o2'});save()");await t.run('syncCloud()');assert.equal(t.run('conflict'),true);assert.match(t.element('cloudStatus').textContent,/outro dispositivo/);assert.equal(t.run('db.orders.length'),2);await t.run('syncCloud()');assert.equal(t.stats.writes,1);
 t=setup({session:{user:{id:uid}},cloud:null});await t.run('initAuth()');assert.equal(t.stats.writes,0);t.run("db.orders.push({id:'new'});save()");await t.run('syncCloud()');assert.equal(t.stats.writeType,'insert');
 t=setup({session:{user:{id:uid}}});await t.run('initAuth()');t.event('SIGNED_OUT',null);assert.equal(t.element('formsApp').style.display,'none');
 t=setup();await t.run('initAuth()');t.credentials();await t.run('sendRecovery()');assert.equal(t.stats.recovery,1);t.event('PASSWORD_RECOVERY',{user:{id:uid}});assert.equal(t.element('recoveryForm').style.display,'');t.element('newPassword').value='test-password';t.element('confirmPassword').value='different';await t.run('finishRecovery()');assert.equal(t.stats.updated,0);t.element('confirmPassword').value='test-password';await t.run('finishRecovery()');assert.equal(t.stats.updated,1);assert.match(t.element('loginError').textContent,/Senha atualizada/);
 console.log('PASS: SDK ausente, credenciais inválidas, indisponibilidade, leitura bloqueada, sessão persistida, cópia local, custos/insumos, conflitos, criação sem sobrescrita, logout e recuperação simulada.');
})().catch(e=>{console.error(e);process.exitCode=1});
