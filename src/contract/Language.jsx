import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {DEFAULT_TERMS} from './terms.js';

const spanishTerms=[
'Reserva. La fecha se reserva cuando se firma este contrato y se recibe el depósito indicado arriba. Hasta entonces, la fecha sigue disponible para otros clientes.',
'Pago. El saldo debe pagarse a más tardar el día del evento. Los gastos de traslado se indican arriba y están incluidos en el total.',
'Cambios y reprogramación. Avísanos lo antes posible. Si tenemos disponibilidad, cambiaremos la reserva a la nueva fecha y aplicaremos el depósito a esa fecha.',
'Cancelación. Avísanos por escrito (correo electrónico o mensaje de texto). El depósito aparta una fecha para la que rechazamos a otros clientes, por lo que no es reembolsable salvo que cancelemos nosotros o no podamos asistir.',
'Lugar y montaje. Llegamos unos 60 minutos antes del inicio para instalar el equipo. Asegúrate de que tengamos un espacio de unos 10 por 10 pies, una toma de corriente estándar a no más de 15 pies y acceso al lugar a esa hora. El alquiler comienza a la hora indicada arriba.',
'Invitados y equipo. El cliente responde por los daños a la cabina o al equipo causados por los invitados, salvo el desgaste normal. Nuestro asistente puede suspender el uso de la cabina si se utiliza de manera insegura.',
'Fotos. Recibirás tus fotos digitales después del evento. Treasure Booths podrá compartir una pequeña selección en su sitio web o redes sociales, salvo que nos pidas que no lo hagamos en las notas o por mensaje.',
'Circunstancias fuera de nuestro control. Si el mal tiempo extremo, una emergencia u otra causa ajena al control de ambas partes impide celebrar el evento, primero buscaremos contigo una nueva fecha. Si no es posible, se reembolsará el depósito.',
'Acuerdo completo. Este contrato, incluidos los detalles anteriores, constituye el acuerdo completo entre el cliente y Treasure Booths. Todo cambio debe acordarse por escrito (se acepta correo electrónico o mensaje de texto).'
];
const clauses=new Map(DEFAULT_TERMS.split(/\n\n/).map((p,i)=>[p,spanishTerms[i]]));
export function translatedTerms(raw){
 return String(raw||'').split(/\n\s*\n/).map(p=>clauses.get(p.trim())||p).join('\n\n');
}
const Language=createContext(false);
export function useCopy(){
 const es=useContext(Language);
 return (en,spanish)=>es?spanish:en;
}
export function LanguageGate({intro,children}){
 const [lang,setLang]=useState(()=>{try{return sessionStorage.getItem('tb-language')}catch{return null}});
 const [open,setOpen]=useState(!lang);
 const [choice,choose]=useState('');
 const dialog=useRef(null);
 useEffect(()=>{
   if(open&&!intro)dialog.current.showModal();
 },[open,intro]);
 useEffect(()=>{
   if(!choice)return;
   const timer=setTimeout(()=>{
     try{sessionStorage.setItem('tb-language',choice)}catch{}
     setOpen(false);choose('');
   },matchMedia('(prefers-reduced-motion: reduce)').matches?0:780);
   return ()=>clearTimeout(timer);
 },[choice]);
 return <Language.Provider value={lang==='es'}>
   <div lang={lang||'en'} inert={open||intro}>
     <button className="switch-lang" onClick={()=>setOpen(true)}>{lang==='es'?'English':'Español'}</button>
     {children}
   </div>
   {open&&!intro&&<dialog ref={dialog} className={'language-card'+(choice?' chosen':'')} aria-labelledby="language-title" onCancel={e=>{e.preventDefault();if(lang&&!choice)setOpen(false)}}>
     <h2 id="language-title">English <i>o</i> Español?</h2>
     <div>{['en','es'].map(code=><button key={code} lang={code} disabled={!!choice} onClick={()=>{setLang(code);choose(code)}}>{code==='en'?'English':'Español'}</button>)}</div>
     {choice&&<strong role="status">✓ {choice==='es'?'Español':'English'}</strong>}
   </dialog>}
 </Language.Provider>
}

const labels=new Map(Object.entries({
 Wedding:'Boda','Birthday party':'Fiesta de cumpleaños','Sweet 16':'Fiesta de 16 años',Graduation:'Graduación',
 'Corporate event':'Evento empresarial','Baby shower':'Fiesta de bienvenida del bebé','Bridal shower':'Despedida de soltera',
 Anniversary:'Aniversario','Holiday party':'Fiesta de temporada','School event':'Evento escolar','Community event':'Evento comunitario',
 'White (included)':'Blanco (incluido)',White:'Blanco',Black:'Negro',Gold:'Dorado'
}));
export const localLabel=(value,tr)=>tr(value,labels.get(value)||value);
