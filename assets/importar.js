const placeholderTexts = new Set(["[Escribir]", "Describe su silueta y un rasgo que solo se aprecie de cerca. ¿Por qué detalle podría reconocerle un compañero al cabo de muchos años?", "¿Qué lleva en un día corriente? Fíjate en el desgaste, los arreglos o algún adorno que deje entrever su oficio, sus gustos o su procedencia.", "Imagina que entra en una posada llena. ¿Dónde se coloca y qué hace con las manos? Elige un gesto que puedas repetir en mesa.", "¿Con quién creció y cómo era un día corriente en su hogar? Recuerda una costumbre de entonces que todavía conserve.", "¿Cómo trata a alguien que acaba de conocer? ¿Qué faceta suya solo descubren quienes llevan tiempo a su lado?", "¿Qué considera justo? Imagina una situación en la que defender esa convicción podría costarle dinero, una amistad o una oportunidad.", "¿Qué persona, lugar, comunidad u objeto ocupa un lugar especial en su vida? Cuenta qué los une y qué estaría dispuesto a arriesgar por ese vínculo.", "¿Para qué acudiría a tu personaje alguien que le conoce bien? Cuenta un pequeño gesto suyo que explique esa confianza.", "¿Qué suele hacer cuando tiene miedo, siente orgullo o se impacienta? Describe una ocasión en que esa reacción le complicó las cosas.", "Cuenta cómo era su vida antes de partir. Describe el momento en que tomó la decisión de marcharse, qué dejó pendiente y qué espera encontrar junto al grupo.", "Anota algo que te gustaría ver aparecer en partida. Puede ser alguien que espera su regreso, un objeto que jamás prestaría o un rumor que quiere comprobar."]);
const importFile = document.querySelector('#archivo-pj');
const report = document.querySelector('#resultado-importacion');
const applyImport = document.querySelector('#aplicar-importacion');
let pending = null;
const known = new Set(groups.flatMap(([, labels]) => labels));
function plain(value) {
 if (typeof value === 'number' && Number.isFinite(value)) return String(value);
 if (typeof value !== 'string') return '';
 const template = document.createElement('template');
 template.innerHTML = value.replace(/<\/(p|div|li)>|<br\s*\/?>/gi,'\n');
 return template.content.textContent.trim();
}
function foundry(actor) {
 const saved = actor?.flags?.world?.gmMitos;
 if (actor?.type === 'character' && saved?.version === 1 && saved.fields && typeof saved.fields === 'object') {
  const values = {};
  for (const key of allFields) if (typeof saved.fields[key] === 'string') values[key]=saved.fields[key];
  if (Object.keys(values).length) return values;
 }
 const system = actor?.system ?? actor?.data?.data ?? actor?.data;
 if (actor?.type !== 'character' || !system?.abilities) throw Error('Selecciona el JSON de un actor de tipo personaje de D&D 5e.');
 const items = Array.isArray(actor.items) ? actor.items : [];
 const ofType = t => items.filter(i => i.type === t);
 const names = list => list.map(i => i.name).filter(Boolean).join(', ');
 const classes = ofType('class'), details = system.details || {};
 const itemData = i => i.system ?? i.data?.data ?? i.data ?? {};
 const itemName = (type,value) => names(ofType(type)) || (typeof value==='string' && !/^(Compendium\.|Item\.)/.test(value) && !/^[a-zA-Z0-9]{16}$/.test(value) ? value : value?.name);
 const data = {'Nombre':actor.name,'Clase':names(classes),'Nivel':details.level ?? (classes.length ? classes.reduce((a,i)=>a+Number(itemData(i).levels||0),0)||'' : ''),'Edad':details.age,'Alineamiento':details.alignment,'Raza o especie':itemName('race',details.race),'Trasfondo':itemName('background',details.background),'Características':details.trait,'Ideales':details.ideal,'Vínculos':details.bond,'Defectos':details.flaw,'Historia del personaje':details.biography?.value,'Equipo':names(items.filter(i=>['weapon','equipment','armor','tool','consumable','loot','container','backpack'].includes(i.type)))};
 for(const [key,label] of Object.entries(abilities)) data[label]=system.abilities[key]?.value;
 for(let level=0;level<=9;level++) data['Conjuros de nivel '+level]=ofType('spell').filter(i=>Number(itemData(i).level)===level).map(i=>i.name).join('\n');
 return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,plain(v)]).filter(([,v])=>v));
}
async function word(file) {
 const zip = await JSZip.loadAsync(file);
 const part = zip.file('word/document.xml');
 if (!part || part._data.uncompressedSize>16000000) throw Error('El documento Word no es compatible.');
 const xml = new DOMParser().parseFromString(await part.async('string'),'application/xml');
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const paragraphs=Array.from(xml.getElementsByTagNameNS(ns,'p'),p=>Array.from(p.getElementsByTagNameNS(ns,'t'),n=>n.textContent).join('').trim());
 const labels=new Map([...known].map(k=>[k,k])); labels.set('Historia','Historia del personaje'); for(const key of known)labels.set(key.toUpperCase(),key);
 const result={};let current=null;let matched=0;
 for(const line of paragraphs){
  if(labels.has(line)){current=labels.get(line);matched++;continue;}
  if(['Datos de D&D','Visual','Aspecto y presencia','Personalidad','Ficha narrativa de personaje'].includes(line)){current=null;continue;}
  if(current && line && !placeholderTexts.has(line))result[current]=(result[current]?result[current]+'\n':'')+line;
 }
 if(matched<3)throw Error('Selecciona un documento rellenado con la plantilla narrativa de GM MITOS.');
 return result;
}
importFile.addEventListener('change',async()=>{
 const file=importFile.files[0];pending=null;applyImport.hidden=true;report.textContent='';
 if(!file)return;
 try {
  if(file.size>12000000)throw Error('El archivo supera los 12 MB.');
  let data, portrait=null;
  if(/\.json$/i.test(file.name)){
   const actor=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
   data=foundry(actor);
   const img=actor?.flags?.world?.gmMitos?.portrait;
   if(typeof img==='string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(img)) portrait=img;
  }
  else if(/\.docx$/i.test(file.name))data=await word(file);
  else throw Error('Selecciona un archivo .json o .docx.');
  if(!Object.keys(data).length)throw Error('La plantilla está vacía.');
  if(importFile.files[0]!==file)return;
  pending={data,portrait};report.textContent=(data.Nombre || 'Ficha sin nombre')+' · '+Object.values(data).filter(Boolean).length+' campos con datos'+(portrait?' y retrato':'')+'. Al aplicar la importación se sustituirá el formulario actual.';
  applyImport.hidden=false;
 }catch(error){if(importFile.files[0]===file)report.textContent=error instanceof SyntaxError?'El archivo JSON no es válido.':error.message;}
});
applyImport.addEventListener('click',()=>{
 if(!pending)return;
 for(const label of allFields) {
  const input=form.elements.namedItem(label);
  if(input.type==='checkbox')input.checked=pending.data[label]==='1';
  else input.value=pending.data[label]||'';
 }
 portraitInput.value='';
 if (pending.portrait) {
  const binary=atob(pending.portrait.split(',')[1]);
  const file=new File([Uint8Array.from(binary,c=>c.charCodeAt(0))],'retrato.jpg',{type:'image/jpeg'});
  const dt=new DataTransfer();
  dt.items.add(file);
  portraitInput.files=dt.files;
 }
 portraitInput.dispatchEvent(new Event('change'));
 report.textContent='Personaje importado. Revisa los campos y completa los que estén vacíos.';
 pending=null;applyImport.hidden=true;importFile.value='';form.elements.namedItem('Nombre').focus();
});
