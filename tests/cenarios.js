// Dados inteiramente fictícios.
async function ensaio(dom=true){
 const erros=[],ok=[]
 window.addEventListener('error',e=>erros.push(e.message))
 const check=(cond,nome)=>{if(!cond)throw Error(nome);ok.push(nome)}
 const painel=(view)=>{UI.view=view;render();check(document.documentElement.scrollWidth<=innerWidth+1,view+' transbordou '+document.documentElement.scrollWidth+'/'+innerWidth)}
 const user={papel:'admin',email:'teste@example.invalid'}
 check(papelValido([user],user.email)&&!papelValido([{...user,papel:'outro'}],user.email)&&!papelValido([user],'outra@example.invalid')&&!papelValido([],user.email),'perfis')
 check(!papelValido([{...user,papel:'equipe'}],user.email),'equipe sem vínculo')
 check(dadosPessoaisIA(['000.000.000-00'])&&dadosPessoaisIA(['000000000000000'])&&dadosPessoaisIA([user.email])&&!dadosPessoaisIA(['C5 em JUL/2026 • 2 de 4']),'privacidade')
 PERFIL.papel='admin'
 BASE={eq:[],p:[],f:[]}
 buildDB();if(dom){wireChrome();painel('home')
 check($$('.aps-ind-card').length===7&&$$('.aps-ind-card strong').every(e=>e.textContent==='—'),'painel vazio')
 }
 const eq=(id,ine,nome)=>({id,ine,nome,cor:'#12665c',unidade:'Unidade '+id,mas:[['01','a','ACS '+id],['02','b','ACS reserva']]})
 BASE={eq:[eq('A','001','Equipe Azul'),eq('B','002','Equipe Verde')],f:[['f1','A','01'],['f2','A','02'],['f3','B','01'],['f4','A','02']],p:[['p1','Exemplo A','1980-01-01','x1','cpf1',1,'f1'],['p2','Exemplo B','1981-01-01','x2','cpf2',1,'f2'],['p3','Exemplo C','1982-01-01','x3','cpf3',1,'f3']]}
 const comp='2025-06'
 const row=(ine,cns,mk)=>({ine,cns,mk,nasc:'1980-01-01',nome:'Exemplo'})
 S.autoEsus=false;S.dumCfg.ignorarGeral=false
 S.eqCfg={A:{maAcs:{'01':{cns:'a1'},'02':{cns:'a2'}}}}
 S.imports=[{cod:'C5',comp,ines:['001','002'],gerado:'10/06/2025',rows:[row('001','x1',{DN:true,A:true}),row('001','x1',{DN:true,B:true}),row('002','x3',{DN:true})]}]
 const visita=(cns,desfecho,ma='01')=>({ine:'001',prof:'a1',ma,data:'2025-06-10',cns,desfecho})
 S.visits=[visita('x1','1'),visita('x1','1'),visita('x2','3','02'),visita('x2','2','02'),visita('x2','1')]
 S.atends=['1','4','1'].map((tipoAtend,i)=>({id:'at'+i,ine:i===2?'002':'001',tipo:'fai',data:'2025-06-08',tipoAtend}))
 S.notifFeito={'at0|a':true,'at2|a':true}
 S.pendGestao2.secret={nota:'INTERNO'}
 buildDB()
 const snap=snapshotEquipe('A')
 check(!('pendGestao2' in snap.dados)&&!('at2|a' in snap.dados.notifFeito)&&snap.dados.atends.length===2&&snap.base.p.length===2&&!JSON.stringify(snap).includes('INTERNO'),'isolamento')
 check(quadriRange(comp).ini==='2025-05-01'&&quadriRange(comp).fim==='2025-08-31'&&quadriRange('2024-12').fim==='2024-12-31','quadrimestres')
 check(resultadoLocal('C1',comp,'A').valor===50&&resultadoLocal('C1',comp,'C').valor===null&&resultadoLocal('C1','2025-01','A').valor===null,'C1 por INE e período')
 check(resultadoLocal('C5',comp,'A').valor===50&&resultadoLocal('C5',comp,'A').den===1,'duplicatas')
 check(resultadoLocal('C5',comp,'B').valor===0&&resultadoLocal('C5','2025-05','A').valor===null,'zero e indisponível')
 check(computeInd('C7',[row('001','x1',{DN:true})]).valor===null,'C7 ausente')
 check(computeInd('C7',[row('001','x1',{'DN.A':true,'NM.A':true})]).valor===20,'C7 itens')
 check([10,30,50,70,71].map(x=>classif(x,'C1')).join()==='Regular,Suficiente,Bom,Ótimo,Regular','limites C1')
 for(const cod of IND_ORDER.slice(1))check([25,50,75,76].map(x=>classif(x,cod)).join()==='Regular,Suficiente,Bom,Ótimo','limites '+cod)
 UI.acs.ine='001'
 let cv=coberturaACS(visitsFiltered())
 check(cv.total===2&&cv.visited===1&&cv.semFam===1&&cv.rows.some(x=>x.real===3),'cobertura')
 UI.acs.prof='a2';cv=coberturaACS(visitsFiltered());check(cv.total===1&&cv.visited===0,'área sem visita')
 UI.acs.prof='ALL';
 const mem=new Map()
 if(dom)await KV.open('teste-'+crypto.randomUUID())
 else{KV.write=async items=>{for(const [k,v] of items)mem.set(k,v)};KV.get=async k=>mem.get(k)}
 CLOUD.mark=k=>CLOUD.dirty.add(k)
 const act=p2lista(comp).find(x=>x.eq==='A'),dados={status:'andamento',nota:'Exemplo interno',responsavel:'Coordenação',prazo:'2025-06-01'}
 const recusa=async fn=>{try{await fn();return false}catch{return true}}
 check(await recusa(()=>p2salvar(act,{...dados,status:'concluido',nota:''})),'exigir justificativa')
 const salvo=await p2salvar(act,dados)
 check(p2late(salvo)&&CLOUD.dirty.has('pendGestao2'),'prazo e fila')
 check(await recusa(()=>p2salvar(act,dados)),'edição desatualizada')
 const feito=await p2salvar(act,{...dados,status:'concluido',nota:'Revisão interna'},salvo.atualizado)
 check(!p2late(feito)&&feito.historico.length===1&&p2historico(feito).includes('Exemplo interno'),'histórico')
 S.pendGestao2={};await loadState()
 check(p2get(act).status==='concluido'&&prioridades().length===2&&!Object.keys(S.mkEdit).length,'persistência e separação SIAPS')
 Object.assign(pendUI2,{unit:'Unidade A',resp:'Coordenação',status:'concluido',cod:'C5'})
 check(p2filtrar(p2lista(comp)).length===1,'filtros da central')
 const pdf=relPendGestao2(comp,'ALL')
 check(pdf.includes('Revisão interna')&&!pdf.includes('Equipe Verde'),'relatório filtrado')
 function ler(wb){const bytes=XLSX.write(wb,{type:'array',bookType:'xlsx'}),copia=XLSX.read(bytes,{type:'array'});return XLSX.utils.sheet_to_json(copia.Sheets[copia.SheetNames[0]],{header:1})}
 const linhas=ler(p2excel(comp,'ALL'))
 check(linhas.length===2&&linhas[1][4]===1&&!JSON.stringify(linhas).includes('Revisão interna'),'Excel de gestão')
 const cob=ler(coberturaExcel(visitsFiltered()))
 check(cob.length===3&&cob.some(r=>r[7]===100)&&!JSON.stringify(cob).includes('Exemplo A'),'Excel de cobertura')
 check(!ctxEquipe(comp,'A').includes('Revisão interna'),'IA sem notas da central')
 const gravar=KV.write;KV.write=async()=>{throw Error('simulado')}
 check(await recusa(()=>p2salvar(act,dados,feito.atualizado))&&p2get(act).status==='concluido','falha ao gravar')
 KV.write=gravar
 p2limpar();PERFIL.papel='equipe';PERFIL.equipe='B'
 check(p2lista(comp).length===1&&p2lista(comp)[0].eq==='B'&&!p2excel(comp,'ALL')&&!relPendGestao2(comp,'ALL')&&await recusa(()=>p2salvar(act,dados,feito.atualizado)),'restrições da equipe')
 PERFIL.papel='tabagismo';check(!p2lista(comp).length,'isolamento tabagismo')
 PERFIL.papel='admin';PERFIL.equipe=''
 if(!dom){
  const box={innerHTML:'',querySelectorAll:()=>[]}
  const elementos=new Map()
  document.querySelector=id=>{if(!elementos.has(id))elementos.set(id,{querySelectorAll:()=>[],querySelector:()=>null,setAttribute(){}});return elementos.get(id)}
  document.querySelectorAll=()=>[]
  vHome(box);check(box.innerHTML.includes('66,7')&&box.innerHTML.includes('Hipertensão'),'HTML painel')
  vDesempenho2(box);check(box.innerHTML.includes('50,0')&&box.innerHTML.includes('Equipe Verde'),'HTML equipes')
  vPendencias2(box);check(box.innerHTML.includes('p2respfilter')&&box.innerHTML.includes('Coordenação'),'HTML central')
  Object.assign(UI.rel,{tipo:'pendgestao',eq:'A'});vRel(box)
  check(document.querySelector('#relOut').innerHTML.includes('Revisão interna'),'HTML relatório')
  UI.acs.rep='cobertura';renderAcs();check(document.querySelector('#acsOut').innerHTML.includes('50,0%'),'HTML ACS')
  UI.acs.de='2026-05-01';UI.acs.ate='2026-01-01';renderAcs()
  check(document.querySelector('#acsXp').disabled,'intervalo inválido')
  let enviado=false;CLOUD.list=async()=>({'pendGestao2.json.gz':'alterado'});CLOUD.upload=async()=>{enviado=true};toast=()=>{}
  await CLOUD.push();check(!enviado&&CLOUD.state==='conflito'&&CLOUD.dirty.has('pendGestao2'),'conflito preservado')
 }
 if(dom){UI.acs.rep='cobertura';painel('acs')
 UI.acs.mes='2024-06';renderAcs();check($('#acsOut').textContent.includes('indisponível'),'período sem dados')
 UI.acs.mes='ALL';painel('home');painel('desempenho');painel('pendencias')
 check($$('[data-p2]').length===2,'fila')
 $('#p2eq').value='A';$('#p2eq').dispatchEvent(new Event('change'))
 check($$('[data-p2]').length===1,'controle de equipe')
 $('[data-p2edit]').click();check($('.p2-history').textContent.includes('Exemplo interno'),'histórico na tela')
 $('#mCancel').click();$('#p2report').click()
 check($('#relOut').textContent.includes('Revisão interna')&&!$('#relOut').textContent.includes('Equipe Verde'),'PDF na tela')
 $('#p2back').click();$('[data-p2]').click();check(UI.ind.eq==='A'&&UI.ind.cod==='C5'&&UI.ind.tab==='lista','abrir lista')
 }
 check(!erros.length,erros.join(' | '))
 return 'OK '+ok.length+' verificações'+(dom?' em '+innerWidth+' px':' de lógica')
}
function fimEnsaio(resultado){
 const out=document.createElement('pre');out.id='TESTE_APS';out.textContent=resultado;document.body.replaceChildren(out)
}
if(typeof document.body!=='undefined')ensaio().then(fimEnsaio,e=>fimEnsaio('FALHA '+e.stack))
