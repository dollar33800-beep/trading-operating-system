import fs from 'fs';
const t=fs.readFileSync('supabase/functions/tos-ai-trader/index.ts','utf8');
const b=fs.readFileSync('supabase/functions/tos-backtest/brain.ts','utf8');
const norm=s=>s.replace(/\s+$/gm,'').trim();
const live=norm(t.slice(t.indexOf('const Brain=(()=>{'),t.indexOf('/* ================= shared account engine')));
const copy=norm(b.slice(b.indexOf('export const Brain=(()=>{')).replace('export const Brain','const Brain'));
if(live!==copy){console.error('FAIL: Brain copies differ');process.exit(1);}
console.log('PASS: Brain in tos-backtest is identical to the live copy ('+live.length+' chars)');
