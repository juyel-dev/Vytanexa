// Minimal fake Supabase (auth + PostgREST) so the admin app renders locally. Audit tooling only, not part of the repo.
const http=require('http');
const USER={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'juyel@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const ADMIN={id:USER.id,name:'Juyel',role:'super_admin',permissions:{},is_active:true};
const tx=(bn,en)=>({bn,en,hi:en});
const ROWS={
 admin_users:[ADMIN],
 categories:[...Array(9)].map((_,i)=>({id:`c${i}`,slug:['cardiology','neurology','pediatrics','orthopedics','dermatology','gynecology','psychiatry','ent','general-medicine'][i],name_translations:tx(['হৃদরোগ','স্নায়ুরোগ','শিশুরোগ','অস্থিরোগ','চর্মরোগ','স্ত্রীরোগ','মনোরোগ','নাক-কান-গলা','সাধারণ চিকিৎসা'][i],['Cardiology','Neurology','Pediatrics','Orthopedics','Dermatology','Gynecology','Psychiatry','ENT','General Medicine'][i]),icon:'🩺',display_order:i,is_active:i!==6,doctor_count:12+i*3,created_at:'2026-01-01T00:00:00Z',deleted_at:null})),
 hospitals:[...Array(12)].map((_,i)=>({id:`h${i}`,slug:`hospital-${i}`,name_translations:tx(`সদর হাসপাতাল ${i+1}`,`Sadar Hospital ${i+1}`),name:`Sadar Hospital ${i+1}`,verification_status:['verified','pending','rejected'][i%3],is_active:i%4!==0,district:'Siliguri',subscription_tier:['free','basic','pro'][i%3],phone:'9800000000',created_at:'2026-02-01T00:00:00Z',deleted_at:null})),
 doctors:[...Array(12)].map((_,i)=>({id:`d${i}`,slug:`doctor-${i}`,full_name:`Dr. Name Surname ${i+1}`,name:`Dr. Name Surname ${i+1}`,verification_status:['verified','pending','rejected'][i%3],is_active:true,subscription_tier:['free','basic','pro','premium'][i%4],experience_years:5+i,created_at:'2026-02-01T00:00:00Z',deleted_at:null})),
 symptoms:[...Array(8)].map((_,i)=>({id:`s${i}`,slug:`symptom-${i}`,title_translations:tx(['জ্বর','মাথাব্যথা','কাশি','বুকে ব্যথা','পেটব্যথা','বমি','ক্লান্তি','শ্বাসকষ্ট'][i],['Fever','Headache','Cough','Chest pain','Stomach ache','Vomiting','Fatigue','Breathlessness'][i]),description_translations:{},is_emergency:i===3||i===7,is_active:i!==5,display_order:i,common_causes_translations:[],when_to_see_doctor_translations:[],updated_at:'2026-03-01T00:00:00Z',symptom_categories:[{category_id:'c0',display_order:0}],deleted_at:null})),
 leads:[...Array(10)].map((_,i)=>({id:`l${i}`,lead_type:['doctor_listing','hospital_listing','support'][i%3],full_name:`Visitor ${i+1}`,status:['new','contacted','closed'][i%3],created_at:'2026-11-0'+(1+i%9)+'T10:00:00Z',deleted_at:null})),
};
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');const p=u.pathname;
  const send=(code,body,h={})=>{res.writeHead(code,{'Content-Type':'application/json',...h});res.end(JSON.stringify(body));};
  if(p==='/auth/v1/user') return send(200,USER);
  if(p.startsWith('/auth/v1/')) return send(200,{});
  if(p.startsWith('/rest/v1/')){
    const t=p.replace('/rest/v1/','');
    if(t.startsWith('rpc/')) return send(200,[]);
    let rows=ROWS[t]||[];
    const accept=req.headers['accept']||'';
    const lim=parseInt(u.searchParams.get('limit')||'1000',10);
    const off=parseInt(u.searchParams.get('offset')||'0',10);
    const sliced=rows.slice(off,off+lim);
    const range=`${rows.length?off:'*'}${rows.length?'-'+(off+sliced.length-1):''}/${rows.length}`;
    if(req.method==='HEAD') {res.writeHead(200,{'Content-Range':range});return res.end();}
    if(accept.includes('vnd.pgrst.object')) return sliced[0]?send(200,sliced[0]):send(406,{code:'PGRST116',message:'none'});
    return send(200,sliced,{'Content-Range':range});
  }
  send(200,{});
});
server.listen(54321,'127.0.0.1',()=>console.log('fake supabase up'));
