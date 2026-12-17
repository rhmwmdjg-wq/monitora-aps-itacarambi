// Node 24 e Chromium local. Não inicia Supabase. Nunca use dados reais neste ensaio.
import {readFileSync,writeFileSync,existsSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {Script,createContext} from 'node:vm'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const original=read('index.html')
for(const [,code] of original.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(code)
const edge=stripTypeScriptTypes(read('supabase/functions/ia-aps/index.ts')).replace(/^import .*$/gm,'')
let handler,perfil='admin',consultas=0
const email='teste@example.invalid'
const mock={
 Deno:{serve:fn=>{handler=fn},env:{get:n=>n==='PROVEDOR'?'claude':'teste'}},
 createClient:()=>({
  auth:{getUser:async()=>({data:{user:{email}}})},
  from:()=>({select:()=>({ilike:()=>({limit:async()=>({data:[{email,papel:perfil}]})})})})
 }),
 fetch:async()=>{consultas++;return Response.json({content:[{type:'text',text:'simulado'}]})},
 console:{log(){},error(){}},Response
}
new Script(edge).runInNewContext(mock)
const pedir=async (dados={},token=true,origin='http://localhost:4000')=>handler(new Request('https://example.invalid/',{
 method:'POST',headers:{origin,...(token?{Authorization:'Bearer simulado'}:{})},body:JSON.stringify({tarefa:'dados',...dados})
}))
assert.equal((await pedir({},false)).status,401)
assert.equal((await pedir({},true,'https://example.invalid')).status,403)
for(perfil of ['equipe','tabagismo'])assert.equal((await pedir()).status,403)
perfil='admin'
assert.equal((await pedir({pergunta:'000.000.000-00'})).status,400)
assert.equal((await pedir({historico:[{texto:'000000000000000'}]})).status,400)
assert.equal((await pedir({contexto:email})).status,400)
assert.equal(consultas,0)
assert.equal((await pedir({contexto:'Competência 2025-06, C5, 50%'})).status,200)
assert.equal(consultas,1)
console.log('OK 10 verificações da função de IA com serviços simulados')
const root=process.argv.includes('--html')?process.cwd():mkdtempSync(join(tmpdir(),'aps-test-'))
const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">'
const scripts=read('tests/cenarios.js')
const html=original.replace('<head>','<head>'+csp)
 .replace(/<script src="[^"]+"><\/script>/g,'')
 .replace(/\niniciar\(\);\s*<\/script>/,()=>'\n'+scripts+'\n</script>')
assert.ok(html.includes('TESTE_APS')&&!html.includes('\niniciar();'))
const file=join(root,'ensaio.html')
if(!process.argv.includes('--node'))writeFileSync(file,html)
if(process.argv.includes('--html'))process.exit(0)
const context=createContext({console,location:{origin:'file:',pathname:'/'},innerWidth:0,addEventListener(){},document:{addEventListener(){},getElementById(){return null}},window:{addEventListener(){}},setTimeout,clearTimeout,TextEncoder,TextDecoder,Blob,Response,URL,CompressionStream,DecompressionStream})
const codes=[...original.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
for(const code of codes)new Script(code.replace(/\niniciar\(\);\s*$/,'')).runInContext(context)
console.log(await new Script(scripts+'\nensaio(false)').runInContext(context))
if(process.argv.includes('--node'))process.exit(0)
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(x=>x&&existsSync(x))
assert.ok(chrome,'Defina CHROME_BIN para um Chromium instalado')
for(const [w,h] of [[1366,900],[390,844]]){
 const args=['--headless','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-extensions','--disable-sync','--disable-gpu','--user-data-dir='+join(root,'perfil'+w),'--window-size='+w+','+h,'--virtual-time-budget=8000','--dump-dom',pathToFileURL(file).href]
 const r=spawnSync(chrome,args,{encoding:'utf8',windowsHide:true,timeout:45000,maxBuffer:8*1024*1024})
 const result=r.stdout?.match(/<pre id="TESTE_APS">([^<]+)/)?.[1]
 console.log(w,r.status,result||r.error?.message||r.stderr?.slice(-380)||'Sem resultado')
 if(!result?.startsWith('OK '))process.exitCode=1
}
