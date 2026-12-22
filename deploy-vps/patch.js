// Patches Evolution API v2.3.8 so WhatsApp phones draw interactive buttons and list menus.
//  1. unwrap the "view once" wrapper and add the business "biz/native_flow" node
//  2. send lists as native "single_select" (the stock list sender crashes in 2.3.8)
// Usage (see README / deploy.sh):  docker run --rm --entrypoint node -v "$PWD:/out" IMAGE /out/patch.js
const fs = require('fs');
const SRC = '/evolution/dist/main.js';
let s = fs.readFileSync(SRC, 'utf8');
const edits = [
  ["if((0,R.isJidGroup)(e)&&(l.useCachedGroupMetadata=!0),a&&(l.ephemeralExpiration=a),r&&(l.messageId=r),t.viewOnceMessage){let u=(0,R.generateWAMessageFromContent)(e,t,{timestamp:new Date,userJid:this.instance.wuid,messageId:r,quoted:n}),m=await this.client.relayMessage(e,t,{messageId:r});u.key={id:m,remoteJid:e,participant:(0,R.isPnUser)(e)?e:void 0,fromMe:!0};for(let[d,h]of Object.entries(u))(!h||((0,X.isArray)(h)&&h.length)===0)&&delete u[d];return u}",
   "(0,R.isJidGroup)(e)&&(l.useCachedGroupMetadata=!0),a&&(l.ephemeralExpiration=a),r&&(l.messageId=r);let w=t.viewOnceMessage?.message?.interactiveMessage;if(w&&(t={interactiveMessage:w}),t.viewOnceMessage||w){let u=(0,R.generateWAMessageFromContent)(e,t,{timestamp:new Date,userJid:this.instance.wuid,messageId:r,quoted:n}),m=await this.client.relayMessage(e,t,{messageId:r,...w&&{additionalNodes:[{tag:\"biz\",attrs:{},content:[{tag:\"interactive\",attrs:{type:\"native_flow\",v:\"1\"},content:[{tag:\"native_flow\",attrs:{v:\"9\",name:\"mixed\"}}]}]}]}});u.key={id:m,remoteJid:e,participant:(0,R.isPnUser)(e)?e:void 0,fromMe:!0};for(let[d,h]of Object.entries(u))(!h||((0,X.isArray)(h)&&h.length)===0)&&delete u[d];return u}"],
  ["async listMessage(e){return await this.sendMessageWithTyping(e.number,{listMessage:{title:e.title,description:e.description,buttonText:e?.buttonText,footerText:e?.footerText,sections:e.sections,listType:2}},",
   "async listMessage(e){return await this.sendMessageWithTyping(e.number,{viewOnceMessage:{message:{interactiveMessage:{body:{text:\"*\"+e.title+\"*\\n\\n\"+e.description+\"\\n\"},footer:{text:e?.footerText},nativeFlowMessage:{buttons:[{name:\"single_select\",buttonParamsJson:JSON.stringify({title:e?.buttonText||\"Choose\",sections:e.sections.map(i=>({title:i.title,rows:i.rows.map(n=>({title:n.title,description:n.description||\"\",id:n.rowId}))}))})}],messageParamsJson:JSON.stringify({from:\"api\",templateId:(0,oo.v4)()})}}}}},"],
];
for (const [from, to] of edits) {
  if (s.split(from).length !== 2) { console.error('PATCH FAILED: expected snippet not found exactly once. Wrong Evolution version? (need v2.3.8)'); process.exit(1); }
  s = s.replace(from, () => to);
}
fs.writeFileSync('/out/main.js', s);
console.log('patched ->', '/out/main.js');
