interface Roster {
  id: string
  players: string[]
}

export type TransferKind = 'steal-player' | 'lose-player'

export interface Transfer {
  player: string
  fromTeamId: string
  toTeamId: string
  // Set for a swap: this player goes from `toTeamId` to `fromTeamId`.
  returnPlayer?: string
}

const pick = <T>(items: readonly T[], rng: () => number) => items[Math.floor(rng() * items.length)]

// The size of the teams to steal from or lose to; undefined when the sizes only allow a swap.
function transferSize(teams: readonly Roster[], teamIndex: number, kind: TransferKind) {
  const current = teams[teamIndex]?.players.length ?? 0
  const sizes = teams.map((team) => team.players.length)
  const steal = kind === 'steal-player'
  const target = steal ? Math.max(...sizes) : Math.min(...sizes)
  return (steal ? target > current : target < current && current > 1) ? target : undefined
}

export function canTransfer(teams: readonly Roster[], teamIndex: number, kind: TransferKind) {
  return transferSize(teams, teamIndex, kind) !== undefined
}

// The team on turn steals from a largest team or loses to a smallest one. When the team sizes do
// not allow that, it swaps one of its players with a player of another team.
export function pickTransfer(
  teams: readonly Roster[],
  teamIndex: number,
  kind: TransferKind,
  rng: () => number,
): Transfer | undefined {
  const own = teams[teamIndex]
  const others = teams.filter((team, index) => index !== teamIndex && team.players.length)
  if (!own?.players.length || !others.length) return
  const size = transferSize(teams, teamIndex, kind)
  if (size !== undefined) {
    const other = pick(
      teams.filter((team) => team.players.length === size),
      rng,
    )
    const [from, to] = kind === 'steal-player' ? [other, own] : [own, other]
    return { player: pick(from.players, rng), fromTeamId: from.id, toTeamId: to.id }
  }
  const player = pick(own.players, rng)
  const other = pick(others, rng)
  return { player, fromTeamId: own.id, toTeamId: other.id, returnPlayer: pick(other.players, rng) }
}

// The one-way moves of a transfer, in the order the thief makes them.
export function transferLegs({ player, fromTeamId, toTeamId, returnPlayer }: Transfer): Transfer[] {
  const leg = { player, fromTeamId, toTeamId }
  if (returnPlayer === undefined) return [leg]
  return [leg, { player: returnPlayer, fromTeamId: toTeamId, toTeamId: fromTeamId }]
}

export function movePlayer<Team extends Roster>(
  teams: Team[],
  { player, fromTeamId, toTeamId }: Transfer,
  leaves = true,
  arrives = true,
): Team[] {
  return teams.map((team) => {
    if (team.id === fromTeamId && leaves) {
      return { ...team, players: team.players.filter((member) => member !== player) }
    }
    if (team.id === toTeamId && arrives && !team.players.includes(player)) {
      return { ...team, players: [...team.players, player] }
    }
    return team
  })
}
