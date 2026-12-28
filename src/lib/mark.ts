const DOTS = 9
const HOLLOW = 2
const CENTRE = 32
const ORBIT = 22.5

export const MARK_DOTS = Array.from({ length: DOTS }, (_, index) => {
  const angle = ((index * 360) / DOTS - 90) * (Math.PI / 180)
  return {
    x: Number((CENTRE + ORBIT * Math.cos(angle)).toFixed(2)),
    y: Number((CENTRE + ORBIT * Math.sin(angle)).toFixed(2)),
    radius: Number((2.4 + index * 0.62).toFixed(2)),
    hollow: index >= DOTS - HOLLOW,
  }
})
