import { showToast } from './utils.js'
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export function renderWeapons(config, currentGame) {
  const list = document.getElementById("weapon-list")
  list.innerHTML = ""
  
  const existingFilterContainer = document.querySelector('.filter-container')
  if (existingFilterContainer) {
    existingFilterContainer.remove()
  }
  
  const filterContainer = document.createElement("div")
  filterContainer.className = "filter-container"
  
  const typeFilters = document.createElement("div")
  typeFilters.className = "filter-group"
  const weaponTypes = ["All", "Auto", "Burst", "Semi"]
  let selectedType = "All"
  
  weaponTypes.forEach(type => {
    const btn = document.createElement("button")
    btn.className = `filter-btn ${type === selectedType ? 'active' : ''}`
    btn.textContent = type
    btn.onclick = () => {
      selectedType = type
      typeFilters.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'))
      btn.classList.add('active')
      renderWeaponList()
    }
    typeFilters.appendChild(btn)
  })
  
  // Pattern filters
  const patternFilters = document.createElement("div")
  patternFilters.className = "filter-group"
  const patternTypes = ["All", "Pattern Recorded", "No Pattern"]
  let selectedPattern = "All"
  
  patternTypes.forEach(type => {
    const btn = document.createElement("button")
    btn.className = `filter-btn ${type === selectedPattern ? 'active' : ''}`
    btn.textContent = type
    btn.onclick = () => {
      selectedPattern = type
      patternFilters.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'))
      btn.classList.add('active')
      renderWeaponList()
    }
    patternFilters.appendChild(btn)
  })
  
  filterContainer.appendChild(typeFilters)
  filterContainer.appendChild(patternFilters)
  list.parentElement.insertBefore(filterContainer, list)
  
  const searchText = document.getElementById("weapon-search").value.toLowerCase()
  
  function formatWeaponName(name) {
    return name
      .replace(/_auto$/i, '')
      .replace(/_burst$/i, '')
      .replace(/_semi$/i, '')
  }
  
  function getWeaponType(name) {
    if (name.toLowerCase().includes('_auto')) return 'Auto'
    if (name.toLowerCase().includes('_burst')) return 'Burst'
    if (name.toLowerCase().includes('_semi')) return 'Semi'
    return 'Auto'
  }

  function getWeaponBaseName(name) {
    return name
      .replace(/_auto$/i, '')
      .replace(/_burst$/i, '')
      .replace(/_semi$/i, '')
  }

  function getFullWeaponName(baseName, type) {
    return `${baseName}_${type.toLowerCase()}`
  }
  
  function renderWeaponList() {
    list.innerHTML = ""
    
    const weaponGroups = {}
    Object.keys(config.weapons).forEach(weaponName => {
      const baseName = formatWeaponName(weaponName)
      if (!weaponGroups[baseName]) {
        weaponGroups[baseName] = []
      }
      weaponGroups[baseName].push(weaponName)
    })
  
    Object.entries(weaponGroups).forEach(([baseName, variants]) => {
      const firstVariant = variants[0]
      const weapon = config.weapons[firstVariant]

      if (!variants.some(v => v.toLowerCase().includes(searchText))) return
      if (selectedType !== "All") {
        if (!variants.some(v => getWeaponType(v) === selectedType)) return
      }

      if (selectedPattern !== "All") {
        const hasPattern = variants.some(v => {
          const w = config.weapons[v]
          return w.pattern && w.pattern.length > 0
        })
        if (selectedPattern === "Pattern Recorded" && !hasPattern) return
        if (selectedPattern === "No Pattern" && hasPattern) return
      }

      const card = document.createElement("div")
      card.className = "weapon-card"

      const variantStates = {}
      variants.forEach(v => {
        variantStates[v] = {
          values: {},
          unsavedStates: {},
          invalidStates: {},
          warningToast: null,
          hasUnsavedChanges: false,
          persistentStateToast: null
        }
      })

      function checkVariantState(variant) {
        const state = variantStates[variant]
        const hasInvalid = Object.values(state.invalidStates).some(s => s)
        const hasUnsaved = Object.values(state.unsavedStates).some(s => s)
        return !(hasInvalid || hasUnsaved)
      }

      const titleContainer = document.createElement("div")
      titleContainer.className = "weapon-title"
  
      const title = document.createElement("h3")
      title.textContent = baseName
  
      const typeContainer = document.createElement("div")
      typeContainer.className = "type-indicators"
  
      let activeVariant = firstVariant
      variants.forEach(variant => {
        const type = getWeaponType(variant)
        const typeIndicator = document.createElement("span")
        typeIndicator.className = `type-indicator ${type.toLowerCase()}`
        typeIndicator.textContent = type
        typeIndicator.style.cursor = 'pointer'
        typeIndicator.style.opacity = variant === activeVariant ? '1' : '0.5'
        
        typeIndicator.addEventListener('click', () => {
          const state = variantStates[activeVariant]
          const canSwitch = checkVariantState(activeVariant)

          if (!canSwitch) {
            const hasInvalid = Object.values(state.invalidStates).some(s => s)
            const message = hasInvalid 
              ? 'Fix invalid inputs before switching fire modes'
              : 'Save changes before switching fire modes'
            
            if (state.persistentStateToast) {
              state.persistentStateToast.remove()
            }
            state.persistentStateToast = showToast(message, hasInvalid ? 'error' : 'warning', null, true)
            state.persistentStateToast.querySelector('.toast-close').remove()
            return
          }

          const currentToast = variantStates[activeVariant].warningToast
          if (currentToast) {
            currentToast.classList.add('fade-out')
            setTimeout(() => currentToast.remove(), 200)
            variantStates[activeVariant].warningToast = null
          }

          if (state.persistentStateToast) {
            state.persistentStateToast.remove()
            state.persistentStateToast = null
          }

          activeVariant = variant
          typeContainer.querySelectorAll('.type-indicator').forEach(ti => {
            ti.style.opacity = ti === typeIndicator ? '1' : '0.5'
          })
          updateConfigContainer(config.weapons[variant])
        })
        
        typeContainer.appendChild(typeIndicator)
      })
  
      titleContainer.appendChild(title)
      titleContainer.appendChild(typeContainer)
      card.appendChild(titleContainer)
  
      const configContainer = document.createElement("div")
      configContainer.className = "config-container"
  
      function updateConfigContainer(weaponConfig) {
        const newContainer = document.createElement("div")
        newContainer.className = "config-container"
        
        const oldContainer = card.querySelector('.config-container')
        if (oldContainer) {
          oldContainer.remove()
        }
        
        card.appendChild(newContainer)
        const variantState = variantStates[activeVariant]

        // fire rate
        const msRow = document.createElement("div")
        msRow.className = "input-row"
        const msLabel = document.createElement("label")
        msLabel.textContent = "Fire Rate"
        msRow.appendChild(msLabel)
        const unitWrapper = document.createElement("div")
        unitWrapper.className = "unit-wrapper"
        const msInput = document.createElement("input")
        msInput.type = "number"
        msInput.value = variantState.values.msPerShot || Math.round(60000 / weaponConfig.ms_per_shot)
        msInput.placeholder = "rounds/min"
        msInput.className = "unit-input"
        const unitLabel = document.createElement("span")
        unitLabel.className = "unit-label"
        unitLabel.textContent = "rpm"
        unitWrapper.appendChild(msInput)
        unitWrapper.appendChild(unitLabel)
        msRow.appendChild(unitWrapper)
        newContainer.appendChild(msRow)
        
        // bullet amount
        const bulletRow = document.createElement("div")
        bulletRow.className = "input-row"
        const bulletLabel = document.createElement("label")
        bulletLabel.textContent = "Bullet Amount"
        bulletRow.appendChild(bulletLabel)
        const bulletInput = document.createElement("input")
        bulletInput.type = "number"
        bulletInput.value = variantState.values.bulletAmount || weaponConfig.bullet_amount
        bulletInput.placeholder = "bullet amount"
        bulletRow.appendChild(bulletInput)
        newContainer.appendChild(bulletRow)
        
        // scaling factor
        const scalingRow = document.createElement("div")
        scalingRow.className = "input-row"
        const scalingLabel = document.createElement("label")
        scalingLabel.textContent = "Scaling Factor"
        scalingRow.appendChild(scalingLabel)
        const scalingInput = document.createElement("input")
        scalingInput.type = "number"
        scalingInput.step = "0.1"
        scalingInput.value = variantState.values.scalingFactor || weaponConfig.scaling_factor
        scalingInput.placeholder = "scaling factor"
        scalingRow.appendChild(scalingInput)
        newContainer.appendChild(scalingRow)
        
        // reload timeout
        const reloadRow = document.createElement("div")
        reloadRow.className = "input-row"
        const reloadLabel = document.createElement("label")
        reloadLabel.textContent = "Reload Timeout"
        reloadRow.appendChild(reloadLabel)
        const reloadWrapper = document.createElement("div")
        reloadWrapper.className = "unit-wrapper"
        const reloadInput = document.createElement("input")
        reloadInput.type = "number"
        reloadInput.value = variantState.values.reloadTimeout || weaponConfig.reload_timeout
        reloadInput.placeholder = "reload timeout"
        reloadInput.className = "unit-input"
        const reloadUnitLabel = document.createElement("span")
        reloadUnitLabel.className = "unit-label"
        reloadUnitLabel.textContent = "ms"
        reloadWrapper.appendChild(reloadInput)
        reloadWrapper.appendChild(reloadUnitLabel)
        reloadRow.appendChild(reloadWrapper)
        newContainer.appendChild(reloadRow)
        
        // jitter
        const jitterRow = document.createElement("div")
        jitterRow.className = "input-row"
        const jitterLabel = document.createElement("label")
        jitterLabel.textContent = "Jitter"
        jitterRow.appendChild(jitterLabel)
    
        const jitterContainer = document.createElement("div")
        jitterContainer.className = "jitter-container"
    
        const jitterInputs = document.createElement("div")
        jitterInputs.className = "jitter-inputs"
    
        const createJitterInput = () => {
          const wrapper = document.createElement("div")
          wrapper.className = "unit-wrapper"
          const input = document.createElement("input")
          input.type = "number"
          input.className = "unit-input"
          input.min = "0"
          const unitLabel = document.createElement("span")
          unitLabel.className = "unit-label"
          unitLabel.textContent = "%"
          wrapper.appendChild(input)
          wrapper.appendChild(unitLabel)
          return wrapper
        }
    
        const jitterX = createJitterInput()
        const jitterY = createJitterInput()
        const [jitterXInput, jitterYInput] = [jitterX.querySelector('input'), jitterY.querySelector('input')]
        
        const linkBtn = document.createElement("button")
        linkBtn.className = "link-button linked"
        linkBtn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M8 11h8v2H8z"/><path d="M7 7h2v10H7zm8 0h2v10h-2z"/></svg>`
        
        let isLinked = true
        jitterXInput.value = variantState.values.jitterX || weaponConfig.jitter[0]
        jitterYInput.value = variantState.values.jitterY || weaponConfig.jitter[1]
        
        const updateLinkedState = () => {
          if (isLinked) {
            jitterYInput.value = jitterXInput.value
            jitterY.style.display = 'none'
            linkBtn.classList.add('linked')
          } else {
            jitterY.style.display = 'block'
            linkBtn.classList.remove('linked')
          }
        }
        
        linkBtn.addEventListener('click', () => {
          isLinked = !isLinked
          updateLinkedState()
        })
        
        jitterXInput.addEventListener('input', () => {
          if (isLinked) jitterYInput.value = jitterXInput.value
        })
    
        jitterInputs.appendChild(jitterX)
        jitterInputs.appendChild(jitterY)
        jitterContainer.appendChild(jitterInputs)
        jitterContainer.appendChild(linkBtn)
        jitterRow.appendChild(jitterContainer)
        newContainer.appendChild(jitterRow)
        
        updateLinkedState()
        
        const originalValues = {
          msPerShot: Math.round(60000 / weaponConfig.ms_per_shot),
          bulletAmount: weaponConfig.bullet_amount,
          scalingFactor: weaponConfig.scaling_factor,
          reloadTimeout: weaponConfig.reload_timeout,
          jitter: `${weaponConfig.jitter[0]},${weaponConfig.jitter[1]}`
        }
    
        const inputs = [msInput, bulletInput, scalingInput, reloadInput, jitterXInput, jitterYInput]
        let hasUnsavedChanges = false
        let warningToast = null
    
        const checkInputValue = (input) => {
          let originalValue;
          switch(input) {
            case msInput: originalValue = originalValues.msPerShot; break;
            case bulletInput: originalValue = originalValues.bulletAmount; break;
            case scalingInput: originalValue = originalValues.scalingFactor; break;
            case reloadInput: originalValue = originalValues.reloadTimeout; break;
            case jitterXInput: originalValue = originalValues.jitter.split(",")[0]; break;
            case jitterYInput: originalValue = originalValues.jitter.split(",")[1]; break;
          }
          
          const hasChanged = input.value != originalValue;
          const inputId = getInputId(input);
          
          if (!hasChanged) {
            input.classList.remove('unsaved');
            variantState.unsavedStates[inputId] = false;
          } else {
            input.classList.add('unsaved');
            variantState.unsavedStates[inputId] = true;
          }

          checkVariantState(activeVariant)
          const hasAnyUnsaved = inputs.some(i => i.classList.contains('unsaved'));
          variantState.hasUnsavedChanges = hasAnyUnsaved;

          if (!hasAnyUnsaved) {
            warningToast?.remove();
            warningToast = null;
            variantState.warningToast = null;
            hasUnsavedChanges = false;
          } else if (!warningToast && hasAnyUnsaved) {
            warningToast = showToast('You have unsaved changes', 'warning', null, true);
            hasUnsavedChanges = true;
            variantState.warningToast = warningToast;
          }

          if (input.classList.contains('invalid')) {
            return;
          }
        }
    
        function validateInput(input, min, max) {
          const value = Number(input.value);
          const wasInvalid = input.classList.contains('invalid');
          const isInvalid = isNaN(value) || value < min || value > max
          
          input.classList.toggle('invalid', isInvalid)
          const inputId = getInputId(input)
          variantState.invalidStates[inputId] = isInvalid       
          checkVariantState(activeVariant)
          
          return !isInvalid
        }
    
        inputs.forEach(input => {
          input.addEventListener('input', () => {
            checkInputValue(input);
            const inputId = getInputId(input)
            variantState.values[inputId] = input.value
            variantState.unsavedStates[inputId] = input.classList.contains('unsaved')
            variantState.invalidStates[inputId] = input.classList.contains('invalid')
            switch(input) {
              case msInput:
                validateInput(input, 1, 2000);
                break;
              case bulletInput:
                validateInput(input, 1, 300);
                break;
              case scalingInput:
                validateInput(input, 0.1, 10.0);
                break;
              case reloadInput:
                validateInput(input, 0, 5000);
                break;
              case jitterXInput:
              case jitterYInput:
                validateInput(input, 0, 50);
                break;
            }
          });
          input.addEventListener('change', () => {
            checkInputValue(input);
            const inputId = getInputId(input)
            variantState.unsavedStates[inputId] = input.classList.contains('unsaved')
            variantState.invalidStates[inputId] = input.classList.contains('invalid')
          });
        });

        function getInputId(input) {
          switch(input) {
            case msInput: return 'msPerShot'
            case bulletInput: return 'bulletAmount'
            case scalingInput: return 'scalingFactor'
            case reloadInput: return 'reloadTimeout'
            case jitterXInput: return 'jitterX'
            case jitterYInput: return 'jitterY'
          }
        }

        inputs.forEach(input => {
          const inputId = getInputId(input)
          if (variantState.unsavedStates[inputId]) {
            input.classList.add('unsaved')
          }
          if (variantState.invalidStates[inputId]) {
            input.classList.add('invalid')
          }
        })
    
        const actionsContainer = document.createElement("div")
        actionsContainer.className = "actions-container"

        const patternIndicator = document.createElement("div")
        patternIndicator.className = "pattern-indicator"
        if (weaponConfig.pattern && weaponConfig.pattern.length > 0) {
          patternIndicator.textContent = "Pattern Recorded"
          patternIndicator.classList.add("recorded")
        } else {
          patternIndicator.textContent = "No Pattern"
          patternIndicator.classList.add("no-pattern")
        }
        actionsContainer.appendChild(patternIndicator)

        const btnContainer = document.createElement("div")
        btnContainer.className = "btn-container"
        
        // Record Pattern button
        const recordBtn = document.createElement("button")
        recordBtn.className = "button"
        recordBtn.textContent = "Record"
        recordBtn.addEventListener("click", async () => {
          recordBtn.disabled = true
          let unsubscribe
          try {
            unsubscribe = await listen("bullet-count", (event) => {
              const count = event.payload
              recordBtn.textContent = `Recording... (${count} bullets)`
            })
          } catch (err) {
            console.error("Error subscribing to bullet count", err)
          }
          try {
            const newPattern = await invoke("record_weapon_pattern", { game: currentGame, weapon: activeVariant })
            patternIndicator.textContent = "Recorded"
            patternIndicator.style.color = "lightgreen"
            weaponConfig.pattern = newPattern
            recordBtn.textContent = "Record Pattern"
          } catch (error) {
            console.error(error)
            recordBtn.textContent = "Record"
            showToast('Failed to record pattern', 'error', error.toString())
          }
          if (unsubscribe) {
            unsubscribe()
          }
          recordBtn.disabled = false
        })
        btnContainer.appendChild(recordBtn)
        
        // Delete Pattern button
        const deleteBtn = document.createElement("button")
        deleteBtn.className = "button"
        deleteBtn.textContent = "Delete"
        deleteBtn.addEventListener("click", async () => {
          deleteBtn.disabled = true
          deleteBtn.textContent = "Deleting..."
          try {
            await invoke("delete_weapon_pattern", { game: currentGame, weapon: activeVariant })
            patternIndicator.textContent = "No Pattern"
            patternIndicator.style.color = "salmon"
            weaponConfig.pattern = []
            deleteBtn.textContent = "Delete Pattern"
          } catch (error) {
            console.error(error)
            deleteBtn.textContent = "Delete"
            showToast('Failed to delete pattern', 'error', error.toString())
          }
          deleteBtn.disabled = false
        })
        btnContainer.appendChild(deleteBtn)
        
        // Save Config button
        const saveBtn = document.createElement("button")
        saveBtn.className = "button"
        saveBtn.textContent = "Save"
        saveBtn.addEventListener("click", async () => {
          saveBtn.disabled = true
          saveBtn.textContent = "Saving..."

          const weaponBaseName = getWeaponBaseName(activeVariant)
          const weaponType = getWeaponType(activeVariant)
          const fullWeaponName = getFullWeaponName(weaponBaseName, weaponType)

          try {
            const rpm = Number(msInput.value)
            if (rpm <= 0) throw new Error("Invalid RPM value")
        
            const newConfig = {
              ms_per_shot: rpm,
              bullet_amount: Number(bulletInput.value),
              scaling_factor: Number(scalingInput.value),
              reload_timeout: Number(reloadInput.value),
              jitter: [Number(jitterXInput.value), Number(isLinked ? jitterXInput.value : jitterYInput.value)]
            }
            
            const result = await invoke("update_weapon_config", { 
              game: currentGame, 
              weapon: fullWeaponName, 
              config: newConfig 
            })
        
            if (result !== "ok") {
              throw new Error("Failed to save config")
            }
        
            const msPerShot = Math.round(60000 / rpm)
            config.weapons[fullWeaponName] = {
              ...config.weapons[fullWeaponName],
              ms_per_shot: msPerShot,
              bullet_amount: newConfig.bullet_amount,
              scaling_factor: newConfig.scaling_factor,
              reload_timeout: newConfig.reload_timeout,
              jitter: newConfig.jitter
            }
        
            saveBtn.textContent = "Saved"
            hasUnsavedChanges = false
            warningToast?.remove()
            warningToast = null
            
            Object.assign(originalValues, {
              msPerShot: rpm,
              bulletAmount: newConfig.bullet_amount,
              scalingFactor: newConfig.scaling_factor,
              reloadTimeout: newConfig.reload_timeout,
              jitter: `${newConfig.jitter[0]},${newConfig.jitter[1]}`
            })
            
            inputs.forEach(input => input.classList.remove('unsaved'))
        
            if (variantState.persistentStateToast) {
              variantState.persistentStateToast.remove()
              variantState.persistentStateToast = null
            }
          } catch (error) {
            console.error(error)
            saveBtn.textContent = "Save"
            showToast('Failed to save config', 'error', error.toString())
          }
          saveBtn.disabled = false
        })
        btnContainer.appendChild(saveBtn)
        
        actionsContainer.appendChild(btnContainer)
        newContainer.appendChild(actionsContainer)
      }
      updateConfigContainer(weapon)    
      list.appendChild(card)
    })
  }
  
  renderWeaponList()
}

export function initWeaponSearch(config, currentGame) {
  const searchInput = document.getElementById("weapon-search")
  searchInput.addEventListener("input", () => {
    const searchText = searchInput.value.toLowerCase()
    document.querySelectorAll('.weapon-card').forEach(card => {
      const weaponName = card.querySelector('.weapon-title h3').textContent.toLowerCase()
      card.style.display = weaponName.includes(searchText) ? '' : 'none'
    })
  })
}
