import type { CosmeticDef, CosmeticId, EquippedCosmetics } from '../config/types'

interface Wardrobe {
  money: number
  cosmetics: CosmeticId[]
  equipped: EquippedCosmetics
}

export function canBuy(team: Wardrobe, { id, price }: CosmeticDef): boolean {
  return team.money >= price && !team.cosmetics.includes(id)
}

export function buyCosmetic(team: Wardrobe, def: CosmeticDef): Wardrobe | undefined {
  if (!canBuy(team, def)) return
  return {
    money: team.money - def.price,
    cosmetics: [...team.cosmetics, def.id],
    equipped: { ...team.equipped, [def.slot]: def.id },
  }
}

export function toggleCosmetic(
  team: Wardrobe,
  { id, slot }: CosmeticDef,
): EquippedCosmetics | undefined {
  if (!team.cosmetics.includes(id)) return
  const equipped = { ...team.equipped }
  if (equipped[slot] === id) delete equipped[slot]
  else equipped[slot] = id
  return equipped
}
