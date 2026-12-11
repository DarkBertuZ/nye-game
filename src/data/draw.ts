import words from './generated/draw.json'

export interface DrawingWord {
  Categorie: string
  Onderwerp: string
}

export const drawingWords = words as DrawingWord[]
