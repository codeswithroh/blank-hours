export type Frame = { left: number; top: number; width: number; height: number }
export type Point = { x: number; y: number }

const WEST = 76.82
const EAST = 77.52
const SOUTH = 28.33
const NORTH = 28.9
const STRETCH = Math.cos((28.6 * Math.PI) / 180)

export const MAP_RATIO = ((EAST - WEST) * STRETCH) / (NORTH - SOUTH)

export const project = (lon: number, lat: number, frame: Frame): Point => ({
  x: frame.left + ((lon - WEST) / (EAST - WEST)) * frame.width,
  y: frame.top + ((NORTH - lat) / (NORTH - SOUTH)) * frame.height,
})

export const pathOf = (points: number[][], frame: Frame) =>
  points
    .map(([lon, lat], index) => {
      const { x, y } = project(lon, lat, frame)
      return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join("")
