"use strict";
// Windows-only explicit console detachment in a separately owned target job. No shell, unref, breakaway or detached default.
function ownedSpawnOptions(cwd,env,consoleDetached=false,platform=process.platform){
 if(typeof consoleDetached!=='boolean'||consoleDetached&&platform!=='win32')throw Error('ANE_PROCESS_PROFILE');
 return {cwd,env,stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false,detached:consoleDetached};
}
module.exports={ownedSpawnOptions};
