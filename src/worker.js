const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
// Service names are supplied by the build from business.js.
const states=['Requested','Confirmed','In progress','Completed','Cancelled'];
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const phoneClean=v=>clean(v,24).replace(/[^+\d]/g,'');
const authorized=async(req,env)=>{if(!env.ADMIN_PASS)return false;const input=req.headers.get('Authorization')||'';const a=new TextEncoder().encode(input),b=new TextEncoder().encode('Bearer '+env.ADMIN_PASS);if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0};
export default {async fetch(req,env){const url=new URL(req.url),p=url.pathname; try{
 if(p.startsWith('/api/')){
 if(!env.DB)return json({error:'Booking storage is unavailable.'},503);
 if(p==='/api/bookings'&&req.method==='POST'){
 const d=await req.json(),name=clean(d.name,100),phone=phoneClean(d.phone),vehicle=clean(d.vehicle,100),service=clean(d.service,100),date=clean(d.date,10),notes=clean(d.notes,500);
 const today=new Date().toISOString().slice(0,10), parsed=new Date(date+'T00:00:00Z');
 if(!name||phone.replace(/\D/g,'').length<10||phone.replace(/\D/g,'').length>15||!vehicle||!services.includes(service)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(+parsed)||parsed.toISOString().slice(0,10)!==date||date<today)return json({error:'Please check the required fields and select a current or future date.'},400);
 const id='YA-'+crypto.randomUUID().replace(/-/g,'').slice(0,12).toUpperCase();
 await env.DB.prepare('INSERT INTO bookings (id,name,phone,vehicle,service,appointment_date,notes,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(id,name,phone,vehicle,service,date,notes,new Date().toISOString()).run();return json({id,status:'Requested'},201);}
 if(p==='/api/track'&&req.method==='POST'){const d=await req.json();const row=await env.DB.prepare('SELECT id, service, appointment_date, status FROM bookings WHERE id = ? AND phone = ?').bind(clean(d.id,40).toUpperCase(),phoneClean(d.phone)).first();return row?json(row):json({error:'No matching appointment. Check your reference and phone number.'},404);}
 if(p==='/api/admin'&&req.method==='GET'){if(!await authorized(req,env))return json({error:'Incorrect access passphrase.'},401);const {results}=await env.DB.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 200').all();return json({bookings:results||[]});}
 if(p==='/api/admin'&&req.method==='PATCH'){if(!await authorized(req,env))return json({error:'Incorrect access passphrase.'},401);const d=await req.json();if(!states.includes(d.status))return json({error:'Invalid status.'},400);await env.DB.prepare('UPDATE bookings SET status = ? WHERE id = ?').bind(d.status,clean(d.id,40)).run();return json({ok:true});}
 return json({error:'Not found'},404);
 }
 const asset=ASSETS[p]||(!p.includes('.')?ASSETS['/']:null);if(!asset)return new Response('Not found',{status:404});return new Response(asset.text??Uint8Array.from(atob(asset.base64),c=>c.charCodeAt(0)),{headers:{'Content-Type':asset.type,'Cache-Control':p==='/'?'no-cache':'public,max-age=3600','X-Content-Type-Options':'nosniff'}});
 }catch(e){console.error(e);return json({error:'Something went wrong. Please try again.'},500)}}};
