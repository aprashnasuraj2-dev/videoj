import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {classifyChangedFiles,metricFreshness} from './impact.mjs';
const map=JSON.parse(fs.readFileSync(new URL('../verification-map.json',import.meta.url)));
test('comparison change invalidates grounding, journey, browser and performance evidence',()=>{
 const r=classifyChangedFiles(['apps/sutra/src/comparison.js'],map);
 for(const id of ['grounding-evaluation','critical-journey','browser-matrix','performance-profile'])assert.ok(r.affectedSuites.includes(id),id);
 for(const metric of ['engineering_baseline','hero_journey','desktop_browser_matrix','lab_performance'])assert.ok(r.invalidatedMetrics.includes(metric),metric);
 assert.deepEqual(r.unmapped,[]);
});
test('provider change requires cost, security and critical journey verification',()=>{
 const r=classifyChangedFiles(['apps/sutra/src/provider-run.js'],map);
 for(const id of ['provider-cost','security-boundary','critical-journey'])assert.ok(r.affectedSuites.includes(id));
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA learner shell'));
});
test('peer runtime change carries independent consumer and security checks',()=>{
 const r=classifyChangedFiles(['packages/sutra-runtime/index.js'],map);
 for(const workflow of ['Validate SUTRA neutral consumer','Validate SUTRA learner shell','Validate SUTRA browser compatibility matrix'])assert.ok(r.requiredWorkflows.includes(workflow));
});
test('ordinary SUTRA documentation does not invalidate product metrics',()=>{
 const r=classifyChangedFiles(['docs/sutra/PROGRESS.md'],map);assert.deepEqual(r.affectedSuites,[]);assert.deepEqual(r.unmapped,[]);
});
test('new managed product areas fail classification until explicitly mapped',()=>{
 const r=classifyChangedFiles(['packages/sutra-new-boundary/index.js'],map);assert.deepEqual(r.unmapped,['packages/sutra-new-boundary/index.js']);
});
test('unsafe and ambiguous paths are rejected',()=>{
 for(const path of ['../secret','/absolute','apps\\sutra\\x.js'])assert.throws(()=>classifyChangedFiles([path],map));
});
test('metric freshness is revision-aware and does not erase historical values',()=>{
 const metric={id:'m',sourceRevision:'a'.repeat(40),invalidatedBy:['grounding-evaluation']};
 assert.equal(metricFreshness(metric,['grounding-evaluation']).status,'stale');
 assert.equal(metricFreshness(metric,['browser-matrix']).status,'current');
 assert.equal(metric.sourceRevision,'a'.repeat(40));
});

test('guide fixtures and executable tests are explicitly classified while markdown remains documentation-only',()=>{
 const guide=classifyChangedFiles(['apps/sutra/public/guides/example.html'],map);
 assert.ok(guide.affectedSuites.includes('grounding-evaluation'));assert.ok(guide.affectedSuites.includes('publication-integrity'));assert.deepEqual(guide.unmapped,[]);
 const tests=classifyChangedFiles(['apps/sutra/test/hero-browser.cjs'],map);
 assert.deepEqual(tests.unmapped,[]);assert.ok(tests.affectedSuites.includes('verification-tests'));
 const docs=classifyChangedFiles(['apps/sutra/README.md'],map);assert.deepEqual(docs.unmapped,[]);
});

test('expensive browser/evaluation workflows do not use catch-all app or package triggers',()=>{
 const matrix=fs.readFileSync(new URL('../../../.github/workflows/sutra-browser-matrix.yml',import.meta.url),'utf8');
 const evaluation=fs.readFileSync(new URL('../../../.github/workflows/sutra-evaluation.yml',import.meta.url),'utf8');
 assert.doesNotMatch(matrix,/apps\/sutra\/\*\*/);assert.doesNotMatch(matrix,/packages\/sutra-\*\/\*\*/);
 assert.match(matrix,/apps\/sutra\/src\/\*\*/);assert.match(matrix,/packages\/sutra-runtime\/\*\*/);
 assert.doesNotMatch(evaluation,/apps\/sutra\/\*\*/);assert.doesNotMatch(evaluation,/packages\/sutra-\*\/\*\*/);
 assert.match(evaluation,/apps\/sutra\/src\/comparison\.js/);assert.match(evaluation,/tools\/sutra-evaluation\/\*\*/);
});

test('provider measurement tooling is mapped to provider-cost revalidation rather than treated as orphan code',()=>{
 const r=classifyChangedFiles(['tools/sutra-provider-measurement/report.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('provider-cost'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA provider measurement gate'));assert.ok(r.invalidatedMetrics.includes('provider_cost'));
});
test('self-hosted resource measurement is mapped to the same cost evidence family without pretending it is provider pricing',()=>{
 const r=classifyChangedFiles(['tools/sutra-local-measurement/report.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('provider-cost'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA provider measurement gate'));assert.ok(r.invalidatedMetrics.includes('provider_cost'));
});

test('specialized expensive workflows gate jobs on revision-bound metric freshness for long-lived PRs',()=>{
 const matrix=fs.readFileSync(new URL('../../../.github/workflows/sutra-browser-matrix.yml',import.meta.url),'utf8');
 const evaluation=fs.readFileSync(new URL('../../../.github/workflows/sutra-evaluation.yml',import.meta.url),'utf8');
 assert.match(matrix,/desktop_browser_matrix/);assert.match(matrix,/needs: freshness/);assert.match(matrix,/run_matrix/);assert.match(matrix,/workflow_dispatch/);
 assert.match(evaluation,/engineering_baseline/);assert.match(evaluation,/needs: freshness/);assert.match(evaluation,/run_evaluation/);assert.match(evaluation,/workflow_dispatch/);
 for(const text of [matrix,evaluation]){assert.match(text,/fetch-depth: 0/);assert.match(text,/github\.event\.pull_request\.head\.sha/);assert.match(text,/impact\.mjs --metrics/);}
});

test('user-study readiness tooling is explicitly mapped without inventing a participant metric',()=>{
 const r=classifyChangedFiles(['tools/sutra-user-study/study.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('user-study-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA user-study scoring gate'));assert.deepEqual(r.invalidatedMetrics,[]);
});

test('outside-builder readiness tooling is explicitly mapped without inventing adoption evidence',()=>{
 const r=classifyChangedFiles(['tools/sutra-builder-trial/trial.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('builder-trial-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA outside-builder trial gate'));assert.deepEqual(r.invalidatedMetrics,[]);
});

test('physical-device readiness tooling is mapped without turning emulation into physical evidence',()=>{
 const r=classifyChangedFiles(['tools/sutra-device-check/device.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('physical-device-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA physical-device evidence gate'));assert.deepEqual(r.invalidatedMetrics,[]);
});

test('real-content intake tooling is mapped without converting rights declarations into verified rights',()=>{
 const r=classifyChangedFiles(['tools/sutra-content-intake/intake.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('content-intake-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA real-content intake gate'));assert.deepEqual(r.invalidatedMetrics,[]);
});

test('screen-reader readiness tooling is mapped without converting automated audits into human AT evidence',()=>{
 const r=classifyChangedFiles(['tools/sutra-screenreader-check/screenreader.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('screenreader-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA screen-reader evidence gate'));assert.deepEqual(r.invalidatedMetrics,[]);
});

test('release-candidate tooling is mapped without turning templates into release evidence',()=>{
 const r=classifyChangedFiles(['tools/sutra-release-candidate/release.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('release-candidate-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA release-candidate artifact gate'));assert.deepEqual(r.invalidatedMetrics,[]);
});

test('standalone runtime build configuration is explicitly mapped to browser, performance and publication evidence',()=>{
 const r=classifyChangedFiles(['apps/sutra/vite.runtime.config.js'],map);
 assert.deepEqual(r.unmapped,[]);
 for(const id of ['browser-matrix','performance-profile','publication-integrity'])assert.ok(r.affectedSuites.includes(id),id);
 for(const metric of ['desktop_browser_matrix','lab_performance','publication_inventory'])assert.ok(r.invalidatedMetrics.includes(metric),metric);
});

test('shared content profile changes invalidate every evidence family that depends on lesson bytes/context',()=>{
 const r=classifyChangedFiles(['packages/sutra-content-profile/index.js','apps/sutra/public/content/content-profile.json'],map);
 assert.deepEqual(r.unmapped,[]);
 for(const id of ['grounding-evaluation','critical-journey','browser-matrix','performance-profile','provider-cost','publication-integrity'])assert.ok(r.affectedSuites.includes(id),id);
 for(const metric of ['engineering_baseline','hero_journey','desktop_browser_matrix','lab_performance','provider_cost','publication_inventory'])assert.ok(r.invalidatedMetrics.includes(metric),metric);
});

test('published transcript byte changes invalidate semantic, browser, performance, cost and publication evidence',()=>{
 const r=classifyChangedFiles(['apps/sutra/public/transcripts/lesson.txt'],map);
 assert.deepEqual(r.unmapped,[]);
 for(const id of ['grounding-evaluation','critical-journey','browser-matrix','performance-profile','provider-cost','publication-integrity'])assert.ok(r.affectedSuites.includes(id),id);
 for(const metric of ['engineering_baseline','hero_journey','desktop_browser_matrix','lab_performance','provider_cost','publication_inventory'])assert.ok(r.invalidatedMetrics.includes(metric),metric);
});

test('reviewed-content pack compiler is mapped to every content-sensitive evidence family',()=>{
 const r=classifyChangedFiles(['tools/sutra-content-pack/pack.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('content-pack-readiness'));assert.ok(r.requiredWorkflows.includes('Validate SUTRA reviewed content pack compiler'));
 for(const metric of ['engineering_baseline','hero_journey','desktop_browser_matrix','lab_performance','provider_cost','publication_inventory'])assert.ok(r.invalidatedMetrics.includes(metric),metric);
});

test('local action implementation changes trigger both its standalone tests and learner verification',()=>{
 const r=classifyChangedFiles(['packages/sutra-actions/index.js'],map);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA learner shell'));
 const workflow=fs.readFileSync(new URL('../../../.github/workflows/sutra-shell.yml',import.meta.url),'utf8');
 assert.equal((workflow.match(/packages\/sutra-actions\/\*\*/g)||[]).length,2);
 assert.match(workflow,/packages\/sutra-actions\/test\/\*\.test\.mjs/);
});

test('HTML loading shell changes invalidate the first viewer, browser, performance and security evidence',()=>{
 const result=classifyChangedFiles(['apps/sutra/index.html'],map);
 for(const id of ['critical-journey','browser-matrix','performance-profile','security-boundary'])assert.ok(result.affectedSuites.includes(id),id);
 assert.deepEqual(result.unmapped,[]);
 assert.ok(result.requiredWorkflows.includes('Validate SUTRA learner shell'));
 assert.ok(result.requiredWorkflows.includes('Validate SUTRA browser compatibility matrix'));
});


test('v2 knowledge kernel and reference consumer require their own verification without invalidating unrelated legacy learner metrics',()=>{
 const r=classifyChangedFiles(['packages/sutra-knowledge/index.js','packages/sutra-knowledge/reference/verify.py','docs/sutra-v2/progress.json','docs/sutra-v2/roadmap.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.deepEqual(r.requiredWorkflows,['Validate SUTRA knowledge kernel']);assert.deepEqual(r.invalidatedMetrics,[]);
 const shared=classifyChangedFiles(['packages/sutra-consent/strict-json.js'],map);
 assert.ok(shared.affectedSuites.includes('v2-knowledge-verification'));assert.ok(shared.affectedSuites.includes('security-boundary'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/unknown-executable.mjs'],map).unmapped,['docs/sutra-v2/unknown-executable.mjs']);
});


test('v2 workspace and shared runtime require the v2 browser/kernel workflow',()=>{
 const r=classifyChangedFiles(['apps/sutra-v2/src/main.js'],map);assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(classifyChangedFiles(['packages/sutra-runtime/index.js'],map).requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
});


test('v2 integrated learner source changes require v2 verification as well as legacy checks',()=>{
 for(const file of ['packages/sutra-content-profile/index.js','packages/sutra-source-tools/index.js','apps/sutra/public/content/source-catalog.json','apps/sutra/public/transcripts/synthetic-timing.txt','apps/sutra/public/media/timing-fixture.mp4','apps/sutra/src/seek-policy.js']){
  const r=classifyChangedFiles([file],map);assert.deepEqual(r.unmapped,[]);assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'),file);
 }
});

test('v2 research register and protocol are explicitly classified without waiving unknown paths',()=>{
 const files=['docs/sutra-v2/evaluation/prior-art.json','docs/sutra-v2/evaluation/PRIOR_ART.md','docs/sutra-v2/evaluation/PROTOCOL.md'];
 for(const file of files){
  const r=classifyChangedFiles([file],map);
  assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
  assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
  assert.deepEqual(r.invalidatedMetrics,[]);
 }
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/evaluation/unknown.json'],map).unmapped,['docs/sutra-v2/evaluation/unknown.json']);
});


test('third-party v2 license artifacts are exact-mapped without waiving unknown evaluation files',()=>{const r=classifyChangedFiles(['docs/sutra-v2/evaluation/third-party/FinQA-LICENSE.txt'],map);assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);assert.deepEqual(r.invalidatedMetrics,[]);assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/evaluation/third-party/unknown.txt'],map).unmapped,['docs/sutra-v2/evaluation/third-party/unknown.txt']);});
test('historical combined validation paths stay classified while live verification resolves to canonical main workflows',()=>{
 const files=['docs/sutra-v2/validation/combined-v2-182.json','.github/workflows/sutra-v2-combined-v2-182.yml','.github/workflows/sutra-v2-workspace-browser.yml'];
 const r=classifyChangedFiles(files,map);assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);assert.deepEqual(r.requiredWorkflows,['Validate SUTRA knowledge kernel']);assert.deepEqual(r.invalidatedMetrics,[]);
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/validation/unknown.json'],map).unmapped,['docs/sutra-v2/validation/unknown.json']);
 const knowledgeUrl=new URL('../../../.github/workflows/sutra-v2-knowledge.yml',import.meta.url),workspaceUrl=new URL('../../../.github/workflows/sutra-v2-workspace-browser.yml',import.meta.url),combinedUrl=new URL('../../../.github/workflows/sutra-v2-combined-v2-182.yml',import.meta.url);
 assert.equal(fs.existsSync(combinedUrl),false);
 const knowledge=fs.readFileSync(knowledgeUrl,'utf8'),workspace=fs.readFileSync(workspaceUrl,'utf8');
 for(const live of [knowledge,workspace]){assert.match(live,/branches:\s*\['main'\]/);assert.doesNotMatch(live,/sutra\/v2-(?:knowledge-compiler|validation|parallel)/);}
 assert.match(knowledge,/name: Validate SUTRA knowledge kernel/);
});


test('common consent changes require the dedicated operator approval browser as well as kernel security verification',()=>{
 const r=classifyChangedFiles(['packages/sutra-consent/index.js'],map);
 assert.deepEqual(r.unmapped,[]);
 assert.ok(r.affectedSuites.includes('v2-knowledge-verification'));
 assert.ok(r.affectedSuites.includes('v2-operator-consent'));
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA operator model approval browser'));
 assert.ok(r.invalidatedMetrics.includes('security_boundary'));
 const workflow=fs.readFileSync(new URL('../../../.github/workflows/sutra-v2-operator-browser.yml',import.meta.url),'utf8');
 assert.match(workflow,/packages\/sutra-consent\/\*\*/);
});

test('validation snapshot workflows map to their live canonical verification suites',()=>{
 const operator=classifyChangedFiles(['.github/workflows/sutra-v2-operator-browser.yml'],map);
 assert.deepEqual(operator.unmapped,[]);
 assert.deepEqual(operator.affectedSuites,['v2-knowledge-verification','v2-operator-consent']);
 assert.deepEqual(operator.requiredWorkflows,['Validate SUTRA knowledge kernel','Validate SUTRA operator model approval browser']);
 const benchmark=classifyChangedFiles(['.github/workflows/sutra-v2-finqa-benchmark.yml','docs/sutra-v2/evaluation/third-party/FinQA-BENCHMARK-LICENSE.md'],map);
 assert.deepEqual(benchmark.unmapped,[]);
 assert.deepEqual(benchmark.affectedSuites,['v2-knowledge-verification']);
 assert.deepEqual(benchmark.requiredWorkflows,['Validate SUTRA knowledge kernel']);
});

test('autonomous research is explicitly mapped to its dedicated verification workflow',()=>{const r=classifyChangedFiles(['packages/sutra-research/research-supervisor.js','apps/sutra-v2/autonomous-research.mjs','.github/workflows/sutra-autonomous-research.yml'],map);assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('v2-autonomous-research'));assert.ok(r.requiredWorkflows.includes('SUTRA autonomous research'));});


test('release reconciliation inventory is exactly mapped and cannot exempt unknown JSON',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/release-integration-inventory.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.deepEqual(r.requiredWorkflows,['Validate SUTRA knowledge kernel']);assert.deepEqual(r.invalidatedMetrics,[]);
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/unknown-inventory.json'],map).unmapped,['docs/sutra-v2/unknown-inventory.json']);
});

test('dated ref snapshot is explicitly mapped without a wildcard JSON exception',()=>{assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/release-ref-snapshot-20261128.json'],map).unmapped,[]);assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/release-ref-snapshot-unreviewed.json'],map).unmapped,['docs/sutra-v2/release-ref-snapshot-unreviewed.json']);});

test('exact dated semantic and dependency receipts classified without broad waiver',()=>{const r=classifyChangedFiles(["docs/sutra-v2/deployment-baseline-recheck-20261128.json","docs/sutra-v2/evaluation/critical-semantic-execution-20261128.json","docs/sutra-v2/evaluation/dependency-inventory-20261128.json"],map);assert.deepEqual(r.unmapped,[]);assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/evaluation/unreviewed-receipt.json'],map).unmapped,['docs/sutra-v2/evaluation/unreviewed-receipt.json']);});

test('Event Horizon register is explicitly classified without allowing unknown JSON',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/event-horizon-register.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/event-horizon-unknown.json'],map).unmapped,['docs/sutra-v2/event-horizon-unknown.json']);
});

test('Phase 2 reconciliation requires knowledge verification without exempting unknown receipts',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/phase2-reconciliation.json'],map);
 assert.deepEqual(r.unmapped,[]);
 assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/phase2-unknown.json'],map).unmapped,['docs/sutra-v2/phase2-unknown.json']);
});

 test('checklist executable and test are explicitly mapped without waiving unknown tools',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/tools/checklist.mjs','docs/sutra-v2/tools/checklist.test.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/tools/unknown.mjs'],map).unmapped,['docs/sutra-v2/tools/unknown.mjs']);
});


test('Event Horizon migration inventory is exact-mapped without waiving adjacent JSON',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/event-horizon-migration-inventory.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/event-horizon-migration-inventory-unreviewed.json'],map).unmapped,['docs/sutra-v2/event-horizon-migration-inventory-unreviewed.json']);
});


test('evidence receipt ledger tools explicitly require knowledge verification',()=>{
 const r=classifyChangedFiles(["docs/sutra-v2/tools/evidence-delta.mjs","docs/sutra-v2/tools/evidence-delta.test.mjs","docs/sutra-v2/tools/verify-evidence-delta-ci.mjs"],map);assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/tools/unreviewed-ledger.mjs'],map).unmapped,['docs/sutra-v2/tools/unreviewed-ledger.mjs']);
});

test('retained OCR package metadata requires exact kernel verification',()=>{const r=classifyChangedFiles(['docs/sutra-v2/evaluation/ocr-npm-metadata.json'],map);assert.deepEqual(r.unmapped,[]);assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));});

test('Corrigible Knowledge publisher tooling is mapped to publication, security and v2 knowledge verification',()=>{
 const r=classifyChangedFiles(['tools/sutra-knowledge-publisher/check.mjs','tools/sutra-knowledge-publisher/check.test.mjs'],map);
 assert.deepEqual(r.unmapped,[]);
 for(const id of ['publication-integrity','security-boundary','v2-knowledge-verification'])assert.ok(r.affectedSuites.includes(id),id);
 for(const workflow of ['Validate SUTRA publisher starter','Validate SUTRA Open Kit candidate','Validate SUTRA Cloudflare ingress','Validate SUTRA knowledge kernel'])assert.ok(r.requiredWorkflows.includes(workflow),workflow);
});


test('conformance, reconciliation and dated public interop evidence are exact-mapped without waiving adjacent files',()=>{
 const files=['docs/sutra-v2/agentic-web-upstream.json','docs/sutra-v2/master-reconciliation.json','docs/sutra-v2/evidence/PUBLIC-INTEROP-2026-11-30.json'];
 const r=classifyChangedFiles(files,map);assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));assert.deepEqual(r.invalidatedMetrics,[]);
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/conformance-unreviewed.json'],map).unmapped,['docs/sutra-v2/conformance-unreviewed.json']);
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/evidence/public-interop-unreviewed.json'],map).unmapped,['docs/sutra-v2/evidence/public-interop-unreviewed.json']);
});


test('V3 incorporation ledger is exact-mapped without waiving adjacent V3 JSON',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/V3-INCORPORATION.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/V3-unreviewed.json'],map).unmapped,['docs/sutra-v2/V3-unreviewed.json']);
});


test('V3 public research release evidence is exact-mapped without waiving adjacent evidence JSON',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/evidence/V3-PUBLIC-RESEARCH-2026-11-30.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));assert.deepEqual(r.invalidatedMetrics,[]);
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/evidence/V3-PUBLIC-RESEARCH-unreviewed.json'],map).unmapped,['docs/sutra-v2/evidence/V3-PUBLIC-RESEARCH-unreviewed.json']);
});


test('blocked V3 qualification receipt is explicitly mapped without granting release authority',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/evidence/V3-TIER-A-QUALIFICATION-BLOCKED-2026-11-30.json'],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);
 assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));assert.deepEqual(r.invalidatedMetrics,[]);
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/evidence/V3-TIER-A-QUALIFICATION-unreviewed.json'],map).unmapped,['docs/sutra-v2/evidence/V3-TIER-A-QUALIFICATION-unreviewed.json']);
});


test('pivot checklist validator is explicitly mapped without exempting adjacent tools',()=>{
 const r=classifyChangedFiles(['docs/sutra-v2/tools/pivot-checklist.mjs','docs/sutra-v2/tools/pivot-checklist.test.mjs'],map);
 assert.deepEqual(r.unmapped,[]);assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));
 assert.deepEqual(classifyChangedFiles(['docs/sutra-v2/tools/pivot-unreviewed.mjs'],map).unmapped,['docs/sutra-v2/tools/pivot-unreviewed.mjs']);
});


test('dated pivot CI evidence requires exact-mapped verification and does not waive adjacent JSON',()=>{
 const p='docs/sutra-v2/evidence/pivot-ci-9bfa608a.json',r=classifyChangedFiles([p],map);
 assert.deepEqual(r.unmapped,[]);assert.deepEqual(r.affectedSuites,['v2-knowledge-verification']);assert.ok(r.requiredWorkflows.includes('Validate SUTRA knowledge kernel'));assert.deepEqual(r.invalidatedMetrics,[]);
 const other='docs/sutra-v2/evidence/pivot-ci-unreviewed.json';assert.deepEqual(classifyChangedFiles([other],map).unmapped,[other]);
});


test('shared V3 workspace SDK files require consumer, detached-kit and ingress qualification without waiving unknown files',()=>{
 const files=["packages/sutra-workspace/index.mjs","packages/sutra-workspace/studio.mjs","packages/sutra-workspace/task-brief.mjs","packages/sutra-workspace/living-outcome.mjs","packages/sutra-workspace/computational-outcome.mjs","packages/sutra-workspace/collaboration.mjs","packages/sutra-workspace/execution-record.mjs","packages/sutra-workspace/package.json"];
 const r=classifyChangedFiles(files,map);assert.deepEqual(r.unmapped,[]);assert.ok(r.affectedSuites.includes('v3-workspace-sdk'));for(const workflow of ['SUTRA consumer rebuild qualification','Validate SUTRA Open Kit candidate','Validate SUTRA Cloudflare ingress'])assert.ok(r.requiredWorkflows.includes(workflow));assert.ok(r.invalidatedMetrics.includes('publication_inventory'));const unknown='packages/sutra-workspace/unreviewed-extension.mjs';assert.deepEqual(classifyChangedFiles([unknown],map).unmapped,[unknown]);
});
