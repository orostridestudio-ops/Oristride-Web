/** Game mở gần nhất: mở launcher là quay lại đúng game đó (giống bấm vào biểu tượng của nó). */
const KEY = 'oro:lastGame'

export function rememberGame(id: string): void {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* bỏ qua */
  }
}

export function lastGame(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
