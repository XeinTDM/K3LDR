#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

use serde::{Serialize, Deserialize};
use std::sync::mpsc;
use std::time::{Instant, Duration};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use tauri::{Emitter, Manager};

#[derive(Serialize, Deserialize)]
struct MouseEvent {
    x: i32,
    y: i32,
    timestamp: u128,
}

pub type Pattern = Vec<[f64; 2]>;

#[derive(Serialize, Deserialize)]
struct WeaponConfig {
    ms_per_shot: u32,
    bullet_amount: u32,
    scaling_factor: f64,
    reload_timeout: u32,
    jitter: [i32; 2],
    pattern: Pattern,
}

#[derive(Serialize, Deserialize)]
struct GameConfig {
    weapons: HashMap<String, WeaponConfig>,
    attachments: Option<serde_json::Value>
}

fn get_game_file(game: String, app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let mut config_dir = app.path().config_dir().map_err(|e| e.to_string())?;
    config_dir.push("games");
    fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;
    let filename = game.to_lowercase().replace(" ", "_") + ".json";
    config_dir.push(filename);
    Ok(config_dir)
}

fn ensure_game_config(game_file: &PathBuf) -> Result<GameConfig, String> {
    if !game_file.exists() {
        let default_config = GameConfig {
            weapons: HashMap::from([(
                "ak47_auto".to_string(),
                WeaponConfig {
                    ms_per_shot: 100,
                    bullet_amount: 30,
                    scaling_factor: 1.0,
                    reload_timeout: 2000,
                    jitter: [0, 0],
                    pattern: Vec::new(),
                }
            )]),
            attachments: None,
        };
        let file = fs::File::create(&game_file).map_err(|e| e.to_string())?;
        serde_json::to_writer_pretty(file, &default_config).map_err(|e| e.to_string())?;
        return Ok(default_config);
    }
    let file = fs::File::open(&game_file).map_err(|e| e.to_string())?;
    serde_json::from_reader(file).map_err(|e| e.to_string())
}

#[tauri::command]
fn record_weapon_pattern(game: String, weapon: String, app: tauri::AppHandle) -> Result<Pattern, String> {
    let game_file = get_game_file(game.clone(), &app)?;
    let mut config = ensure_game_config(&game_file)?;
    let weapon_config = config.weapons.get_mut(&weapon).ok_or("Weapon not found".to_string())?;
    
    let ms_per_shot = weapon_config.ms_per_shot;
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        rdev::listen(move |event| {
            let _ = tx.send(event);
        }).unwrap();
    });
    let mut pattern: Pattern = Vec::new();
    let mut recording = false;
    let mut left_down = false;
    let mut right_down = false;
    let mut bullet_count: u32 = 0;
    let mut last_shot_time = Instant::now();
    loop {
        match rx.recv_timeout(Duration::from_millis(10)) {
            Ok(event) => {
                match event.event_type {
                    rdev::EventType::ButtonPress(button) => {
                        if button == rdev::Button::Left {
                            left_down = true;
                        } else if button == rdev::Button::Right {
                            right_down = true;
                        }
                        if left_down && right_down && !recording {
                            recording = true;
                            last_shot_time = Instant::now();
                        }
                    },
                    rdev::EventType::ButtonRelease(button) => {
                        if button == rdev::Button::Left {
                            left_down = false;
                        } else if button == rdev::Button::Right {
                            right_down = false;
                        }
                        if recording && (!left_down || !right_down) {
                            break;
                        }
                    },
                    rdev::EventType::MouseMove { x, y } => {
                        if recording {
                            pattern.push([x as f64, y as f64]);
                        }
                    },
                    _ => {}
                }
            },
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                if recording && left_down {
                    let now = Instant::now();
                    if now.duration_since(last_shot_time) >= Duration::from_millis(ms_per_shot as u64) {
                        bullet_count += 1;
                        last_shot_time = now;
                        app.emit("bullet-count", bullet_count).map_err(|e| e.to_string())?;
                    }
                }
            },
            Err(e) => return Err(e.to_string()),
        }
    }
    weapon_config.pattern = pattern.clone();
    let file = fs::File::create(&game_file).map_err(|e| e.to_string())?;
    serde_json::to_writer_pretty(file, &config).map_err(|e| e.to_string())?;
    Ok(pattern)
}

#[tauri::command]
fn delete_weapon_pattern(game: String, weapon: String, app: tauri::AppHandle) -> Result<(), String> {
    let game_file = get_game_file(game.clone(), &app)?;
    let mut config = ensure_game_config(&game_file)?;
    let weapon_config = config.weapons.get_mut(&weapon).ok_or("Weapon not found".to_string())?;
    weapon_config.pattern = Vec::new();
    let file = fs::File::create(&game_file).map_err(|e| e.to_string())?;
    serde_json::to_writer_pretty(file, &config).map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Serialize, Deserialize)]
struct NewWeaponConfig {
    ms_per_shot: u32,
    bullet_amount: u32,
    scaling_factor: f64,
    reload_timeout: u32,
    jitter: Vec<i32>
}

#[tauri::command(rename_all = "camelCase")]
fn update_weapon_config(
  game: String,
  weapon: String,
  config: NewWeaponConfig,
  app: tauri::AppHandle
) -> Result<&'static str, String> {
    let game_file = get_game_file(game.clone(), &app)?;
    let mut config_data = ensure_game_config(&game_file)?;

    let weapon_config = config_data.weapons.get_mut(&weapon)
        .ok_or_else(|| "Weapon not found".to_string())?;

    let ms_per_shot = if config.ms_per_shot > 0 {
        60000 / config.ms_per_shot
    } else {
        return Err("Invalid RPM value".to_string());
    };

    weapon_config.ms_per_shot = ms_per_shot;
    weapon_config.bullet_amount = config.bullet_amount;
    weapon_config.scaling_factor = config.scaling_factor;
    weapon_config.reload_timeout = config.reload_timeout;
    if config.jitter.len() >= 2 {
        weapon_config.jitter = [config.jitter[0], config.jitter[1]];
    }

    if let Some(parent) = game_file.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    fs::write(
        &game_file,
        serde_json::to_string_pretty(&config_data).map_err(|e| e.to_string())?
    ).map_err(|e| e.to_string())?;

    Ok("ok")
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![record_weapon_pattern, delete_weapon_pattern, update_weapon_config])
        .setup(|_app| {
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
