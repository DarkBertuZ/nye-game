import { defineConfig } from './types'

// Everything that needs tuning lives here. Probabilities: `weights` only.
export const gameConfig = defineConfig({
  testMode: true,
  board: {
    tileCount: 50,
    columns: 14,
    rows: 5,
    snakesAndLadders: [
      { from: 4, to: 14 },
      { from: 9, to: 21 },
      { from: 20, to: 33 },
      { from: 28, to: 38 },
      { from: 17, to: 7 },
      { from: 26, to: 15 },
      { from: 36, to: 24 },
      { from: 47, to: 35 },
    ],
  },
  die: { min: 1, max: 6 },
  economy: { currencySymbol: 'ƒ', startMoney: 500, moneyTileReward: 1000 },
  chanceCards: [
    { id: 'everyone-gets-500', type: 'all-money', amount: 500 },
    { id: 'swap-with-last', type: 'swap-last' },
    { id: 'swap-with-first', type: 'swap-first' },
  ],
  backgroundMusicVolume: 0.1,

  weights: {
    tiles: {
      'trivia-sport': 2,
      'trivia-entertainment': 2,
      'trivia-food': 2,
      'trivia-world': 2,
      music: 2,
      logo: 2,
      draw: 2,
      money: 1.5,
      chance: 2,
    },
    positiveWheel: {
      'move+1': 2,
      'move+2': 2,
      'move+3': 2,
      'move+10': 0.5,
      'move-1': 1,
      'money+1000': 1.5,
      nothing: 1,
      'steal-player': 1,
      tornado: 50,
    },
    negativeWheel: {
      'move-1': 2,
      'move-2': 2,
      'move-3': 1.5,
      'move+1': 1,
      'money+500': 1,
      'money-1000': 1,
      bankrupt: 1,
      nothing: 1,
      'lose-player': 1,
      tornado: 50,
    },
  },

  // What each wheel segment does; its weight is configured above.
  wheelSegments: {
    'move+1': { type: 'move', steps: 1 },
    'move+2': { type: 'move', steps: 2 },
    'move+3': { type: 'move', steps: 3 },
    'move+10': { type: 'move', steps: 10 },
    'move-1': { type: 'move', steps: -1 },
    'move-2': { type: 'move', steps: -2 },
    'move-3': { type: 'move', steps: -3 },
    'money+500': { type: 'money', amount: 500 },
    'money+1000': { type: 'money', amount: 1000 },
    'money-1000': { type: 'money', amount: -1000 },
    bankrupt: { type: 'bankrupt' },
    nothing: { type: 'nothing' },
    'steal-player': { type: 'steal-player' },
    'lose-player': { type: 'lose-player' },
    tornado: { type: 'tornado' },
  },

  shop: {
    cosmetics: [
      { id: 'party-hat', slot: 'head', price: 300 },
      { id: 'top-hat', slot: 'head', price: 500 },
      { id: 'crown', slot: 'head', price: 1000 },
      { id: 'sunglasses', slot: 'face', price: 300 },
      { id: 'mustache', slot: 'face', price: 300 },
      { id: 'golden-pawn', slot: 'skin', price: 2000 },
    ],
    items: [],
  },

  companion: {
    pin: 4567,
    extend: { tiles: 10, ladders: 1, snakes: 1, minJump: 8, maxJump: 13 },
  },

  animation: {
    stepMs: 280,
    slideMs: 1400,
    landingDelayMs: 900,
    drawHopMs: 110,
    drawRounds: 3,
    drawSettleMs: 550,
    snakeTrapMs: 1200,
  },
})
