import fonts from './fonts.json'

export const TEXT_FONT = `${fonts.map(([family]) => `"${family}"`).join(', ')}, serif`

let fontsReady: Promise<unknown> | undefined
/** Loads the subsetted Noto faces so every script renders on every device. */
export function loadTextFonts() {
  fontsReady ??= Promise.allSettled(
    fonts.map(async ([family, file]) => {
      const face = new FontFace(family, `url(${import.meta.env.BASE_URL}fonts/${file})`)
      document.fonts.add(await face.load())
    }),
  )
  return fontsReady
}
