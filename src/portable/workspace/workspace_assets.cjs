"use strict";

const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function asset(type, extension, body) {
 const digest=createHash('sha384').update(body).digest('base64');
 const version=createHash('sha256').update(body).digest('hex').slice(0,24);
 return Object.freeze({type,body,digest,integrity:'sha384-'+digest,path:'/_academiq/'+version+extension});
}

const read=name=>readFileSync(join(__dirname,name),'utf8');
const script=asset('text/javascript; charset=utf-8','.js',
 read('preact-10.28.4.umd.js').replace(/^\/\/# sourceMappingURL=.*$/m,'')+'\n'+read('workspace_client.js'));
const style=asset('text/css; charset=utf-8','.css',read('workspace.css')+'\n'+read('workspace_product.css'));
const assets=new Map([[script.path,script],[style.path,style]]);

module.exports={script,style,assets};
