'use strict';
// Cada entrada contiene la etiqueta visible y, cuando existe, el campo del PDF.
const gameSections = [
 ['Combate', [
  ['Clase de armadura','ca'],['Iniciativa','iniciativa'],['Velocidad (pies)','velocidad'],
  ['Bono de competencia','bono_comp'],['PG actuales','pg_actual'],['PG máximos','pg_max'],
  ['PG temporales','pg_temp'],['Dados de golpe','dados_golpe'],['Percepción pasiva','percepcion_pasiva'],
  ['Tamaño'],['Visión en la oscuridad (pies)']
 ]],
 ['Ataques', [1,2].flatMap((n,i)=>['Nombre','Bono','Daño','Notas'].map((key,j)=>
  ['Ataque '+n+' · '+key,'ataque_'+['nombre','bono','dano','notas'][j]+'_'+i]))],
 ['Capacidades y recursos',[
  ['Rasgos de especie','rasgos_especie'],['Clase y subclase','rasgos_clase'],['Dotes','dotes'],
  ['Competencias','competencias'],['Idiomas y herramientas','idiomas'],['Recursos y usos','recursos'],
  ['Familiar'],['Aliados y afiliaciones','aliados'],['Objetivos y motivaciones','objetivos'],['Inventario','inventario']
 ],'long'],
 ['Monedas', ['PC','PP','PE','PO','PL'].map(code=>[code,'monedas_'+code])],
 ['Lanzamiento de conjuros',[
  ['Característica mágica','magia_car'],['CD de conjuros','magia_cd'],
  ['Ataque de conjuro','magia_bono'],['Conjuros preparados','magia_preparados']
 ]]
];
const skillRows=[
 ['Acrobacias','acr','dex'],['Trato con animales','ani','wis'],['Arcanos','arc','int'],
 ['Atletismo','ath','str'],['Engaño','dec','cha'],['Historia','his','int'],
 ['Perspicacia','ins','wis'],['Intimidación','itm','cha'],['Investigación','inv','int'],
 ['Medicina','med','wis'],['Naturaleza','nat','int'],['Percepción','prc','wis'],
 ['Interpretación','prf','cha'],['Persuasión','per','cha'],['Religión','rel','int'],
 ['Juego de manos','slt','dex'],['Sigilo','ste','dex'],['Supervivencia','sur','wis']
];
const saves=Object.entries(abilities).map(([id,name])=>[name,id,id]);
const skillKey=(group,name)=>group+' · '+name;
const allFields = new Set(groups.flatMap(([, labels]) => labels));
const spellsNote=document.createElement('small');
spellsNote.textContent='Escribe un conjuro por línea. En el equipo, separa los objetos con comas o saltos de línea.';
form.elements.namedItem('Equipo').parentElement.before(spellsNote);
spellsNote.className='wide';
const panel=document.createElement('details');
panel.id='juego';
panel.innerHTML='<summary>Datos de juego y competencias</summary><p>Opcional. Completa los valores de la ficha y marca las competencias. Las salvaciones y habilidades se calculan con tus atributos y tu bono de competencia.</p>';
form.insertBefore(panel,document.getElementById('descargas'));
function addSection(title, entries, mode){
 const box=document.createElement('fieldset'), grid=document.createElement('div'), legend=document.createElement('legend');
 legend.textContent=title;
 grid.className=mode==='check'?'checks':'fields';
 box.append(legend,grid);
 if(title==='Capacidades y recursos'){
  const note=document.createElement('small');
  note.textContent='En rasgos, dotes y familiar, escribe una entrada por línea. Separa el nombre de la descripción con dos puntos.';
  box.append(note);
 }
 panel.append(box);
 for(const [name] of entries){
  const label=document.createElement('label');
  const input=document.createElement(mode==='long'?'textarea':'input');
  if(mode==='check'){
   input.type='checkbox'; input.value='1'; input.name=skillKey(title,name);
   label.append(input,document.createTextNode(name));
  } else {
   input.name=name;
   label.append(document.createTextNode(name),input);
  }
  allFields.add(input.name);
  grid.append(label);
 }
}
for(const section of gameSections){
 addSection(...section);
 if(section[0]==='Combate'){
  addSection('Salvaciones',saves,'check');
  addSection('Habilidades',skillRows,'check');
 }
}
const intValue=(s,fallback=null)=>/^[+-]?\d+$/.test(String(s??'').trim())&&Number.isSafeInteger(Number(s)) ? Number(s) : fallback;
const levelOf=v=>Math.max(1,Math.min(20,intValue(v.Nivel,1)));
const pbOf=v=>intValue(v['Bono de competencia'],2+Math.floor((levelOf(v)-1)/4));
const modOf=(v,k)=>Math.floor((intValue(v[abilities[k]],10)-10)/2);
const signed=n=>n>=0?'+'+n:String(n);
function fillGamePdf(fields,v,clean){
 for(const [,rows] of gameSections)for(const [key,id] of rows){
  if(id&&v[key]?.trim())fields.getTextField(id).setText(clean(v[key].trim()));
 }
 for(const [name,prefix,rows] of [['Salvaciones','salv',saves],['Habilidades','hab',skillRows]]){
  rows.forEach(([label,,ability],i)=>{
   const proficient=v[skillKey(name,label)]==='1';
   if(proficient)fields.getCheckBox(prefix+'_comp_'+i).check();
   if(intValue(v[abilities[ability]])!==null){
    const bonus=modOf(v,ability)+(proficient?pbOf(v):0);
    fields.getTextField(prefix+'_'+i).setText(signed(bonus));
   }
  });
 }
}
const normalizeKey=s=>String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const escapeHTML=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const paragraphs=s=>escapeHTML(s).split('\n').map(line=>'<p>'+line+'</p>').join('');
const splitItems=s=>String(s||'').split(/[\n;,]+/).map(x=>x.trim()).filter(Boolean);
const classTypes={
 barbaro:'barbarian',bardo:'bard',brujo:'warlock',clerigo:'cleric',druida:'druid',explorador:'ranger',
 guerrero:'fighter',hechicero:'sorcerer',mago:'wizard',monje:'monk',paladin:'paladin',picaro:'rogue',artifice:'artificer'
};
const casting={
 ranger:['half','wis'],paladin:['half','cha'],artificer:['half','int'],wizard:['full','int'],
 druid:['full','wis'],cleric:['full','wis'],sorcerer:['full','cha'],bard:['full','cha'],warlock:['pact','cha']
};
function actorFromFields(v,portrait){
 const get=key=>(v[key]||'').trim();
 const items=[];
 // IDs de documentos integrados para las referencias de clase, especie y trasfondo.
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b%62]).join('');
 function item(type,name,desc='',data={}){
  if(!name)return null;
  const entry={_id:id(),name,type,system:{description:{value:paragraphs(desc)},source:{rules:'2024'},...data}};
  items.push(entry); return entry._id;
 }
 const activity=(type,fields={})=>{
  const key=id();
  return {[key]:{_id:key,type,...fields}};
 };
 const uses=max=>({max:String(max),spent:0,recovery:[{period:'lr',type:'recoverAll'}]});
 const level=levelOf(v);
 const charClass=normalizeKey(v.Clase).split(/[^a-z]+/)[0];
 const slug=Object.hasOwn(classTypes,charClass)?classTypes[charClass]:charClass;
 const [progression='none',spellAbility='']=Object.hasOwn(casting,slug)?casting[slug]:[];
 const die=get('Dados de golpe').match(/d(6|8|10|12)\b/i)?.[0].toLowerCase() ||
  (slug==='barbarian'?'d12':['ranger','fighter','paladin'].includes(slug)?'d10':['wizard','sorcerer'].includes(slug)?'d6':'d8');
 const classData={levels:level,hd:{denomination:die,spent:0},spellcasting:{progression,ability:spellAbility}};
 if(slug)classData.identifier=slug;
 const classId=item('class',get('Clase'),get('Clase y subclase'),classData);
 const movement={walk:Math.max(0,intValue(get('Velocidad (pies)'),30)),units:'ft'};
 const senses={ranges:{darkvision:Math.max(0,intValue(get('Visión en la oscuridad (pies)'),0))},units:'ft'};
 const race=item('race',get('Raza o especie'),get('Rasgos de especie'),{movement,senses});
 const background=item('background',get('Trasfondo'),get('Origen'));
 const details={
  age:get('Edad'),gender:get('Género'),alignment:get('Alineamiento'),
  appearance:['Aspecto físico','Vestimenta','Expresión corporal'].map(get).filter(Boolean).join('\n'),
  trait:get('Características'),ideal:get('Ideales'),bond:get('Vínculos'),flaw:get('Defectos'),
  biography:{value:[...allFields].filter(k=>get(k)&&!k.startsWith('Habilidades · ')&&!k.startsWith('Salvaciones · ')).map(k=>'<h3>'+escapeHTML(k)+'</h3>'+paragraphs(get(k))).join(''),public:''}
 };
 if(classId)details.originalClass=classId;
 if(race)details.race=race;
 if(background)details.background=background;
 const abilityData=Object.fromEntries(saves.map(([label,k])=>[k,{
  value:Math.max(1,Math.min(30,intValue(get(label),10))),proficient:get(skillKey('Salvaciones',label))==='1'?1:0
 }]));
 const skills=Object.fromEntries(skillRows.map(([label,k])=>[k,{value:get(skillKey('Habilidades',label))==='1'?1:0}]));
 const size=({diminuto:'tiny',pequeno:'sm',mediano:'med',grande:'lg',enorme:'huge',gargantuesco:'grg'})[normalizeKey(v['Tamaño'])]||'med';
 const traits={size};
 const attrs={movement,senses};
 const max=intValue(get('PG máximos'));
 const hp=intValue(get('PG actuales'));
 if(max!==null||hp!==null||get('PG temporales'))attrs.hp={max:max===null?null:Math.max(0,max),value:Math.max(0,hp??max??0),temp:Math.max(0,intValue(get('PG temporales'),0))};
 const ac=intValue(get('Clase de armadura'));
 if(ac!==null)attrs.ac={calc:'flat',flat:Math.max(0,ac)};
 const init=intValue(get('Iniciativa'));
 if(init!==null && init!==modOf(v,'dex'))attrs.init={bonus:String(init-modOf(v,'dex'))};
 const abilityCode=normalizeKey(get('Característica mágica')).slice(0,3);
 attrs.spellcasting=Object.keys(abilities)[abilityKeys.indexOf(abilityCode)]||(Object.hasOwn(abilities,abilityCode)?abilityCode:spellAbility);
 const currency=Object.fromEntries(Object.entries({cp:'PC',sp:'PP',ep:'PE',gp:'PO',pp:'PL'}).map(([k,col])=>[k,Math.max(0,intValue(get(col),0))]));
 const system={abilities:abilityData,attributes:attrs,details,skills,traits,currency};
 if(slug==='ranger'){
  traits.weaponProf={value:['sim','mar']};
  traits.armorProf={value:['lgt','med','shl']};
 }
 const languages=normalizeKey(get('Idiomas y herramientas'));
 const langs=Object.entries({comun:'common',enano:'dwarvish',goblin:'goblin',elfico:'elvish',draconico:'draconic',orco:'orc',infernal:'infernal',gigante:'giant'}).filter(([es])=>new RegExp('\\b'+es+'\\b').test(languages)).map(([,k])=>k);
 if(langs.length)traits.languages={value:langs};
 if(languages.includes('herramientas de ladron'))system.tools={thief:{value:1,ability:'dex'}};
 const gear=splitItems(get('Equipo')+'\n'+get('Inventario'));
 const attacks=[1,2].map(n=>['Nombre','Bono','Daño','Notas'].map(k=>get('Ataque '+n+' · '+k))).filter(a=>a[0]);
 const weaponKinds={
  'arco largo':['longbow','martialR',8,'piercing',['amm','hvy','two'],'slow',150,600],
  'arco corto':['shortbow','simpleR',6,'piercing',['amm','two'],'vex',80,320],
  'cimitarra':['scimitar','martialM',6,'slashing',['fin','lgt'],'nick'],
  'espada corta':['shortsword','martialM',6,'piercing',['fin','lgt'],'vex'],
  'daga':['dagger','simpleM',4,'piercing',['fin','lgt','thr'],'nick',20,60]
 };
 function matchWeapon(name){
  const key=normalizeKey(name).replace(/^dagas$/,'daga');
  return Object.values(weaponKinds).find(k=>k[0]===key)||weaponKinds[key];
 }
 const mastery=[];
 function addWeapon([name,bonus,damage,notes],quantity=1){
  const kind=matchWeapon(name);
  const desc=[bonus,damage,notes].filter(Boolean).join(' · ');
  if(!Array.isArray(kind)){item('weapon',name,desc,{quantity});return;}
  const [baseItem,type,denomination,damageType,properties,masteryName,range,long]=kind;
  const ranged=type.endsWith('R');
  const weapon={quantity,type:{value:type,baseItem},equipped:true,properties,
   mastery:masteryName,proficient:slug==='ranger'?1:null,
   damage:{base:{number:1,denomination,bonus:'',types:[damageType]}},
   activities:activity('attack',{activation:{type:'action',value:1},
    attack:{type:{value:ranged?'ranged':'melee',classification:'weapon'}},damage:{includeBase:true,parts:[]}})};
  if(range)weapon.range={value:range,long,units:'ft'};
  if(properties.includes('amm'))weapon.ammunition={type:'arrow'};
  if(normalizeKey(notes).includes(masteryName))mastery.push(baseItem);
  item('weapon',name,desc,weapon);
 }
 for(const a of attacks)addWeapon(a);
 for(const line of gear){
  const [,q,name]=line.match(/^(?:(\d+)\s*[x×]?\s+)?(.+)$/)||[];
  if(!name||attacks.some(a=>normalizeKey(a[0])===normalizeKey(name)))continue;
  const key=normalizeKey(name);
  const quantity=Math.max(1,intValue(q,1));
  if(Array.isArray(matchWeapon(name)))addWeapon([name],quantity);
  else if(/^(?:armadura de )?cuero tachonado$/.test(key)){
   item('equipment',name,'',{type:{value:'light',baseItem:'studded'},armor:{value:12},equipped:true,quantity});
   if(ac===12+modOf(v,'dex'))attrs.ac={calc:'default'};
  } else if(/^flechas?$/.test(key))item('consumable',name,'',{type:{value:'ammo',subtype:'arrow'},quantity});
  else if(key==='herramientas de ladron')item('tool',name,'',{type:{value:'thief'},ability:'dex',quantity});
  else item('loot',name,'',{quantity});
 }
 if(mastery.length){
  traits.weaponProf??={value:[]};
  traits.weaponProf.mastery={value:[...new Set(mastery)],bonus:[]};
 }
 for(const [col,kind] of [['Rasgos de especie','race'],['Clase y subclase','class'],['Dotes','feat'],['Familiar','feat']]){
  for(const text of get(col).split('\n').map(s=>s.trim()).filter(Boolean)){
   const cut=text.indexOf(':');
   const name=cut>0?text.slice(0,cut).trim():text.slice(0,80);
   const desc=cut>0?text.slice(cut+1).trim():text;
   const data={type:{value:kind}};
   if(/\bPB\/DL\b/i.test(desc)||/^(instinto de cazador|hunter.s instinct|familiar friend)$/i.test(name))data.uses=uses('@prof');
   if(normalizeKey(name)==='enemigo predilecto'&&level===1)data.uses=uses(2);
   item('feat',name,desc,data);
  }
 }
 for(const [level,label] of spellLabels.entries()){
  for(const line of get(label).split('\n').map(s=>s.trim()).filter(Boolean)){
   const [name,...rest]=line.split(/\s+·\s+/);
   const key=normalizeKey(name);
   const spell={level,method:'spell',prepared:1,activities:activity('utility')};
   let desc=rest.join(' · ');
   if(['curar heridas','cure wounds'].includes(key)){
    Object.assign(spell,{school:'abj',activation:{type:'action',value:1},range:{units:'touch'},duration:{units:'inst'},properties:['vocal','somatic'],
     activities:activity('heal',{healing:{number:2,denomination:8,bonus:'@mod',types:['healing'],scaling:{mode:'whole',number:2}}})});
   }else if(['marca del cazador',"hunter's mark"].includes(key)){
    Object.assign(spell,{school:'div',activation:{type:'bonus',value:1},range:{value:'90',units:'ft'},duration:{value:'1',units:'hour'},properties:['concentration','vocal'],
     activities:{...activity('utility',{name:'Marcar'}),...activity('damage',{name:'Daño de la marca',activation:{override:true,type:''},consumption:{spellSlot:false},damage:{parts:[{number:1,denomination:6,types:['force']}]}})}});
    if(slug==='ranger')spell.prepared=2;
    desc||='Concentración. Suma 1d6 de fuerza al impactar a la presa con una tirada de ataque.';
   }else if(['lluvia de espinas','hail of thorns'].includes(key)){
    Object.assign(spell,{school:'con',activation:{type:'bonus',value:1},range:{units:'self'},duration:{units:'inst'},properties:['vocal'],
     activities:activity('save',{save:{ability:['dex'],dc:{calculation:'spellcasting'}},damage:{onSave:'half',parts:[{number:1,denomination:10,types:['piercing'],scaling:{mode:'whole',number:1}}]}})});
    desc||='Tras impactar a distancia, el objetivo y las criaturas a 5 pies hacen una salvación de Destreza. Mitad de daño si tienen éxito.';
   }else if(['encontrar familiar','find familiar','hallar familiar'].includes(key)){
    Object.assign(spell,{school:'con',activation:{type:'hour',value:1},range:{value:'10',units:'ft'},duration:{units:'inst'},properties:['vocal','somatic','material','ritual']});
    if(/familiar friend/i.test(get('Dotes')))spell.prepared=2;
    desc||=get('Familiar');
   }
   item('spell',name,desc,spell);
  }
 }
 return {
  name:get('Nombre')||'Personaje sin nombre',type:'character',
  system,items,effects:[],
  prototypeToken:{actorLink:true,disposition:1,sight:{enabled:true}},
  flags:{world:{gmMitos:{version:1,fields:v,portrait}}},
  _stats:{systemId:'dnd5e',systemVersion:'5.3.3'}
 };
}
const exportButton=document.getElementById('descargar-json');
exportButton.addEventListener('click',async()=>{
 const status=document.getElementById('estado');
 exportButton.disabled=true;
 try{
  status.textContent='Preparando el actor de Foundry…';
  await portraitReady;
  const values=Object.fromEntries(new FormData(form));
  if(!Object.values(values).some(x=>x.trim())){
   status.textContent='Escribe algún dato antes de descargar el personaje.';
   return;
  }
  const actor=actorFromFields(values,portraitData);
  const file=new Blob([JSON.stringify(actor,null,2)],{type:'application/json;charset=utf-8'});
  if(file.size>12000000)throw Error('El JSON supera los 12 MB. Reduce el contenido antes de descargarlo.');
  const url=URL.createObjectURL(file),link=document.createElement('a');
  link.href=url;
  link.download='fvtt-Actor-'+actor.name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,90)+'.json';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  status.textContent='JSON preparado para Foundry VTT (D&D 5e). Los textos completos se conservan también al volver a importar aquí.';
 }catch(error){
  status.textContent='No se pudo generar el JSON. '+error.message;
 }finally{exportButton.disabled=false;}
});
