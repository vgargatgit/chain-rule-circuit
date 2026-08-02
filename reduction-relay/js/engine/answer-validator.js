import {gradientFor} from '../math/symbolic-derivative.js';
import {evaluateFamily} from '../math/numeric-evaluator.js';
import {expandDotProduct} from '../math/reduction-model.js';

const near=(a,b,tol=1e-8)=>Number.isFinite(a)&&Math.abs(a-b)<=tol;
export function parseVector(text){if(Array.isArray(text))return text.map(Number);const clean=String(text??'').trim().replace(/[\[\]()]/g,'');if(!clean)return [];return clean.split(/[,&\s]+/).filter(Boolean).map(Number)}
export function expectedGradient(q){const base=gradientFor(q).values;return base.map(v=>v*(q.upstream??1))}
export function expectedIntermediates(q){
 if(q.family==='dot')return [expandDotProduct(q.x,q.y).products];
 if(['sum-squares','weighted-sum-squares','mse'].includes(q.family))return [q.x.map(v=>v*v)];
 return [];
}
export function expectedStageShapes(q){const n=q.x.length;return q.stages.map(stage=>['sum','mean','weightedSum'].includes(stage)?'scalar':`${n}×1`)}

/** Validate every relay checkpoint, returning the earliest inconsistent stage. */
export function validateRelay(q,state){
 const checks=[];const add=(part,correct,code,expected,actual)=>checks.push({part,correct,code,expected,actual});
 add('pipeline',JSON.stringify(state.stages||[])===JSON.stringify(q.stages),'pipeline',q.stages,state.stages||[]);
 const shapes=state.shapes||[];expectedStageShapes(q).forEach((v,i)=>add(`shape-${i+1}`,shapes[i]===v,shapes[i]?.includes('×')&&v==='scalar'?'reductionLeftVector':shapes[i]===`${q.x.length}×1`&&v===`1×${q.x.length}`?'wrongOrientation':'shape',v,shapes[i]));
 expectedIntermediates(q).forEach((row,i)=>{const got=parseVector(state.intermediates?.[i]);row.forEach((v,j)=>add(`lane-${i+1}-${j+1}`,near(got[j],v),'laneArithmetic',v,got[j]));});
 add('scalar',near(Number(state.scalar),evaluateFamily(q.family,q)),'scalarValue',evaluateFamily(q.family,q),state.scalar);
 add('derivative-shape',state.derivativeShape===`1×${q.x.length}`,'wrongOrientation',`1×${q.x.length}`,state.derivativeShape);
 const local=gradientFor(q).values,gotLocal=parseVector(state.localGradient);local.forEach((v,i)=>add(`local-${i+1}`,near(gotLocal[i],v),'localGradient',v,gotLocal[i]));
 const final=expectedGradient(q),gotFinal=parseVector(state.finalGradient);final.forEach((v,i)=>add(`final-${i+1}`,near(gotFinal[i],v),'finalGradient',v,gotFinal[i]));
 const first=checks.find(c=>!c.correct);return {correct:!first,first,checks,expected:{scalar:evaluateFamily(q.family,q),intermediates:expectedIntermediates(q),localGradient:local,finalGradient:final}};
}

export function validateAnswer(q,state){if(state.scalar!==undefined)return validateRelay(q,state);const issues=[];if(state.stages&&JSON.stringify(state.stages)!==JSON.stringify(q.stages))issues.push('pipeline');if(state.shape&&state.shape!==`1×${q.x.length}`)issues.push('shape');const expected=state.mode==='forward'?evaluateFamily(q.family,q):expectedGradient(q),got=state.mode==='forward'?Number(state.value):parseVector(state.value);if(Array.isArray(expected)){if(got.length!==expected.length)issues.push('gradient-length');else if(!got.every((v,i)=>near(v,expected[i])))issues.push('gradient-values')}else if(!near(got,expected))issues.push('value');return {correct:!issues.length,issues,expected}}

export function classifyReductionMisconception(q,answer,part='final'){
 const got=parseVector(answer),n=q.x.length,local=gradientFor(q).values,final=expectedGradient(q),g=q.upstream??1;
 if(part==='pipeline')return q.family==='dot'?'dotVsElementwise':'missingReduction';
 if(part.startsWith('shape'))return 'reductionLeftVector';
 if(part==='derivative-shape')return 'wrongOrientation';
 if(got.length===1&&final.length>1)return 'scalarGradient';
 if(q.family==='sum'&&got.length===n&&got.filter(v=>near(v,1)).length===1)return 'oneLaneOnly';
 if(['mean','mse'].includes(q.family)&&got.every((v,i)=>near(v,local[i]*(q.family==='mean'?n:1))))return 'missingMean';
 if(q.family==='mean'&&got.every(v=>near(v,1/(n*n))))return 'meanTwice';
 if(q.family==='dot'&&got.length===n){const wrong=q.target==='y'?q.y:q.x;if(got.every((v,i)=>near(v,wrong[i]*(part==='final'?g:1))))return 'wrongOperand';}
 if(g!==1&&part==='final'&&got.every((v,i)=>near(v,local[i])))return 'upstreamOmitted';
 if(g!==1&&part==='final'&&got.every((v,i)=>near(v,local[i]+g)))return 'upstreamAdded';
 if(got.length===n&&[...got].sort().every((v,i)=>near(v,[...final].sort()[i])))return 'wrongLane';
 return part.startsWith('lane')||part==='scalar'?'arithmetic':'localDerivative';
}
export function classify(issues,q,submitted){return classifyReductionMisconception(q,submitted,issues[0]==='pipeline'?'pipeline':issues[0]==='shape'?'derivative-shape':'final')}
