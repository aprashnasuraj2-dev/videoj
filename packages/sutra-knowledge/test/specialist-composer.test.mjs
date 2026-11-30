import test from 'node:test';
import assert from 'node:assert/strict';
import {composeSpecialistTeam,selectSpecialistRoutes} from '../specialist-composer.js';

const roster=()=>[
 {id:'lead',role:'Frame the reviewed objective',specialties:['frame','method']},
 {id:'evidence',role:'Inspect evidence sufficiency',specialties:['evidence']},
 {id:'numbers',role:'Audit quantitative assumptions',specialties:['quantitative']},
 {id:'causal',role:'Audit causal identification assumptions',specialties:['causal']},
 {id:'critic',role:'Challenge candidate conclusions',specialties:['challenge']},
 {id:'synth',role:'Reconcile reviewed artifacts',specialties:['synthesize']}
];

test('reviewed needs dynamically compose the smallest bounded specialist team',()=>{
 const plan=composeSpecialistTeam({objective:'Assess a measured causal claim.',requirements:['evidence','causal'],roster:roster(),maxParticipants:6});
 assert.deepEqual(plan.team.map(x=>x.id),['causal','critic','evidence','lead','synth']);
 assert.equal(plan.team.some(x=>x.id==='numbers'),false);
 assert.equal(plan.decisionAuthority,'NONE');
 const dependencies=plan.tasks.find(x=>x.id==='challenge').dependsOn;
 assert.ok(Object.isFrozen(dependencies),'challenge dependency contract must remain immutable');
 assert.deepEqual([...dependencies].sort(),plan.tasks.filter(x=>x.kind==='specialist_analysis').map(x=>x.id).sort());
 assert.ok(plan.tasks.find(x=>x.id==='synthesis').dependsOn.includes('challenge'));
});

test('different reviewed objective needs produce a different team without model-selected routing',()=>{
 const causal=composeSpecialistTeam({objective:'Review causal applicability.',requirements:['causal'],roster:roster()});
 const quantitative=composeSpecialistTeam({objective:'Review quantitative measurement.',requirements:['quantitative'],roster:roster()});
 assert.notDeepEqual(causal.team.map(x=>x.id),quantitative.team.map(x=>x.id));
 assert.ok(causal.team.some(x=>x.id==='causal'));assert.equal(causal.team.some(x=>x.id==='numbers'),false);
 assert.ok(quantitative.team.some(x=>x.id==='numbers'));assert.equal(quantitative.team.some(x=>x.id==='causal'),false);
});

test('composition fails closed when approved roster cannot cover framing, challenge, synthesis or requested needs',()=>{
 assert.throws(()=>composeSpecialistTeam({objective:'Need causal review.',requirements:['causal'],roster:roster().filter(x=>x.id!=='critic')}),e=>e.code==='COVERAGE');
 assert.throws(()=>composeSpecialistTeam({objective:'Need evidence.',requirements:['evidence'],roster:roster(),maxParticipants:3}),e=>e.code==='COVERAGE');
 assert.throws(()=>composeSpecialistTeam({objective:'Unknown need.',requirements:['web_search'],roster:roster()}),e=>e.code==='NEEDS');
});

test('selected routes preserve exact host-approved route objects and do not serialize route authority into plan',()=>{
 const plan=composeSpecialistTeam({objective:'Review evidence and method.',requirements:['evidence','method'],roster:roster()});
 const secret=Symbol('opaque-handle'),routes=roster().map(r=>({id:r.id,role:r.role,handle:{opaque:secret},model:'approved-model'}));
 const selected=selectSpecialistRoutes(plan,routes);
 assert.equal(selected.length,plan.team.length);
 for(const route of selected)assert.equal(routes.includes(route),true);
 assert.equal(JSON.stringify(plan).includes('opaque'),false);
 assert.equal(JSON.stringify(plan).includes('approved-model'),false);
 assert.equal(Reflect.ownKeys(plan.sharedArtifactContract).includes('handle'),false);
});

test('stable minimum cover is deterministic under roster ordering and overlapping specialists',()=>{
 const a=roster();a.push({id:'combined',role:'Evidence and causal reviewer',specialties:['evidence','causal']});
 const p1=composeSpecialistTeam({objective:'Joint review.',requirements:['evidence','causal'],roster:a});
 const p2=composeSpecialistTeam({objective:'Joint review.',requirements:['causal','evidence'],roster:[...a].reverse()});
 assert.deepEqual(p1.team.map(x=>x.id),p2.team.map(x=>x.id));
 assert.ok(p1.team.some(x=>x.id==='combined'));
 assert.equal(p1.team.filter(x=>['evidence','causal'].includes(x.id)).length,0);
});
