import { navigate, addToHistory, handleNavigation, removeAllToasts } from './utils.js'
import { currentGame, currentConfig, renderGameButtons } from './games.js'
import { renderWeapons, initWeaponSearch } from './weapons.js'

document.addEventListener('mouseup', (e) => {
  if (e.button === 3) {
    removeAllToasts()
    handleNavigation('back')
  }
  if (e.button === 4) {
    removeAllToasts()
    handleNavigation('forward')
  }
})

document.getElementById("back-to-games").addEventListener("click", () => {
  removeAllToasts()
  addToHistory('games')
  navigate('games')
})

document.addEventListener("DOMContentLoaded", () => {
  addToHistory('games')
  renderGameButtons(async (game, data, config) => {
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
    
    renderWeapons(config, game)
    addToHistory('weapons')
    navigate('weapons')
  })
  
  initWeaponSearch(currentConfig, currentGame)
})

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'b') {
    document.getElementById("back-to-games").click()
  }
  if (e.ctrlKey && e.key === 'f') {
    e.preventDefault()
    document.getElementById("weapon-search").focus()
  }
  if (e.ctrlKey && e.key === 's' && document.querySelector('.unsaved')) {
    const saveBtn = document.querySelector('.unsaved').closest('.weapon-card').querySelector('.button:last-child')
    saveBtn.click()
    e.preventDefault()
  }
})
