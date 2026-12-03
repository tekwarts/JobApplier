// Browser-only UI fixture. Resume storage uses real IndexedDB on the local test origin. Never included in the extension package.
(() => {
 const read=()=>JSON.parse(localStorage.getItem('applykit-preview')||'{}');
 const write=s=>localStorage.setItem('applykit-preview',JSON.stringify(s));
 window.chrome={storage:{local:{async get(){return read();},async set(value){write({...read(),...value});}}},runtime:{async sendMessage(m){const s=read(),rs=s.resumes||[];if(m.type==='resume:list')return {ok:true,result:rs.map(({data,...rest})=>rest)};if(m.type==='resume:save'){write({...s,resumes:[...rs,m.resume]});return {ok:true};}if(m.type==='resume:delete'){write({...s,resumes:rs.filter(r=>r.id!==m.id)});return {ok:true};}if(m.type==='resume:download')return {ok:true,result:rs.find(r=>r.id===m.id)};return {ok:false,error:'Only available in the installed extension.'};}}};
})();
