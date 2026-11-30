import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('pivot homepage is mounted in canonical entry and routes to existing tools',()=>{
 const entry=read('../src/main.js'),home=read('../src/pivot-home.js'),views=read('../src/event-horizon/workspace.js'),orbit=read('../src/orbit.js');
 assert.match(entry,/mountPivotHome\(document\.getElementById\('sutra-orbit'\)\)/);
 assert.match(home,/Explore, challenge and solve what matters/);
 assert.match(home,/Intelligence belongs to everyone\. Capabilities belong to the open web\./);
 assert.match(home,/not a live execution trace/);
 assert.match(home,/root\.hidden/);
 const routes=[...home.matchAll(/id:'([a-z]+)',name:'[^']+',detail:'[^']+',view:'([^']+)',target:'([^']+)'/g)];
 assert.equal(routes.length,6);
 assert.equal(new Set(routes.map(r=>r[1])).size,6);
 for(const [,id,view,target] of routes){assert.ok(views.includes("id:'"+view+"'"),id+' missing view');assert.ok(views.includes("panelId:'"+target+"'"),id+' missing target');}
 assert.match(orbit,/orb-explore/);
 assert.doesNotMatch(home,/\bfetch\s*\(|XMLHttpRequest|localStorage|eval\s*\(/);
});
test('pivot layout includes bounded responsive and keyboard focus styling',()=>{
 const css=read('../src/pivot-home.css');
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/@media\(max-width:360px\)/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/minmax\(0,1fr\)/);
});
