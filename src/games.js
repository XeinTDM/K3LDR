import { getGameConfig } from './tauri.js'

export const gameFiles = {
  "R6 Siege": { logo: "assets/r6_siege.svg" },
  "Rust": { logo: "assets/rust.svg" },
  "CS2": { logo: "assets/cs2.svg" },
  "PUBG": { logo: "assets/pubg.svg" },
  "Apex Legends": { logo: "assets/apex-legends.svg" }
}

export let currentGame = null
export let currentConfig = null

export async function fetchGameConfig(game) {
  return await getGameConfig(game)
}

export function renderGameButtons(onGameSelect) {
  const container = document.getElementById("game-buttons")
  container.innerHTML = ""
  
  Object.entries(gameFiles).forEach(([game, data]) => {
    const btn = document.createElement("button")
    btn.className = "game-button button"
    
    if (data.logo) {
      const img = document.createElement("img")
      img.src = data.logo
      img.alt = `${game} logo`
      img.className = "game-logo"
      btn.appendChild(img)
    }
      
    const text = document.createElement("span")
    text.textContent = game
    btn.appendChild(text)
      
    btn.addEventListener("click", async () => {
      currentGame = game
      currentConfig = await fetchGameConfig(game)
      
      const titleContainer = document.getElementById("selected-game-title")
      titleContainer.innerHTML = ""
      
      if (data.logo) {
        const titleLogo = document.createElement("img")
        titleLogo.src = data.logo
        titleLogo.alt = `${game} logo`
        titleLogo.className = "title-logo"
        titleContainer.appendChild(titleLogo)
      }
      
      const titleText = document.createElement("span")
      titleText.textContent = game
      titleContainer.appendChild(titleText)
      
      onGameSelect(game, data, currentConfig)
    })
    
    container.appendChild(btn)
  })
}
