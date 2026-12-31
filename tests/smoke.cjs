const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Elem{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.attrs={};this.hidden=false;this.checked=false;this._class='';this.dataset={};this.listeners={};this._text='';this.classList={toggle:(n,b)=>{let s=new Set(this._class.split(' ').filter(Boolean));b?s.add(n):s.delete(n);this._class=[...s].join(' ');return b;}};}
 set className(v){this._class=v} get className(){return this._class}
 set textContent(v){this._text=String(v);this.children=[]} get textContent(){return this._text+this.children.map(x=>typeof x==='object'?x.textContent:String(x)).join('')}
 append(...a){for(const v of a){if(v instanceof Elem)v.parent=this;this.children.push(v)}}
 replaceChildren(...a){this.children=[];this._text='';this.append(...a)}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=v}
 removeAttribute(k){delete this.attrs[k]}
 addEventListener(k,v){this.listeners[k]=v}
 replaceWith(n){let idx=this.parent.children.indexOf(this);this.parent.children[idx]=n;n.parent=this.parent}
}
const make=tag=>new Elem(tag);const idMap={};for(const id of ['screen','storage-warning','percent','annual-progress','progress-label'])idMap[id]=new Elem();
let links=['hoje','plano','sobre'].map(page=>{let a=make('a');a.dataset.page=page;return a;});
const all=(root,p)=>{let a=[];if(root instanceof Elem){if(p(root))a.push(root);for(const c of root.children)a.push(...all(c,p))}return a;};
const selector=s=>s.startsWith('#')?(idMap[s.slice(1)]||all(idMap.screen,x=>x.id===s.slice(1))[0]||null):null;
const doc={querySelector:selector,querySelectorAll:s=>s==='.tabs a'?links:[],createElement:make,addEventListener:()=>{},hidden:false};
const store=new Map();const events={}; const plan=JSON.parse(fs.readFileSync('assets/plan.json'));
const context={console,document:doc,window:{addEventListener:(n,f)=>events[n]=f,scrollTo:()=>{}},location:{hash:'#dia/2027-01-01'},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},Intl,Date,Number,String,JSON,Array,Object,Set,Map,Math,Error,Promise,fetch:async()=>({ok:true,json:async()=>plan}),navigator:{},matchMedia:()=>({matches:false}),setInterval:()=>{},setTimeout:()=>{}};
vm.createContext(context);
const js=fs.readFileSync('assets/app.js','utf8');vm.runInContext(js,context);
setImmediate(()=>{
 const readings=()=>all(idMap.screen,x=>x.tagName==='input'&&x.attrs.type==='checkbox');
 const buttons=()=>all(idMap.screen,x=>x.tagName==='button');
 const status=()=>all(idMap.screen,x=>x.className==='day-status')[0].textContent;
 assert.equal(readings().length,3);assert.equal(status(),'0 de 3 leituras');
 const first=readings()[0];first.checked=true;first.listeners.change({target:first});
 assert.equal(status(),'1 de 3 leituras');
 assert.deepEqual(JSON.parse(store.get('ipja.leitura.2027')),{'2027-01-01':[0]});
 vm.runInContext('marked=readProgress(); render();',context);
 assert.equal(readings()[0].checked,true);assert.equal(status(),'1 de 3 leituras');
 buttons().find(b=>b.textContent==='Marcar todas como lidas').listeners.click();
 assert.equal(status(),'Dia concluído ✓');
 const second=readings()[1];second.checked=false;second.listeners.change({target:second});
 assert.equal(status(),'2 de 3 leituras');
 context.location.hash='#plano';events.hashchange();
 assert.equal(all(idMap.screen,x=>x.className.split(' ').includes('calendar-day')).length,31);
 buttons().find(b=>b.attrs['aria-label']==='Próximo mês').listeners.click();assert.equal(all(idMap.screen,x=>x.className.split(' ').includes('calendar-day')).length,28);
 context.location.hash='#dia/2027-01-03';events.hashchange();assert.match(idMap.screen.textContent,/Domingo, dia do Senhor/);
 context.location.hash='#sobre';events.hashchange();assert.match(idMap.screen.textContent,/Exportar progresso/);
 console.log('OK: leitura inicial, marcação e persistência, desmarcação, dia concluído, calendário janeiro/fevereiro, domingo, página sobre.');
});
