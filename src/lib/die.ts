// Face layout of the 3D die (opposite faces add up to 7): 1 front, 6 back, 2 right,
// 5 left, 3 top, 4 bottom. `FACE_TRANSFORMS` places each face on the cube.
export const FACE_TRANSFORMS: Record<number, string> = {
  1: 'rotateY(0deg)',
  6: 'rotateY(180deg)',
  2: 'rotateY(90deg)',
  5: 'rotateY(-90deg)',
  3: 'rotateX(90deg)',
  4: 'rotateX(-90deg)',
}

// Cube rotation (degrees) that turns `value` towards the viewer.
export function faceRotation(value: number): { x: number; y: number } {
  switch (value) {
    case 2:
      return { x: 0, y: -90 }
    case 3:
      return { x: -90, y: 0 }
    case 4:
      return { x: 90, y: 0 }
    case 5:
      return { x: 0, y: 90 }
    case 6:
      return { x: 0, y: 180 }
    default:
      return { x: 0, y: 0 }
  }
}
