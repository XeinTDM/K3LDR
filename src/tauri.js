export async function getGameConfig(gameName) {
    try {
      const filename = `/games/${gameName.toLowerCase().replace(' ', '_')}.json`
      const res = await fetch(filename)
      if (!res.ok) throw new Error("File not found")
      return await res.json()
    } catch (error) {
      return {
        weapons: {
          "ak47_auto": {
            ms_per_shot: 100,
            bullet_amount: 30,
            scaling_factor: 1.0,
            reload_timeout: 2000,
            jitter: [5, 5],
            pattern: []
          }
        },
        attachments: null
      }
    }
  }
  
