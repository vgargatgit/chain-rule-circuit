import { equivalentExpression, normalizeExpression } from '../math/expression-simplifier.js';
import { validateChainShapes, multiplyMatrices } from '../math/shape-model.js';
import { MISCONCEPTIONS } from '../data/misconceptions.js';
import { accumulationIsCorrect, connectionsAreCorrect, decompositionIsCorrect, incomingGradientIsCorrect, localDerivativesAreCorrect, pathProductsAreCorrect, pathsAreCorrect } from './stage-validator.js';

function detectMisconception(round, answer) {
  const value = normalizeExpression(answer);
  if (value.includes('+') && round.expectedPaths?.length === 1) return 'added-serial';
  if (round.expectedPaths?.length > 1 && !value.includes('+')) return 'missing-path';
  if (round.incomingGradient && !value.includes('g')) return 'incoming-omitted';
  if (round.level === 11 && !value.includes('1')) return 'skip-omitted';
  if (round.level === 12 && value.split('+').length < 2) return 'product-path-omitted';
  return 'wrong-local';
}

export function validateFinalAnswer(round, answer) {
  if (round.taskType === 'shape') {
    const accepted = equivalentExpression(answer, round.accepted);
    const shapeResult = validateChainShapes(round.shapeBlocks);
    return {
      correct:accepted && shapeResult.valid,
      misconception:shapeResult.valid ? 'wrong-final-shape' : 'shape-mismatch'
    };
  }

  if (round.taskType === 'matrix') {
    const product = multiplyMatrices(round.matrices[0], round.matrices[1]);
    const flattened = product.map(row => row.join(',')).join(';');
    const correct = equivalentExpression(answer, [flattened, ...(round.accepted ?? [])]);
    return { correct, misconception:correct ? null : 'reversed-order' };
  }

  const correct = equivalentExpression(answer, round.accepted ?? [round.answer]);
  return { correct, misconception:correct ? null : detectMisconception(round, answer) };
}

function firstCircuitFault(round, checks, final) {
  if (!checks.decomposition) return 'decomposition-mismatch';
  if (!checks.graphConnections) return 'graph-connection';
  if (!checks.localDerivatives) return 'wrong-local';
  if (!checks.pathDetection) return 'missing-path';
  if (!checks.pathMultiplication) return (round.expectedPaths?.length ?? 0) > 1 ? 'premature-addition' : 'factor-order';
  if (!checks.accumulation) return 'accumulation-missing';
  if (!checks.incomingGradient) return 'incoming-omitted';
  return final.misconception;
}

export function validateRound(round, submission) {
  const final = validateFinalAnswer(round, submission.finalAnswer ?? '');
  const hasGraph = Boolean(round.graph);
  const checks = {
    decomposition:hasGraph ? decompositionIsCorrect(round, submission) : true,
    graphConnections:hasGraph ? connectionsAreCorrect(round, submission) : true,
    localDerivatives:hasGraph ? localDerivativesAreCorrect(round, submission) : true,
    pathDetection:hasGraph ? pathsAreCorrect(round, submission) : true,
    pathMultiplication:pathProductsAreCorrect(round, submission),
    accumulation:accumulationIsCorrect(round, submission),
    incomingGradient:incomingGradientIsCorrect(round, submission)
  };

  const stages = {
    decomposition:checks.decomposition ? 1 : .25,
    graphNodes:1,
    graphConnections:checks.graphConnections ? 1 : 0,
    forwardValues:hasGraph ? .7 : 1,
    localDerivatives:checks.localDerivatives ? 1 : 0,
    shapes:round.taskType === 'shape' ? (final.correct ? 1 : 0) : 1,
    pathDetection:checks.pathDetection ? 1 : 0,
    pathMultiplication:checks.pathMultiplication ? 1 : 0,
    accumulation:checks.accumulation ? 1 : 0,
    incomingGradient:checks.incomingGradient ? 1 : 0,
    finalDerivative:final.correct ? 1 : 0,
    explanation:submission.explanation?.trim() ? 1 : .5
  };

  const allStructuralChecks = Object.values(checks).every(Boolean);
  const allCorrect = final.correct && allStructuralChecks;
  const misconception = allCorrect ? null : firstCircuitFault(round, checks, final);
  return {
    allCorrect,
    finalCorrect:final.correct,
    pathsCorrect:checks.pathDetection,
    checks,
    stages,
    misconception,
    feedback:allCorrect ? 'Every stage is connected correctly.' : MISCONCEPTIONS[misconception]
  };
}
