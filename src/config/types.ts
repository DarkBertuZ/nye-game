export type TileType =
  | 'start'
  | 'finish'
  | 'trivia-sport'
  | 'trivia-entertainment'
  | 'trivia-food'
  | 'trivia-world'
  | 'trivia-geography'
  | 'music'
  | 'logo'
  | 'draw'
  | '30seconds'
  | 'money'
  | 'chance'
  | 'snake'
  | 'ladder'

// `target` is the destination of a snake or ladder.
export interface Tile {
  index: number
  type: TileType
  target?: number
}

// Tile types that are drawn from the shuffle bag (the others are placed explicitly).
export type WeightedTileType = Exclude<TileType, 'start' | 'finish' | 'snake' | 'ladder' | 'chance'>

export type ChanceCardDef =
  | { id: string; type: 'all-money'; amount: number }
  | { id: string; type: 'start-money'; amount: number }
  | {
      id: string
      type:
        | 'tile-33'
        | 'guaranteed-ladder'
        | 'tornado'
        | 'thief'
        | 'victory-point'
        | 'rename-kruujers'
        | 'positive-wheel'
        | 'negative-wheel'
        | 'bankrupt'
        | 'lose-items'
        | 'free-item'
        | 'big-pawn'
        | 'start-double-roll'
        | 'backward'
        | 'extra-turn'
        | 'next-snake'
        | 'swap-wheel'
    }
  | { id: string; type: 'swap-last' }
  | { id: string; type: 'swap-first' }
  | { id: string; type: 'jail' }

export type CosmeticSlot = 'head' | 'face' | 'skin'
export type CosmeticId =
  'party-hat' | 'top-hat' | 'crown' | 'sunglasses' | 'mustache' | 'golden-pawn'
export type HatId = Extract<CosmeticId, 'party-hat' | 'top-hat' | 'crown'>
export type FaceId = Extract<CosmeticId, 'sunglasses' | 'mustache'>
export type MusicVariant = 'intro' | 'outro' | 'reversed'
export type EquippedCosmetics = Partial<Record<CosmeticSlot, CosmeticId>>
export type PawnId =
  'oliebol' | 'champagne' | 'rocket' | 'clock' | 'snowman' | 'bauble' | 'gingerbread' | 'stocking'
// Shop items that affect the game; each has an image public/img/<id>.png (Beena: .gif).
export type ItemId = 'verdubbelinda' | 'shield' | 'beena' | 'knockback' | 'tornado'

export type WheelSegmentDef =
  | { type: 'move'; steps: number }
  | { type: 'money'; amount: number }
  | { type: 'bankrupt' }
  | { type: 'nothing' }
  | { type: 'steal-player' }
  | { type: 'lose-player' }
  | { type: 'tornado' }
  // Pays out the shared progressive jackpot (see `jackpot` in the config).
  | { type: 'jackpot' }
  // Mega wheel only: spin again with every move and money segment doubled.
  | { type: 'wheel-upgrade' }
  // Mega wheel only: the team's next die roll counts double.
  | { type: 'verdubbelinda' }
  // Mega wheel only: Beena stings another team.
  | { type: 'beena' }
  | { type: 'knockback' }
  | { type: 'shield' }

export interface SnakeOrLadder {
  from: number
  to: number
}

export interface CosmeticDef {
  id: CosmeticId
  slot: CosmeticSlot
  price: number
}

export interface ItemDef {
  id: ItemId
  price: number
}

/**
 * `S` is the union of wheel segment ids. Every key in the wheel weights must be one
 * of them (`NoInfer` stops TypeScript from widening `S` to accept unknown keys).
 */
export interface GameConfig<S extends string = string> {
  // Replaces all trivia questions, logos and songs with dummies, so the host can play unspoiled.
  testMode: boolean
  board: {
    tileCount: number
    columns: number
    rows: number
    snakesAndLadders: SnakeOrLadder[]
    chanceTiles: number[]
    // Each finish-line ribbon hangs between this tile and the next one; 'halfway' puts it in the
    // middle of the board a game starts with. Empty = no ribbons.
    ribbonAfterTiles: (number | 'halfway')[]
  }
  die: { min: number; max: number }
  economy: { currencySymbol: string; startMoney: number; moneyTileReward: number }
  // One pot for all wheels: starts at `base`, grows by `increase` per spin that misses it.
  jackpot: { base: number; increase: number }
  chanceCards: ChanceCardDef[]
  // Volume of the looping background songs, from 0 (off) to 1.
  backgroundMusicVolume: number
  // The only place where probabilities live; 0 = off.
  weights: {
    tiles: Partial<Record<WeightedTileType, number>>
    chanceCards: Partial<Record<ChanceCardDef['type'], number>>
    positiveWheel: Partial<Record<NoInfer<S>, number>>
    negativeWheel: Partial<Record<NoInfer<S>, number>>
    megaWheel: Partial<Record<NoInfer<S>, number>>
    musicVariants: Record<MusicVariant, number>
  }
  wheelSegments: Record<S, WheelSegmentDef>
  shop: { cosmetics: CosmeticDef[]; items: ItemDef[] }
  // A team stung by Beena rolls at most `dieMax` for `turns` turns; its pawn moves `slowdown`
  // times slower.
  sting: { turns: number; dieMax: number; slowdown: number }
  // Hidden companion app (phone): extra tiles per "board +10", each with new snakes/ladders
  // of `minJump`..`maxJump` tiles long.
  companion: {
    pin: number
    extend: { tiles: number; ladders: number; snakes: number; minJump: number; maxJump: number }
  }
  // Durations in milliseconds.
  animation: {
    // One hop of a pawn from tile to tile (also per ladder rung).
    stepMs: number
    // Sliding down a snake.
    slideMs: number
    // Pause after a pawn arrives, before the tile action starts.
    landingDelayMs: number
    // Team draw: first hop of the spotlight over the teams (it slows down from there).
    drawHopMs: number
    // Team draw: full rounds the spotlight makes over the teams per player.
    drawRounds: number
    // Team draw: time for a player card to fly to its team.
    drawSettleMs: number
    // Snake trap: the moved garland crawls into place before the pawn slides.
    snakeTrapMs: number
    // Verdubbelinda doubles the roll before the pawn starts walking.
    verdubbelindaMs: number
    // A shield stops a negative wheel result and breaks.
    shieldMs: number
  }
}

export function defineConfig<S extends string>(config: GameConfig<S>): GameConfig<S> {
  return config
}
