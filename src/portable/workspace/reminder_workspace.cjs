"use strict";
// Explicit trusted v16, read-only loopback presentation. Host retains controller ownership.
const http=require('node:http');
const {renderReminderFallback}=require('./reminder_fallback_ui.cjs');
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const css='*{box-sizing:border-box}body{margin:0;background:#f7f7f5;color:#14191f;font:16px/1.5 system-ui,sans-serif}header{padding:16px 5vw;background:#184b39;color:white}main{max-width:900px;margin:auto;padding:24px;overflow-wrap:anywhere}article{background:white;border:1px solid #d5dcd4;border-radius:8px;padding:12px 18px;margin:12px 0}h2{font-size:1.2rem}nav{display:flex;flex-wrap:wrap;gap:16px;margin:20px 0}a{color:#18533c;text-underline-offset:3px}:focus-visible{outline:3px solid #1f4fd8;outline-offset:4px}.skip{position:absolute;left:8px;top:-60px;background:white;padding:8px}.skip:focus{top:4px}';
const page=body=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AcademIQ | In-app reminders</title><style>'+css+'</style></head><body><a class="skip" href="#main">Skip to content</a><header><strong>AcademIQ</strong> · Reminders</header><main id="main" tabindex="-1">'+body+'</main></body></html>';
const link=(offset,label)=>'<a href="/reminders'+(offset?'?offset='+offset:'')+'">'+label+'</a>';
function openReminderWorkspace(controller,{now=Date.now,pageSize=50}={}){
 if(!controller||typeof controller.current!=='function'||typeof controller.reminderFallback!=='function'||typeof now!=='function'||!Number.isInteger(pageSize)||pageSize<1||pageSize>100)throw Error('REMINDER_WORKSPACE_PROFILE');
 const epoch=controller.current()?.epoch;if(!Number.isSafeInteger(epoch)||epoch<1)throw Error('REMINDER_WORKSPACE_EPOCH');
 let origin=null;
 const send=(res,status,body,extra={})=>{res.writeHead(status,{...headers,...extra});res.end(page(body));};
 const server=http.createServer((req,res)=>{
  if(!origin||req.headers.host!==new URL(origin).host||req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'){send(res,403,'<h1>Forbidden</h1>');return;}
  if(req.method!=='GET'){send(res,405,'<h1>Read-only reminder workspace</h1>',{Allow:'GET'});return;}
  try{
   if(typeof req.url!=='string'||req.url.length>128||!req.url.startsWith('/')||req.url.startsWith('//'))throw Error('INVALID_ROUTE');
   const url=new URL(req.url,origin);if(url.origin!==origin||url.hash)throw Error('INVALID_ROUTE');
   if(url.pathname==='/'){if(url.search)throw Error('INVALID_ROUTE');send(res,303,'<p>'+link(0,'Open reminders')+'</p>',{Location:'/reminders'});return;}
   if(url.pathname!=='/reminders'){send(res,404,'<h1>Not found</h1>');return;}
   const args=[...url.searchParams];if(args.length>1||args.length===1&&(args[0][0]!=='offset'||!/^(0|[1-9][0-9]{0,3})$/.test(args[0][1])||Number(args[0][1])>1000))throw Error('INVALID_ROUTE');
   const offset=args.length?Number(args[0][1]):0;
   const view=renderReminderFallback(controller,epoch,now(),offset,pageSize);
   const nav='<nav aria-label="Reminder pages">'+link(0,'Refresh from first page')+(view.previousOffset===null?'':link(view.previousOffset,'Previous page'))+(view.nextOffset===null?'':link(view.nextOffset,'Next page'))+'</nav>';
   send(res,200,view.html+nav);
  }catch(e){
   if(e.message==='STALE_STORE_EPOCH'){send(res,409,'<h1>Reminder workspace changed</h1><p role="alert">The active workspace was replaced. Reopen the reminder workspace from the trusted host.</p>');return;}
   if(e.message==='INVALID_ROUTE'){send(res,400,'<h1>Invalid reminder page</h1><p>'+link(0,'Return to first page')+'</p>');return;}
   send(res,503,'<h1>Reminders unavailable</h1><p role="alert">The current reminder data could not be safely read.</p>');
  }
 });
 server.requestTimeout=10000;server.headersTimeout=5000;
 return Object.freeze({listen(){return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{origin='http://127.0.0.1:'+server.address().port;resolve(origin+'/reminders');});});},close(){return new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}});
}
module.exports={openReminderWorkspace};
