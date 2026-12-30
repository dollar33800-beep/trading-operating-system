/* Safety checks: the research lab must stay separate from live trading. Run: node tests/backtest_safety.mjs */
import fs from 'fs';import assert from 'assert';
const dir='supabase/functions/tos-backtest/',files=fs.readdirSync(dir).filter(f=>f.endsWith('.ts'));let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;console.log('PASS',m);};
const src=files.map(f=>fs.readFileSync(dir+f,'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');   /* comments may name files; code may not */
const tables=[...src.matchAll(/\.from\(\s*['"]([a-z_]+)['"]/g)].map(m=>m[1]);const allowed=new Set(['market_candles','bt_runs','bt_run_signals','bi_admins']);
ok(tables.length>0&&tables.every(t=>allowed.has(t)),'only touches '+[...new Set(tables)].join(', '));
for(const bad of ['tos_ai_state','filter_signals','ai_memories','ai_secrets','strategy_active_overrides','strategy_versions','tos-ai-trader','ruoxi-optimizer'])ok(!src.includes(bad),'does not reference live component: '+bad);
const rpcs=[...src.matchAll(/\.rpc\(\s*['"]([a-z_]+)['"]/g)].map(m=>m[1]);ok(rpcs.every(r=>['candle_series','candle_audit'].includes(r)),'only calls read-only candle RPCs: '+[...new Set(rpcs)].join(', '));
ok(!/\.from\(['"]bi_admins['"]\)\.(insert|update|upsert|delete)/.test(src),'never writes bi_admins');
const live=fs.readFileSync('supabase/functions/tos-ai-trader/index.ts','utf8');ok(!live.includes('tos-backtest')&&!live.includes('bt_runs')&&!live.includes('bt_run_signals'),'live trader has no dependency on the backtest tables or function');
ok(!/Math\.random|generateStrategy|createStrategy|autoStrategy/.test(src),'no random or auto-generated strategies in the lab');
console.log('\nALL '+n+' SAFETY CHECKS PASSED');
