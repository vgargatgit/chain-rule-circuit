import { gameState } from '../state.js';
import { saveState } from '../storage.js';
import { recordMastery } from './mastery.js';

export class GameEngine {
  constructor(rootState) {
    this.rootState = rootState;
    this.game = gameState(rootState);
  }

  beginRound(round) {
    this.game.currentRound = {
      id:round.id,
      seed:round.seed ?? null,
      round,
      attempts:0,
      hintsUsed:0,
      recordedHintsUsed:0,
      stage:0,
      partial:{
        assignments:[],
        connections:[],
        derivatives:[],
        derivativeMap:{},
        paths:[],
        pathProducts:{},
        factorOrder:[],
        productBuilt:false,
        accumulated:false,
        injectedGradient:false,
        finalAnswer:'',
        explanation:''
      }
    };
    this.game.progress.currentLevel = round.level;
    saveState(this.rootState);
  }

  patchPartial(partial) {
    if (!this.game.currentRound) return;
    Object.assign(this.game.currentRound.partial, partial);
    saveState(this.rootState);
  }

  useHint() {
    if (!this.game.currentRound) return;
    this.game.currentRound.hintsUsed += 1;
    saveState(this.rootState);
  }

  recordAttempt(round, result, score) {
    const current = this.game.currentRound;
    const firstAttempt = current.attempts === 0;
    const hintDelta = Math.max(0, current.hintsUsed - (current.recordedHintsUsed ?? 0));
    current.recordedHintsUsed = current.hintsUsed;
    current.attempts += 1;
    current.lastResult = result;
    current.lastScore = score;
    this.game.progress.score += score.total;
    this.game.progress.currentStreak = result.allCorrect
      ? this.game.progress.currentStreak + 1
      : 0;
    this.game.progress.bestStreak = Math.max(
      this.game.progress.bestStreak,
      this.game.progress.currentStreak
    );
    if (result.misconception) {
      this.game.misconceptions[result.misconception] =
        (this.game.misconceptions[result.misconception] ?? 0) + 1;
    }
    if (result.allCorrect && !this.game.progress.completedLevels.includes(round.level)) {
      this.game.progress.completedLevels.push(round.level);
    }
    recordMastery(
      this.game,
      round,
      result.allCorrect,
      hintDelta,
      result.misconception,
      firstAttempt
    );
    saveState(this.rootState);
  }
}
