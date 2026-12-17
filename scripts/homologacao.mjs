// Empacotamento estático exclusivo para homologação. Não faz deploy.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs'
import {Script} from 'node:vm'
const dir=new URL('../',import.meta.url)
const input=readFileSync(new URL('index.html',dir),'utf8')
const url=(process.env.APS_HOMOLOG_URL||'').trim()
const publicKey=(process.env.APS_HOMOLOG_PUBLIC_KEY||'').trim()
const proibidas=new Set([...input.matchAll(/https:\/\/[a-z0-9-]+\.supabase\.co/g)].map(m=>m[0]))
if(!proibidas.size)throw Error('Revise a configuração da aplicação antes de gerar a prévia.')
if(url||publicKey){
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||proibidas.has(url))throw Error('É obrigatório usar um projeto Supabase independente.')
 if(!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publicKey)||input.includes(publicKey))throw Error('Use somente uma chave publicável de homologação.')
}
const html=input
 .replace(/^const origemOficial=.*$/m,'const origemOficial=false;')
 .replace(/^ url:origemOficial.*$/m," url:ambiente.url||'',")
 .replace(/^ key:origemOficial.*$/m," key:ambiente.publicKey||'',")
 .replace(/^const (API_SYNC_URL|TAB_SITE)=origemOficial.*$/gm,"const $1='';")
 .replace(/ignorarProf:\[[^\]]*\]/g,'ignorarProf:[]')
 .replace(/^ +S\.dumCfg\.ignorarProf=.*$/m,'  S.dumCfg.ignorarProf=[];')
 .replace(/ignorarNomes:\[[^\]]*\]/g,'ignorarNomes:[]')
 .replace(/^ +S\.dumCfg\.ignorarNomes=.*$/m,'  S.dumCfg.ignorarNomes=[];')
 .replace('<title>','<title>Homologação • ')
 .replace('<main>', '<strong style="display:block;padding:8px 16px;background:#fff1ca;color:#694000">Homologação • use apenas dados fictícios</strong><main>')
if(!html.includes('const origemOficial=false;')||[...proibidas].some(x=>html.includes(x))||html.includes('sb_publishable_'))throw Error('Verifique o isolamento de ambientes.')
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(code)
const output=new URL('dist-homologacao/',dir)
mkdirSync(output,{recursive:true})
const permitidos=['ambiente.js','index.html','supabase.min.js']
if(readdirSync(output).some(f=>!permitidos.includes(f)))throw Error('Pasta de saída contém arquivos inesperados.')
writeFileSync(new URL('index.html',output),html)
writeFileSync(new URL('ambiente.js',output),'globalThis.APS_HOMOLOGACAO = '+JSON.stringify({url,publicKey})+';\n')
copyFileSync(new URL('supabase.min.js',dir),new URL('supabase.min.js',output))
console.log('Prévia estática preparada em dist-homologacao. '+(url?'Projeto separado configurado.':'Sem conexão configurada.'))
