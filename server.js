const express=require('express'),app=express(),server=require('http').createServer(app),io=require('socket.io')(server,{maxHttpBufferSize:8192,allowRequest:(req,done)=>{const origin=req.headers.origin;try{done(null,!origin||new URL(origin).host===req.headers.host)}catch{done(null,false)}}}),QR=require('qrcode');const crypto=require('crypto');
app.disable('x-powered-by');
app.use('/audio',express.static(__dirname+'/audio',{index:false}));
app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; media-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"});if(process.env.RENDER)res.set('Strict-Transport-Security','max-age=31536000');next()});
const limits=new Map();
function limited(key,max,window=60000){const now=Date.now();let x=limits.get(key);if(!x||x.until<=now){if(limits.size>=20000)return true;x={n:0,until:now+window};limits.set(key,x)}return ++x.n>max}
setInterval(()=>{for(const [k,v] of limits)if(v.until<=Date.now())limits.delete(k)},60000).unref();
function ip(req){return process.env.RENDER?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').pop().trim():req.socket.remoteAddress}
const randomIndex=n=>crypto.randomInt(n);
app.get('/', (req,res)=>res.sendFile(__dirname+(req.query.room?'/index.html':'/home.html')));app.get('/bara',(req,res)=>res.sendFile(__dirname+'/index.html'));app.get('/top10',(req,res)=>res.sendFile(__dirname+'/top10.html'));app.get('/top10.webmanifest',(req,res)=>res.type('application/manifest+json').sendFile(__dirname+'/top10.webmanifest'));app.get('/top10-font.woff2',(req,res)=>res.type('font/woff2').sendFile(__dirname+'/top10-font.woff2'));app.get('/top10-data.js',(req,res)=>res.sendFile(__dirname+'/top10-data.js'));const rooms=new Map();const words={'طب الأسنان 🦷 | Dentistry':'Composite،Zirconia،Biodentine،Alginate،MTA،Amalgam،Glass Ionomer،Resin Cement،Calcium Hydroxide،Lithium Disilicate،Polyvinyl Siloxane،Polyether،Etchant،Bonding Agent،Flowable Composite،Dental Stone،Baseplate Wax،Impression Compound،Explorer،Elevator،Forceps،Curette،Matrix Band،Periodontal Probe،Scalpel،Periosteal Elevator،Needle Holder،Hemostat،Mouth Mirror،Spoon Excavator،Articulating Paper،Diamond Bur،Carbide Bur،Cotton Pliers،Rubber Dam Clamp،Tofflemire،Wedge،Gutta Percha،K-file،H-file،Apex Locator،Paper Points،Endodontic Sealer،Sodium Hypochlorite،EDTA،Rotary File،Spreader،Plugger،Crown،Bridge،Implant،RPD،Complete Denture،Veneer،Inlay،Onlay،Healing Abutment،Implant Analog،Impression Coping،Facebow،Articulator،Occlusal Guard،Brackets،Archwire،Retainer،Power Chain،Elastics،Clear Aligner،Palatal Expander،Ligature Wire،Buccal Tube،Bite Turbos،Bone Graft،Ultrasonic Scaler،Gracey Curette،Periodontal Dressing،Collagen Membrane،Pulpotomy،Root Canal،Extraction،Frenectomy،Alveoplasty،Gingivectomy،Crown Lengthening،Scaling and Root Planing،Direct Pulp Cap،Indirect Pulp Cap،Apicoectomy،Rubber Dam،Curing Light،CBCT،High-speed Handpiece،Slow-speed Handpiece،Autoclave،Saliva Ejector،Air Water Syringe،Intraoral Scanner،Intraoral Camera،Dental Loupes،Nitrous Oxide،Local Anesthetic،Lidocaine،Articaine،Fluoride Varnish،Sealant،Prophy Cup،Suture،Dry Socket،Periapical Radiograph،Bitewing،Panoramic Radiograph،Pulp Tester', 'أكلات':'مجبوس،مطبق،شاورما،برياني،بيتزا،برغر،كنافة،لقيمات،مرقوق،هريس،فلافل،كباب،مندي،مقلوبة،مسخن،محشي،ورق عنب،كشري،ملوخية،مسقعة،تبولة،فتوش،حمص،متبل،سمبوسة،كبة،جريش،تشريب،قبوط،مموش،نخي،باجلا،بيض،فول،شكشوكة،بطاط مقلية،معكرونة،لازانيا،سوشي،نودلز،ستيك،دجاج مشوي،سمك مشوي،روبيان مقلي،هوت دوغ،بان كيك،وافل،آيس كريم،كيك،بقلاوة','حيوانات':'سمك،بطريق،ضبع،زرافة،أسد،فيل،تمساح،قرد،دولفين،قطوة،سلحفاة،جمل،كلب،حصان،حمار،بقرة،خروف،ماعز،أرنب،فأر،أسد البحر،نمر،فهد،ذئب،ثعلب،دب،غزال،كنغر،باندا،وحيد القرن،فرس النهر،سنجاب،قنفذ،خفاش،حوت،قرش،أخطبوط،سرطان البحر،قنديل البحر،ضفدع،ثعبان،سحلية،نملة،نحلة،فراشة،عنكبوت،عقرب،بومة،ببغاء،نعامة','كرة القدم':'ميسي،رونالدو،برشلونة،نيمار،ليفربول،ريال مدريد،مبابي،هالاند،تشافي،زيدان','أماكن بالكويت':'المباركية،الأفنيوز،فيلكا،الشاليهات،أبراج الكويت،سوق شرق،مارينا،الجهراء،الفنطاس،حديقة الشهيد','مشاهير':'عبدالحسين عبدالرضا،نبيل شعيل،عادل إمام،حياة الفهد،سعاد عبدالله،محمد عبده،توم كروز،ليوناردو دي كابريو،أحمد حلمي،راشد الماجد','مهن ووظائف':'طبيب أسنان،طيار،محامي،مدرس،مهندس،طباخ،شرطي،مصور،ممرض،صيدلي','أشياء يومية':'شاحن،مخدة،مفتاح،عطر،فرشاة،ساعة،نظارة،قلم،كوب،ريموت','أشياء كويتية':'ديوانية،كشخة،مخيم،دشداشة،غترة،بشت،دلة،بخور،قريقعان،نخي'};const pick=a=>a[randomIndex(a.length)];
const cleanName=name=>typeof name==='string'?name.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,24).trim():'';
function resetRound(r){
 clearTimeout(r.timer);
 if(r.phase!=='result'&&r.scoreBeforeRound){
  for(const p of r.players){if(r.scoreBeforeRound.has(p.id))p.score=r.scoreBeforeRound.get(p.id);}
 }
 for(const key of ['timer','category','word','hard','seconds','questions','pairs','deadline','index','result','guessOptions','scoreBeforeRound','revealAt'])delete r[key];
 r.out=[];r.votes=Object.create(null);r.guessed=[];r.phase='lobby';
}
// Room sessions survive temporary network interruptions. Tokens are never sent in room state.
const RECONNECT_MS=10*60*1000;
const newToken=()=>crypto.randomBytes(32).toString('hex');
const activePhases=['question','decision','discussion','vote','voteReveal','guess'];
const DISCUSSION_MS=120000;
function send(r){
 for(const p of [...r.players,...(r.controller?[r.controller]:[])]){
  if(!p.socketId)continue;
  io.to(p.socketId).emit('state',{
   code:r.code,host:p.id===r.host,tv:!!p.tv, tvRoom:!!r.controller,
   players:r.players.map(x=>({id:x.id,name:x.name,avatar:x.avatar,score:x.score,online:!!x.socketId})),
   me:p.id,roundId:r.roundId,phase:r.phase,category:r.category,
   word:r.phase==='result'||(!p.tv&&r.phase!=='lobby'&&!r.out?.includes(p.id))?r.word:null,
   out:!!r.out?.includes(p.id),question:r.questions?.[r.index],pair:r.pairs?.[r.index],
   deadline:r.deadline,revealAt:r.revealAt,serverNow:Date.now(),index:r.index,total:r.questions?.length,voted:!!r.votes?.[p.id],
   voteCount:Object.keys(r.votes||{}).length,
   votedIds:r.phase==='vote'?Object.keys(r.votes||{}):[],
   // Everyone can follow the guesses. Keep correctness and points private until reveal.
   result:r.phase==='guess'
    ?{...r.result,guesses:r.result.guesses.map(({id,name,choice})=>({id,name,choice}))}
    :r.result||null,
   guessOptions:r.phase==='guess'||r.phase==='result'?r.guessOptions:undefined,
   guessed:!!r.guessed?.includes(p.id),categories:Object.keys(words)
  });
 }
}
function beginVote(r){
 if(!['question','decision','discussion'].includes(r.phase))return;
 clearTimeout(r.timer);r.timer=undefined;r.phase='vote';r.deadline=null;send(r);
}
function finishQuestions(r){
 if(r.phase!=='question'||r.index!==r.questions.length-1)return;
 clearTimeout(r.timer);r.timer=undefined;r.phase='decision';r.deadline=null;send(r);
}
function advance(r){
 if(r.phase!=='question')return;
 clearTimeout(r.timer);r.timer=undefined;
 if(r.index>=r.questions.length-1){finishQuestions(r);return;}
 r.index++;
 r.deadline=Date.now()+r.seconds*1000;
 // Earlier questions are advanced by the host as before; after the final
 // question, stop at the decision screen rather than starting a vote.
 if(r.index===r.questions.length-1){
  r.timer=setTimeout(()=>finishQuestions(r),r.seconds*1000);
 }
 send(r);
}
function beginDiscussion(r){
 if(r.phase!=='decision')return;
 clearTimeout(r.timer);r.phase='discussion';r.deadline=Date.now()+DISCUSSION_MS;
 r.timer=setTimeout(()=>{if(r.phase==='discussion')beginVote(r);},DISCUSSION_MS);
 send(r);
}
function reveal(r){
 if(r.phase!=='guess')return;
 clearTimeout(r.timer);r.timer=undefined;
 for(const g of r.result.guesses){const p=r.players.find(p=>p.id===g.id);if(p)p.score+=g.points;}
 for(const p of r.players.filter(p=>r.out.includes(p.id)&&!r.guessed.includes(p.id)))r.result.guesses.push({id:p.id,name:p.name,choice:null,correct:false,points:0});
 r.deadline=null;r.phase='result';
}
function finish(r){
 if(r.phase!=='vote')return;
 r.phase='voteReveal';r.guessed=[];
 const pool=[...new Set(words[r.category].split('،'))].filter(w=>w!==r.word);
 r.guessOptions=[r.word];
 while(r.guessOptions.length<10&&pool.length)r.guessOptions.push(pool.splice(randomIndex(pool.length),1)[0]);
 for(let i=r.guessOptions.length-1;i>0;i--){const j=randomIndex(i+1);[r.guessOptions[i],r.guessOptions[j]]=[r.guessOptions[j],r.guessOptions[i]];}
 let counts=Object.create(null);
 Object.values(r.votes).forEach(id=>counts[id]=(counts[id]||0)+1);
 const max=Math.max(0,...Object.values(counts)),top=Object.keys(counts).filter(id=>counts[id]===max);
 for(const p of r.players){
  if(!r.out.includes(p.id)&&r.out.includes(r.votes[p.id]))p.score++;
  if(r.out.includes(p.id)&&!top.includes(p.id))p.score+=2;
 }
 r.result={outs:r.players.filter(p=>r.out.includes(p.id)).map(p=>p.name),counts,top,outIds:r.players.filter(p=>r.out.includes(p.id)).map(p=>p.id),guesses:[]};
 r.revealAt=Date.now();r.deadline=r.revealAt+15800;
 r.timer=setTimeout(()=>{if(r.phase!=='voteReveal')return;r.phase='guess';r.deadline=Date.now()+60000;r.timer=setTimeout(()=>{reveal(r);send(r)},60000);send(r)},15800);send(r);
}
function removePlayer(r,p){
 clearTimeout(p.disconnectTimer);
 if(p===r.controller){
  for(const x of r.players){clearTimeout(x.disconnectTimer);if(x.socketId)io.to(x.socketId).emit('roomClosed');}
  clearTimeout(r.timer);rooms.delete(r.code);r.controller=null;r.players=[];return;
 }
 r.players=r.players.filter(x=>x!==p);
 if(!r.players.length&&!r.controller){clearTimeout(r.timer);rooms.delete(r.code);return;}
 if(r.host===p.id)r.host=(r.players.find(x=>x.socketId)||r.players[0]).id;
 if(activePhases.includes(r.phase)&&(r.players.length<3||!r.players.some(x=>r.out.includes(x.id)))){
  resetRound(r);
  for(const x of r.players)if(x.socketId)io.to(x.socketId).emit('notice','رجعنا اللوبي لأن لاعب طلع نهائياً من الجولة. نقاط الجولات السابقة محفوظة.');
  send(r);return;
 }
 if(r.phase==='vote'){
  delete r.votes[p.id];
  for(const id of Object.keys(r.votes))if(r.votes[id]===p.id)delete r.votes[id];
  if(r.players.every(x=>r.votes[x.id])){finish(r);return;}
 }
 if(r.phase==='guess'&&r.players.filter(x=>r.out.includes(x.id)).every(x=>r.guessed.includes(x.id)))reveal(r);
 send(r);
}
io.on('connection',s=>{
 let r,player;
 const addr=ip(s.request);
 const current=()=>!!(r&&player&&player.socketId===s.id&&(r.players.includes(player)||r.controller===player));
 if(limited('connect:'+addr,100)){s.disconnect(true);return;}
 s.use(([event],next)=>{
  if(limited('event:'+s.id,180))return next(new Error('Too many requests'));
  next();
 });
 s.on('error',()=>{});
 s.on('join',(payload,cb)=>{
  if(typeof cb!=='function')return;
  if(limited('join:'+addr,30))return cb('محاولات كثيرة، حاول بعد دقيقة');
  if(!payload||typeof payload!=='object'||Array.isArray(payload))return cb('طلب غير صالح');
  let {name,code,avatar,create}=payload;
  const tv=payload.tv===true&&create===true;
  if(tv)name="TV Host";
  if(typeof name!=='string'||(code!==undefined&&typeof code!=='string'))return cb('طلب غير صالح');
  name=cleanName(name);
  if(!name)return cb('اكتب اسمك');
  if(current())return cb('أنت داخل غرفة');
  code=String(code||'').trim().toUpperCase();
  if(code&&!/^[A-Z0-9]{3,12}$/.test(code))return cb('الكود لازم يكون من 3 إلى 12 حرف إنجليزي أو رقم');
  if(create===true||(create===undefined&&!code)){
   if(rooms.size>=500||limited('create:'+addr,10))return cb('عدد الغرف كبير، حاول لاحقاً');
   if(code&&rooms.has(code))return cb('الكود محجوز، اختار كود ثاني');
   if(!code){do{code=crypto.randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code)||code.length<3);}
   r={code,host:null,players:[],phase:'lobby'};rooms.set(code,r);
  }else{
   if(!code)return cb('اكتب كود الغرفة');
   r=rooms.get(code);
   if(!r||r.phase!=='lobby'||r.players.length>=20){r=null;return cb('الغرفة غير متاحة');}
  }
  player={id:crypto.randomBytes(16).toString('hex'),socketId:s.id,token:newToken(),name,avatar:Array.from({length:12},(_,i)=>'bot'+i).includes(avatar)?avatar:'bot0',score:0};
  if(tv){player.tv=true;r.controller=player;}else r.players.push(player);if(!r.host)r.host=player.id;
  cb(null,{code:r.code,token:player.token});send(r);
 });
 s.on('resume',(payload,cb)=>{
  if(typeof cb!=='function')return;
  if(limited('resume:'+addr,60))return cb('محاولات كثيرة، حاول بعد دقيقة',{retry:true});
  if(!payload||typeof payload.code!=='string'||typeof payload.token!=='string'||! /^[A-Z0-9]{3,12}$/.test(payload.code)||! /^[a-f0-9]{64}$/.test(payload.token))return cb('انتهت جلسة اللعب',{expired:true});
  const room=rooms.get(payload.code),p=room&&[...room.players,...(room.controller?[room.controller]:[])].find(x=>x.token===payload.token);
  if(!p)return cb('انتهت جلسة اللعب، ادخل الغرفة مرة ثانية',{expired:true});
  if(current()&&player!==p)return cb('أنت داخل غرفة ثانية',{expired:true});
  const previousSocket=p.socketId;
  clearTimeout(p.disconnectTimer);p.disconnectTimer=undefined;
  r=room;player=p;p.socketId=s.id;
  if(previousSocket&&previousSocket!==s.id){
   const old=io.sockets?.sockets?.get(previousSocket);
   if(old){old.emit('sessionReplaced');old.disconnect(true);}
  }
  cb(null,{code:r.code,token:p.token});send(r);
 });
 s.on('rename',(value,cb)=>{
  if(typeof cb!=='function')return;
  if(!current()||player.tv||!['lobby','result'].includes(r.phase))return cb('تقدر تغير اسمك قبل بداية الجولة فقط');
  if(limited('rename:'+player.id,20))return cb('محاولات كثيرة، حاول بعد دقيقة');
  const name=cleanName(value);if(!name)return cb('اكتب اسم صحيح');
  player.name=name;cb(null);send(r);
 });
 s.on('cancelRound',cb=>{
  if(typeof cb!=='function')return;
  if(!current()||r.host!==player.id||![...activePhases,'result'].includes(r.phase))return cb('هالخيار لصاحب الغرفة أثناء الجولة أو بعد النتيجة');
  if(limited('cancel:'+player.id,12))return cb('محاولات كثيرة، حاول بعد دقيقة');
  resetRound(r);cb(null);send(r);
 });
 s.on('start',o=>{
  if(!current()||r.host!==player.id||!['lobby','result'].includes(r.phase))return;
  if(r.players.length<3){s.emit('notice','لازم 3 لاعبين على الأقل');return;}
  if(!o||typeof o!=='object'||Array.isArray(o)||limited('start:'+player.id,12))return;
  r.category=typeof o.category==='string'&&Object.hasOwn(words,o.category)?o.category:pick(Object.keys(words));
  r.word=pick(words[r.category].split('،'));r.hard=false;r.roundId=crypto.randomUUID();
  const seconds=Number(typeof o.seconds==='string'||typeof o.seconds==='number'?o.seconds:0);
  r.seconds=[15,30,60].includes(seconds)?seconds:30;
  const ids=r.players.map(p=>p.id),pool=[...ids];r.out=[];
  for(let i=0;i<Math.min((o.out===2||o.out==='2')?2:1,ids.length-2);i++)r.out.push(pool.splice(randomIndex(pool.length),1)[0]);
  r.scoreBeforeRound=new Map(r.players.map(p=>[p.id,p.score]));
  r.questions=[];r.pairs=[];r.guessed=[];
  const cycles=Number(typeof o.cycles==='string'||typeof o.cycles==='number'?o.cycles:0);
  const total=[10,15,20,25,30].includes(cycles)?cycles:10;
  for(let j=0;j<total;j++){
   let i=j%ids.length,k=Math.floor(j/ids.length),b=(i+1+k%(ids.length-1))%ids.length;
   r.questions.push([r.players[i].name,r.players[b].name]);r.pairs.push([ids[i],ids[b]]);
  }
  r.votes=Object.create(null);r.result=null;r.phase='question';r.index=-1;advance(r);
 });
 s.on('next',()=>{
  if(current()&&r.host===player.id&&r.phase==='question'&&!limited('next:'+player.id,60))advance(r);
 });
 s.on('startVote',cb=>{
  if(typeof cb!=='function')return;
  if(!current()||r.host!==player.id||!['question','decision','discussion'].includes(r.phase))return cb('هالخيار لصاحب الغرفة');
  if(limited('startVote:'+player.id,12))return cb('محاولات كثيرة، حاول بعد دقيقة');
  cb(null);beginVote(r);
 });
 s.on('extendDiscussion',cb=>{
  if(typeof cb!=='function')return;
  if(!current()||r.host!==player.id||r.phase!=='decision')return cb('هالخيار لصاحب الغرفة بعد انتهاء الأسئلة');
  if(limited('extendDiscussion:'+player.id,12))return cb('محاولات كثيرة، حاول بعد دقيقة');
  cb(null);beginDiscussion(r);
 });
 s.on('vote',id=>{
  if(!current()||player.tv||r.phase!=='vote'||r.votes[player.id]||id===player.id||!r.players.some(p=>p.id===id))return;
  r.votes[player.id]=id;
  if(r.players.every(p=>r.votes[p.id]))finish(r);else send(r);
 });
 s.on('guess',g=>{
  if(!current()||r.phase!=='guess'||!r.out.includes(player.id)||r.guessed.includes(player.id)||!r.guessOptions.includes(g)||Date.now()>=r.deadline)return;
  r.guessed.push(player.id);const correct=g===r.word;
  r.result.guesses.push({id:player.id,name:player.name,choice:g,correct,points:correct?2:0});
  if(r.players.filter(p=>r.out.includes(p.id)).every(p=>r.guessed.includes(p.id)))reveal(r);
  send(r);
 });
 s.on('leave',cb=>{
  if(typeof cb!=='function')return;
  if(!current())return cb('أنت مو داخل غرفة');
  const room=r,p=player;r=null;player=null;p.socketId=null;removePlayer(room,p);cb(null);
 });
 s.on('disconnect',()=>{
  if(!current())return;
  const room=r,p=player;p.socketId=null;
  clearTimeout(p.disconnectTimer);
  p.disconnectTimer=setTimeout(()=>{if(!p.socketId&&(room.players.includes(p)||room.controller===p))removePlayer(room,p)},RECONNECT_MS);
  p.disconnectTimer?.unref?.();send(room);
 });
});
const topRooms=new Map();io.on('connection',sock=>{let display=null,host=null;sock.on('t10:create',async (clientOrigin,cb)=>{if(typeof clientOrigin==='function'){cb=clientOrigin;clientOrigin=null}if(typeof cb!=='function')return;if(display)topRooms.delete(display);if(topRooms.size>=1000)return cb({ok:false});const token=crypto.randomBytes(24).toString('hex');const r={tv:sock.id,host:null,state:null,created:Date.now()};topRooms.set(token,r);display=token;try{const headers=sock.handshake.headers;const fallback=(process.env.RENDER?'https:':'http:')+'//'+headers.host;const u=new URL(clientOrigin||headers.origin||fallback);if(!['http:','https:'].includes(u.protocol)||u.host!==headers.host)throw Error('Invalid public origin');const url=u.origin+'/top10?host='+token;cb({ok:true,url,qr:await QR.toDataURL(url)})}catch(err){console.error('TOP10 room creation:',err.message);topRooms.delete(token);cb({ok:false})}});sock.on('t10:join',(token,cb)=>{if(typeof cb!=='function')return;const r=topRooms.get(token);if(!r||r.host&&r.host!==sock.id)return cb({ok:false});r.host=sock.id;host=token;cb({ok:true});io.to(r.tv).emit('t10:ready');if(r.state)sock.emit('t10:state',r.state)});sock.on('t10:state',s=>{const r=topRooms.get(display);if(!r||r.tv!==sock.id||!s||typeof s!=='object')return;r.state=s;if(r.host)io.to(r.host).emit('t10:state',s)});sock.on('t10:action',a=>{const r=topRooms.get(host);if(r&&r.host===sock.id&&a&&typeof a.type==='string')io.to(r.tv).emit('t10:action',a)});sock.on('disconnect',()=>{const r=topRooms.get(host);if(r&&r.host===sock.id)r.host=null;const d=topRooms.get(display);if(d&&d.tv===sock.id)topRooms.delete(display)})});setInterval(()=>{for(const [k,r] of topRooms)if(Date.now()-r.created>86400000)topRooms.delete(k)},60000).unref();
app.get('/qr',(req,res)=>{if(limited('qr:'+ip(req),60))return res.sendStatus(429);let url=req.query.url;if(typeof url!=='string'||url.length>300)return res.sendStatus(400);try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.host!==req.headers.host||u.pathname!=='/'||! /^[A-Z0-9]{3,12}$/.test(u.searchParams.get('room')||''))return res.sendStatus(400)}catch{return res.sendStatus(400)};QR.toDataURL(url).then(x=>{res.type('png').send(Buffer.from(x.split(',')[1],'base64'))}).catch(()=>res.sendStatus(400))});server.listen(process.env.PORT||3000,'0.0.0.0');
