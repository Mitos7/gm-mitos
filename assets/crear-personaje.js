const abilities={str:'Fuerza',dex:'Destreza',con:'Constitución',int:'Inteligencia',wis:'Sabiduría',cha:'Carisma'};
const abilityKeys=['fue','des','con','int','sab','car'];
const spellLabels=Array.from({length:10},(_,i)=>'Conjuros de nivel '+i);
const groups = [
 ['Identidad', ['Nombre','Edad','Raza o especie','Clase','Nivel','Trasfondo','Género','Identidad de género','Orientación sexual','Signo zodiacal','Alineamiento']],
 ['Aspecto y presencia',['Aspecto físico','Vestimenta','Expresión corporal']],
 ['Personalidad',['Origen','Características','Ideales','Vínculos','Virtudes','Defectos']],
 ['Historia',['Historia del personaje','Otra información']],
 ['Atributos',Object.values(abilities)],['Equipo y conjuros',['Equipo',...spellLabels]]
];
const hints={'Vínculos':'¿Qué persona, lugar o promesa te haría cambiar de rumbo?','Virtudes':'¿Para qué acudiría a ti alguien que te conoce bien?','Origen':'¿Qué costumbre de tu hogar conservas?','Historia del personaje':'¿Qué dejaste pendiente al partir y por qué viajas con el grupo?','Expresión corporal':'¿Qué gesto te delata cuando intentas disimular?'};
const form=document.querySelector('form');
const portraitInput = document.querySelector('#retrato');
const preview = document.querySelector('#vista-retrato');
const portraitNotice = document.querySelector('#aviso-retrato');
let portraitData = null;
let portraitReady = Promise.resolve();
async function preparePortrait(file) {
 preview.hidden = true;
 portraitData = null;
 portraitNotice.textContent = '';
 if (!file) return;
 try {
  const photo = await createImageBitmap(file);
  const overlay = new Image();
  overlay.src = 'assets/retrato-marco.png';
  await overlay.decode();
  if (portraitInput.files[0] !== file) { photo.close(); return; }
  const context = preview.getContext('2d');
  const scale = Math.max(preview.width / photo.width, preview.height / photo.height);
  const width = photo.width * scale, height = photo.height * scale;
  context.fillStyle = '#f5eee0';
  context.fillRect(0, 0, preview.width, preview.height);
  context.drawImage(photo, (preview.width-width)/2, (preview.height-height)/2, width, height);
  photo.close();
  portraitData = preview.toDataURL('image/jpeg', 0.9);
  context.drawImage(overlay, 0, 0, preview.width, preview.height);
  preview.hidden = false;
 } catch {
  if (portraitInput.files[0] !== file) return;
  portraitInput.value = '';
  portraitNotice.textContent = 'No se pudo leer la imagen. Prueba con un JPEG, PNG o WebP.';
 }
}
portraitInput.addEventListener('change', () => { portraitReady = preparePortrait(portraitInput.files[0]); });
for(const [group,labels] of groups){
 const box=document.createElement('fieldset'),legend=document.createElement('legend'),grid=document.createElement('section');
 legend.textContent=group;grid.className='fields';box.append(legend,grid);form.insertBefore(box,document.getElementById('descargas'));
 for(const name of labels){
  const label=document.createElement('label'),input=document.createElement((group==='Identidad'||group==='Atributos')?'input':'textarea');
  label.textContent=name;input.name=name;input.required=name==='Nombre';
  if(hints[name]){const help=document.createElement('small');help.textContent=hints[name];label.append(help)}
  if(group==='Historia')label.className='wide';
  label.append(input);grid.append(label);
 }
}
const mapping={'Nombre':'nombre','Clase':'clase','Nivel':'nivel','Raza o especie':'especie','Características':'personalidad','Ideales':'ideales','Vínculos':'vinculos','Defectos':'defectos','Historia del personaje':'historia'};
form.addEventListener('submit',async event=>{
 event.preventDefault();const button=document.getElementById('descargar-pdf'),status=document.querySelector('#estado');button.disabled=true;status.textContent='Preparando el PDF…';
 try{
  const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const response=await fetch('assets/ficha-oficial.pdf?v=retrato2');if(!response.ok)throw Error();
  const pdf=await PDFDocument.load(await response.arrayBuffer()),fields=pdf.getForm(),values=Object.fromEntries(new FormData(form));
  await portraitReady;
  if (!preview.hidden) {
   const portrait = await pdf.embedJpg(preview.toDataURL('image/jpeg', 0.94));
   const page = pdf.getPages()[0];
   page.drawImage(portrait, {x:220, y:page.getHeight()-555, width:354, height:402});
  }
  const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const clean=value=>Array.from(value.normalize('NFC')).map(c=>{if(c==='\n')return c;try{font.encodeText(c);return c}catch{return '?'}}).join('');
  for(const [name,id] of Object.entries(mapping)){
   const value=clean(values[name].trim());
   if(value){const field=fields.getTextField(id);field.setText(value.length>(id==='historia'?1300:180)?value.slice(0,150)+'… (ver anexo)':value)}
  }
  for(const [i,label] of Object.values(abilities).entries()){
   const value=values[label].trim();
   if(value){fields.getTextField('atributo_'+abilityKeys[i]).setText(clean(value));
    if(/^\d+$/.test(value))fields.getTextField('mod_'+abilityKeys[i]).setText(String(Math.floor((Number(value)-10)/2)));}
  }
  if(values.Equipo.trim())fields.getTextField('equipo').setText(clean(values.Equipo).slice(0,350));
  const knownSpells=spellLabels.slice(1).flatMap(name=>values[name].split('\n')).filter(s=>s.trim()).length;
  const prepared=values['Conjuros preparados']?.trim()||'';
  const allPrepared=/^\d+(?:\s*\+\s*\d+)?(?:\s+fijos)?$/i.test(prepared)
   && prepared.match(/\d+/g).reduce((a,b)=>a+Number(b),0)===knownSpells;
  for(const [level,label] of spellLabels.entries()){
   const spells=values[label].split(/\n/).map(s=>s.trim()).filter(Boolean);
   for(let i=0;i<spells.length;i++){const field=fields.getFieldMaybe('conj_lv'+level+'_'+i);if(!field)break;field.setText(clean(spells[i]));
    if(level>0&&allPrepared)fields.getFieldMaybe('conj_lv'+level+'_pre_'+i)?.check();}
  }
  fillGamePdf(fields,values,clean);
  fields.updateFieldAppearances(font);
  let page,y;
  function sheet(){page=pdf.addPage([595,842]);page.drawRectangle({x:0,y:0,width:595,height:842,color:rgb(.98,.96,.91)});page.drawText('GM MITOS   /   FICHA DE PERSONAJE',{x:45,y:793,size:15,font:bold,color:rgb(.42,.14,.19)});y=754}
  function line(text,type,size){if(!page||y<55)sheet();page.drawText(text,{x:45,y,font:type,size});y-=size+5}
  const appendix=[...groups];
  if(values.Familiar?.trim())appendix.push(['Compañero',['Familiar']]);
  for(const [group,labels] of appendix){
   if(!labels.some(name=>values[name].trim()))continue;
   if(!page||y<130)sheet();line(group,bold,17);
   for(const name of labels){
    if(!values[name].trim())continue;if(y<90)sheet();line(name,bold,11);
    for(const paragraph of clean(values[name]).split('\n')){
     let current='';for(const char of paragraph){if(font.widthOfTextAtSize(current+char,11)>493){const cut=current.lastIndexOf(' ');if(cut>0){line(current.slice(0,cut),font,11);current=current.slice(cut+1)}else{line(current,font,11);current=''}}current+=char}
     line(current,font,11)
    } y-=5;
   }y-=8;
  }
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([await pdf.save()],{type:'application/pdf'}));link.href=url;link.download='GM-MITOS-'+values.Nombre.trim()+'.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='Ficha preparada.';
 }catch(error){status.textContent='No se pudo generar la ficha. Conservas tus respuestas para volver a intentarlo.';console.error(error)}finally{button.disabled=false}
});
