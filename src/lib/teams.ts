interface Roster {
  id: string
  players: string[]
}

export type TransferKind = 'steal-player' | 'lose-player'

export interface Transfer {
  player: string
  fromTeamId: string
  toTeamId: string
}

export interface TransferContext {
  teams: readonly Roster[]
  teamIndex: number
}

function transferCandidates({ teams, teamIndex }: TransferContext, kind: TransferKind) {
  const current = teams[teamIndex]?.players.length ?? 0
  if (!current) return []
  const sizes = teams.map((team) => team.players.length)
  const steal = kind === 'steal-player'
  const target = steal ? Math.max(...sizes) : Math.min(...sizes)
  if (steal ? target <= current : target >= current || current < 2) return []
  return teams.filter((team) => team.players.length === target)
}

export function canTransfer(context: TransferContext, kind: TransferKind): boolean {
  return transferCandidates(context, kind).length > 0
}

export function transferPlayer<Team extends Roster>(
  teams: Team[],
  teamIndex: number,
  kind: TransferKind,
  rng: () => number,
): { teams: Team[]; transfer: Transfer } | undefined {
  const candidates = transferCandidates({ teams, teamIndex }, kind)
  if (!candidates.length) return
  const other = candidates[Math.floor(rng() * candidates.length)]
  const own = teams[teamIndex]
  const [from, to] = kind === 'steal-player' ? [other, own] : [own, other]
  const playerIndex = Math.floor(rng() * from.players.length)
  const player = from.players[playerIndex]
  return {
    teams: teams.map((team) => {
      if (team.id === from.id) {
        return { ...team, players: team.players.filter((_, index) => index !== playerIndex) }
      }
      if (team.id === to.id) return { ...team, players: [...team.players, player] }
      return team
    }),
    transfer: { player, fromTeamId: from.id, toTeamId: to.id },
  }
}
