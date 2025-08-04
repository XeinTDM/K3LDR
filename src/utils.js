export const toastDuration = 5000

export function showToast(message, type = 'error', details = null, persistent = false) {
  const container = document.getElementById('toast-container')
  const toast = document.createElement('div')
  toast.className = `toast ${type}`
    
    const icon = document.createElement('div')
    icon.className = 'toast-icon'
    icon.innerHTML = type === 'warning' 
      ? `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L1 21h22M12 6l7.53 13H4.47M11 10v4h2v-4m-2 6v2h2v-2"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4c4.4 0 8 3.6 8 8s-3.6 8-8 8-8-3.6-8-8 3.6-8 8-8zm0-2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1 14h2v2h-2zm0-10h2v8h-2z"/></svg>`
    
    const messageEl = document.createElement('span')
    messageEl.className = 'toast-message'
    messageEl.textContent = message
    
    const closeBtn = document.createElement('button')
    closeBtn.className = 'toast-close'
    closeBtn.innerHTML = '×'
    closeBtn.onclick = (e) => {
      e.stopPropagation()
      toast.classList.add('fade-out')
      setTimeout(() => toast.remove(), 200)
    }
    
    if (details) {
      messageEl.style.cursor = 'pointer'
      toast.onclick = () => alert(details)
    }
    
    toast.appendChild(icon)
    toast.appendChild(messageEl)
    toast.appendChild(closeBtn)
    container.appendChild(toast)
    
    if (!persistent) {
      setTimeout(() => {
        toast.classList.add('fade-out')
        setTimeout(() => toast.remove(), 200)
      }, toastDuration)
    }
  
  return toast
}

export function removeAllToasts() {
  const toasts = document.querySelectorAll('.toast')
  toasts.forEach(toast => {
    toast.classList.add('fade-out')
    setTimeout(() => toast.remove(), 200)
  })
}

let navigationHistory = []
let currentHistoryIndex = -1

export function navigate(screen) {
  removeAllToasts()
  if (screen === 'games') {
    document.getElementById("weapon-selection").classList.add("hidden")
    document.getElementById("game-selection").classList.remove("hidden")
  } else if (screen === 'weapons') {
    document.getElementById("game-selection").classList.add("hidden")
    document.getElementById("weapon-selection").classList.remove("hidden")
  }
}

export function addToHistory(screen) {
  currentHistoryIndex++
  navigationHistory = navigationHistory.slice(0, currentHistoryIndex)
  navigationHistory.push(screen)
}

export function handleNavigation(direction) {
  if (direction === 'back' && currentHistoryIndex > 0) {
    currentHistoryIndex--
    navigate(navigationHistory[currentHistoryIndex])
  }
  if (direction === 'forward' && currentHistoryIndex < navigationHistory.length - 1) {
    currentHistoryIndex++
    navigate(navigationHistory[currentHistoryIndex])
  }
}
