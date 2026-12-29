import type { CosmeticDef, CosmeticId, EquippedCosmetics, ItemDef, ItemId } from '../config/types'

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

interface ItemHolder {
  money: number
  inventory: Partial<Record<ItemId, number>>
  doubleNextRoll?: boolean
}

// Verdubbelinda is active right away, so it shares its flag with the mega wheel prize.
export function hasItem({ inventory, doubleNextRoll }: ItemHolder, id: ItemId): boolean {
  return id === 'verdubbelinda' ? Boolean(doubleNextRoll) : Boolean(inventory[id])
}

export function canBuyItem(team: ItemHolder, { id, price }: ItemDef): boolean {
  return team.money >= price && !hasItem(team, id)
}

export function buyItem(team: ItemHolder, def: ItemDef): Partial<ItemHolder> | undefined {
  if (!canBuyItem(team, def)) return
  const money = team.money - def.price
  if (def.id === 'knockback' || def.id === 'tornado') return { money }
  if (def.id === 'verdubbelinda') return { money, doubleNextRoll: true }
  // Beena flies out right away, so there is nothing to keep.
  if (def.id === 'beena') return { money }
  return { money, inventory: { ...team.inventory, [def.id]: 1 } }
}
