const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({limit:'32kb'}));
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname,'data','store.json');
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) { console.error('Set ADMIN_PASSWORD to a password of at least 12 characters.'); process.exit(1); }
if (!SESSION_SECRET || SESSION_SECRET.length < 32) { console.error('Set SESSION_SECRET to a random secret of at least 32 characters.'); process.exit(1); }
let store={jobs:[],applications:[]};
function load(){try{const x=JSON.parse(fs.readFileSync(DATA_FILE,'utf8'));store={jobs:Array.isArray(x.jobs)?x.jobs:[],applications:Array.isArray(x.applications)?x.applications:[]};}catch(e){if(e.code!=='ENOENT')throw e;save();}}
function save(){fs.mkdirSync(path.dirname(DATA_FILE),{recursive:true});const tmp=DATA_FILE+'.tmp';fs.writeFileSync(tmp,JSON.stringify(store,null,2),{mode:0o600});fs.renameSync(tmp,DATA_FILE);}
load();
const b64=s=>Buffer.from(s).toString('base64url');
function sign(payload){const body=b64(JSON.stringify(payload));const sig=crypto.createHmac('sha256',SESSION_SECRET).update(body).digest('base64url');return body+'.'+sig;}
function verify(token){if(!token)return null;const [body,sig]=token.split('.');if(!body||!sig)return null;const expected=crypto.createHmac('sha256',SESSION_SECRET).update(body).digest();let actual;try{actual=Buffer.from(sig,'base64url')}catch{return null}if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return null;try{const p=JSON.parse(Buffer.from(body,'base64url').toString());return p.exp>Date.now()?p:null}catch{return null}}
function admin(req,res,next){const p=verify((req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('sj_admin='))?.slice(9));if(!p?.admin)return res.status(401).json({error:'נדרשת כניסת מנהל'});req.admin=true;next();}
function visitor(req,res){const id=String(req.get('X-Visitor-ID')||'');if(!/^[a-zA-Z0-9_-]{16,100}$/.test(id)){res.status(400).json({error:'מזהה דפדפן לא תקין'});return null;}return id;}
function publicJob(j){return {id:j.id,title:j.title,desc:j.desc,pay:j.pay,deadline:j.deadline,slots:j.slots,closed:j.closed,ts:j.ts,applicationCount:store.applications.filter(a=>a.jobId===j.id).length};}
app.get('/api/jobs',(req,res)=>res.json({jobs:store.jobs.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).map(publicJob)}));
app.get('/api/my-applications',(req,res)=>{const id=visitor(req,res);if(!id)return;res.json({applications:store.applications.filter(a=>a.visitorId===id).map(a=>({jobId:a.jobId}))});});
app.post('/api/applications',(req,res)=>{const id=visitor(req,res);if(!id)return;const {jobId,name,phone,note=''}=req.body||{};const job=store.jobs.find(j=>j.id===jobId);if(!job)return res.status(404).json({error:'העבודה לא נמצאה'});if(job.closed||(job.deadline&&new Date(job.deadline+'T23:59:59')<new Date()))return res.status(400).json({error:'ההרשמה לעבודה זו סגורה'});if(!name?.trim()||name.trim().length>100||!phone?.trim()||phone.trim().length>40||String(note).length>500)return res.status(400).json({error:'יש לבדוק את השם, הטלפון וההערה'});if(store.applications.some(a=>a.jobId===jobId&&a.visitorId===id))return res.status(409).json({error:'כבר הוגשה בקשה לעבודה זו'});const count=store.applications.filter(a=>a.jobId===jobId).length;if(job.slots&&count>=job.slots)return res.status(400).json({error:'כל המקומות לעבודה זו כבר נתפסו'});store.applications.push({id:crypto.randomUUID(),jobId,visitorId:id,name:name.trim(),phone:phone.trim(),note:String(note).trim(),createdAt:new Date().toISOString()});save();res.status(201).json({ok:true});});
app.delete('/api/applications/:jobId',(req,res)=>{const id=visitor(req,res);if(!id)return;const n=store.applications.length;store.applications=store.applications.filter(a=>!(a.jobId===req.params.jobId&&a.visitorId===id));if(n===store.applications.length)return res.status(404).json({error:'לא נמצאה בקשה שלך לעבודה זו'});save();res.json({ok:true});});
app.get('/api/admin/status',(req,res)=>{const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('sj_admin='))?.slice(9);res.json({isAdmin:!!verify(token)?.admin});});
let loginAttempts=new Map();
app.post('/api/admin/login',(req,res)=>{const ip=req.ip;const now=Date.now();const old=loginAttempts.get(ip)||{n:0,at:now};if(now-old.at>10*60*1000){old.n=0;old.at=now;}if(old.n>=8)return res.status(429).json({error:'יותר מדי ניסיונות. נסה שוב בעוד 10 דקות'});const supplied=String(req.body?.password||'');const a=crypto.createHash('sha256').update(supplied).digest(),b=crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();if(!crypto.timingSafeEqual(a,b)){old.n++;loginAttempts.set(ip,old);return res.status(401).json({error:'סיסמת מנהל שגויה'});}loginAttempts.delete(ip);const token=sign({admin:true,exp:now+8*60*60*1000});const secure=req.secure?' Secure;':'';res.setHeader('Set-Cookie',`sj_admin=${token}; HttpOnly;${secure} SameSite=Strict; Path=/; Max-Age=28800`);res.json({ok:true});});
app.post('/api/admin/logout',(req,res)=>{const secure=req.secure?' Secure;':'';res.setHeader('Set-Cookie',`sj_admin=; HttpOnly;${secure} SameSite=Strict; Path=/; Max-Age=0`);res.json({ok:true});});
app.get('/api/admin/applications',admin,(req,res)=>res.json({applications:store.applications.map(({visitorId,...a})=>a)}));
app.post('/api/admin/jobs',admin,(req,res)=>{const {title,desc='',pay='',deadline='',slots=0}=req.body||{};if(!title?.trim()||title.trim().length>100||String(desc).length>3000||String(pay).length>30||!Number.isFinite(Number(slots))||Number(slots)<0||Number(slots)>500)return res.status(400).json({error:'נתוני העבודה אינם תקינים'});const j={id:crypto.randomUUID(),title:title.trim(),desc:String(desc),pay:String(pay),deadline:String(deadline),slots:Number(slots),closed:false,ts:Date.now()};store.jobs.push(j);save();res.status(201).json({job:publicJob(j)});});
app.patch('/api/admin/jobs/:id',admin,(req,res)=>{const j=store.jobs.find(x=>x.id===req.params.id);if(!j)return res.status(404).json({error:'העבודה לא נמצאה'});if(typeof req.body?.closed==='boolean')j.closed=req.body.closed;save();res.json({job:publicJob(j)});});
app.delete('/api/admin/jobs/:id',admin,(req,res)=>{const n=store.jobs.length;store.jobs=store.jobs.filter(j=>j.id!==req.params.id);if(n===store.jobs.length)return res.status(404).json({error:'העבודה לא נמצאה'});store.applications=store.applications.filter(a=>a.jobId!==req.params.id);save();res.json({ok:true});});
app.use(express.static(path.join(__dirname,'public')));
app.get('/',(req,res)=>res.sendFile(path.join(__dirname,'public','Singal-Jobs.html')));
app.listen(PORT,()=>console.log(`Singal Jobs server listening on ${PORT}`));
