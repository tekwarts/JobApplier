const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { File } = require('node:buffer');
function setup(host) {
  const fields = [], options = [], lists = [], roots = [], buttons = [], state = { touched: new WeakSet(), added: new WeakSet() };
  class Input {
    constructor(label, properties = {}) { Object.assign(this, { tagName: 'INPUT', type: 'text', labels: label ? [{textContent:label}] : [], attrs: {}, events: [], files: [], isConnected: true, value: '' }, properties); fields.push(this); }
    get value() { return this._value; } set value(v) { this._value = String(v); }
    get checked() { return this._checked || false; } set checked(v) { this._checked = v; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    closest(selector) { return selector.includes('[hidden]') ? null : selector.includes('fieldset') ? this.questionWrapper || null : selector.includes('.select__control') ? this.comboWrapper || null : null; }
    getClientRects() { return this.hidden ? [] : [{}]; }
    dispatchEvent(e) { this.events.push(e.type); }
    focus() {} blur() {}
  }
  const document = {
    getElementById(id) { return [...fields,...lists].find(el => el.id === id) || null; }, querySelector() { return null; },
    querySelectorAll(selector) {
      if (selector === '*') return [...fields,...options,...lists,...roots,...buttons];
      if (selector.includes('[role="option"]')) return options;
      if (selector === '[role="listbox"]') return lists;
      if (selector.startsWith('button,')) return buttons;
      if (selector === 'input[type="file"]') return fields.filter(el => el.type === 'file');
      return fields;
    }
  };
  class Transfer { constructor() { this.files = []; this.items = { add: file => this.files.push(file) }; } }
  const context = vm.createContext({ document, location: { hostname: host }, getComputedStyle: () => ({visibility:'visible', display:'block'}), HTMLInputElement: Input, HTMLTextAreaElement: Input, Event, KeyboardEvent: class extends Event { constructor(type,opts) { super(type,opts); this.key=opts.key; } }, File, Uint8Array, DataTransfer: Transfer, atob, setTimeout });
  for (const name of ['rules.js','history-rules.js','adapters.js','language-model.js','history-platforms.js','form-engine.js']) vm.runInContext(fs.readFileSync('extension/'+name,'utf8'),context);
  function dropdown(label, choices, properties = {}) {
    const el = new Input(label, {...properties, attrs:{role:'combobox','aria-controls':'menu-'+fields.length}});
    const menu = {id:el.attrs['aria-controls'], open:false, querySelectorAll:()=>options.filter(o=>o.menu===menu), getClientRects(){return this.open?[{}]:[];}, getAttribute:()=>null}; lists.push(menu);
    el.comboWrapper = { querySelector:()=>el.selected?{textContent:el.selected}:null };
    el.click = () => {menu.open=true;};
    for (const caption of choices) options.push({textContent:caption,menu,isConnected:true,getClientRects(){return menu.open?[{}]:[];},getAttribute(k){return k==='aria-selected'?String(el.selected===caption):null;},click(){el.selected=caption;el.value='';menu.open=false;}});
    return el;
  }
  return { Input, dropdown, fields, buttons, state, fill: (profile,resume=null,opts={})=>context.ApplyKitFormEngine.fill(profile,resume,{addHistory:false,...opts},state) };
}
const profile = {firstName:'Avery',lastName:'Chen',email:'avery@example.com',phone:'+14165550100',linkedin:'https://linkedin.com/in/avery',currentCompany:'Acme',country:'Canada',state:'Ontario'};
test('Greenhouse identifiers fill personal fields and hidden resume inputs', async () => {
  const app=setup('job-boards.greenhouse.io'); const first=new app.Input('',{id:'first_name'}),last=new app.Input('',{id:'last_name'}),email=new app.Input('',{id:'email',type:'email'}),resume=new app.Input('',{id:'resume',type:'file',hidden:true,accept:'.pdf'}),cover=new app.Input('',{id:'cover_letter',type:'file'});
  const report=await app.fill(profile,{name:'chosen.pdf',type:'application/pdf',data:btoa('original bytes')});
  assert.equal(first.value,'Avery'); assert.equal(last.value,'Chen'); assert.equal(email.value,profile.email); assert.equal(report.platform,'Greenhouse'); assert.equal(resume.files[0].name,'chosen.pdf'); assert.equal(cover.files.length,0);
});
test('Ashby system field names fill full name and email without generated-ID guessing', async () => {
  const app=setup('jobs.ashbyhq.com'),name=new app.Input('',{name:'_systemfield_name',id:'opaque1'}),email=new app.Input('',{name:'_systemfield_email',id:'opaque2'});
  await app.fill(profile); assert.equal(name.value,'Avery Chen'); assert.equal(email.value,profile.email);
});
test('Lever standard name, organization and URL fields are recognized', async () => {
  const app=setup('jobs.lever.co'),name=new app.Input('',{name:'name'}),company=new app.Input('',{name:'org'}),linkedin=new app.Input('',{name:'urls[LinkedIn]'});
  await app.fill(profile); assert.equal(name.value,'Avery Chen'); assert.equal(company.value,'Acme'); assert.equal(linkedin.value,'https://www.linkedin.com/in/avery','LinkedIn is filled in the canonical www form Workday requires');
});
test('searchable React-style dropdowns commit portal options and preserve existing selections', async () => {
  const app=setup('jobs.ashbyhq.com'),country=app.dropdown('Country',['Canada','United States']),state=app.dropdown('State',['Ontario','California']);
  const report=await app.fill(profile); assert.equal(country.selected,'Canada'); assert.equal(state.selected,'Ontario'); assert.equal(report.filled.length,2);
  country.selected='United States'; await app.fill(profile); assert.equal(country.selected,'United States');
});
test('Workday automation fields are recognized and unrelated screening questions stay empty', async () => {
  const app=setup('acme.wd1.myworkdayjobs.com'),first=new app.Input('',{attrs:{'data-automation-id':'formField-firstName'}}),screening=new app.Input('Why do you want to work here?',{name:'name'});
  await app.fill(profile); assert.equal(first.value,'Avery'); assert.equal(screening.value,'');
});
test('progressive filling handles new fields and does not restore user-cleared answers', async () => {
  const app=setup('jobs.lever.co'),first=new app.Input('First name'); await app.fill(profile); first.value=''; const email=new app.Input('Email');
  await app.fill(profile,null,{progressive:true}); assert.equal(first.value,''); assert.equal(email.value,profile.email);
});
test('explicit saved screening answers can select a dropdown without guessing authorization', async () => {
  const app=setup('jobs.ashbyhq.com'),sponsor=app.dropdown('Do you need visa sponsorship?',['Yes','No']),authorized=new app.Input('Are you authorized to work?');
  await app.fill({...profile,customAnswers:[{question:'Do you need visa sponsorship?',answer:'No'}]}); assert.equal(sponsor.selected,'No'); assert.equal(authorized.value,'');
});

test('recognized Add work buttons create the needed rows without touching Submit', async()=>{
  const app=setup('acme.wd1.myworkdayjobs.com');let clicks=0,submitted=false;
  const add={type:'button',tagName:'BUTTON',textContent:'Add work experience',getAttribute:()=>null,getClientRects:()=>[{}],closest:()=>null,click(){
    clicks++; const company=new app.Input('Company'),title=new app.Input('Job title'),start=new app.Input('Start date',{type:'month'});
    const inputs=[company,title,start];const wrapper={tagName:'FIELDSET',parentElement:{tagName:'FORM'},querySelectorAll:()=>inputs,querySelector:()=>({textContent:'Work experience'}),getAttribute:()=>null};inputs.forEach(input=>input.parentElement=wrapper);
  }};
  app.buttons.push(add,{type:'submit',tagName:'BUTTON',textContent:'Submit application',getAttribute:()=>null,getClientRects:()=>[{}],closest:()=>null,click(){submitted=true;}});
  await app.fill({...profile,workHistory:[{company:'Northstar',title:'Engineer',startDate:'2023-01'},{company:'Maple',title:'Developer',startDate:'2020-06'}]},null,{addHistory:true});
  assert.equal(clicks,2);assert.equal(app.fields[0].value,'Northstar');assert.equal(app.fields[3].value,'Maple');assert.equal(submitted,false);
});
test('meaningful unmatched questions cannot be overwritten by a misleading name identifier',async()=>{
  const app=setup('jobs.ashbyhq.com'),preferred=new app.Input('Preferred name',{name:'name'}),unknown=new app.Input('What interests you about this position?',{name:'name'});
  await app.fill(profile);assert.equal(preferred.value,'');assert.equal(unknown.value,'');
});
