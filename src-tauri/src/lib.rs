//! Application shell: plugin setup, command registration and lifecycle.
mod commands;
mod hotkey;
mod smoke;
mod state;
mod tray;
mod visualizer;
mod windows;

use state::AppState;
use tauri::{Manager, RunEvent};

pub fn run() {
    let built = tauri::Builder::default()
        // Must be first so a second launch exits before doing any work.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            windows::open_surface(app, windows::Surface::Settings);
        }))
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .max_file_size(1_000_000)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(hotkey::plugin())
        .invoke_handler(tauri::generate_handler![
            commands::config::get_config,
            commands::config::update_config,
            commands::config::reset_config,
            commands::config::export_config,
            commands::config::import_config,
            commands::config::add_widget,
            commands::config::update_widget,
            commands::config::remove_widget,
            commands::apps::list_apps,
            commands::apps::app_icon,
            commands::apps::launch_app,
            commands::apps::running_apps,
            commands::apps::activate_app,
            commands::apps::pin_path,
            commands::apps::pin_file,
            commands::apps::pin_icon,
            commands::apps::open_pin,
            commands::system::system_snapshot,
            commands::system::battery,
            commands::system::volume,
            commands::system::set_volume,
            commands::system::network_status,
            commands::system::media_state,
            commands::system::media_control,
            commands::system::visualizer_subscribe,
            commands::files::file_roots,
            commands::files::list_folder,
            commands::files::search_files,
            commands::files::recent_files,
            commands::files::preview_file,
            commands::files::open_file,
            commands::files::reveal_file,
            commands::shell::show_surface,
            commands::shell::hide_window,
            commands::shell::set_panel_size,
            commands::shell::open_windows_settings,
            commands::shell::app_info,
            commands::shell::get_autostart,
            commands::shell::set_autostart,
            commands::shell::open_log_folder,
            commands::shell::frontend_ready,
            commands::shell::report_frontend_error,
            commands::shell::quit,
        ])
        .setup(|app| {
            let state = AppState::load(app.handle())?;
            app.manage(state);
            tray::create(app.handle())?;
            windows::start_sync_worker(app.handle().clone());
            hotkey::apply(app.handle());
            commands::apps::scan_in_background(app.handle().clone());
            smoke::start(app.handle().clone());
            if !app.state::<AppState>().config().general.onboarded {
                windows::open_surface(app.handle(), windows::Surface::Settings);
            }
            log::info!("Hearthdock {} started", app.package_info().version);
            Ok(())
        })
        .on_window_event(windows::on_window_event)
        .build(tauri::generate_context!());

    let app = match built {
        Ok(app) => app,
        Err(e) => {
            eprintln!("Hearthdock could not start: {e}");
            std::process::exit(1);
        }
    };
    app.run(|app, event| match event {
        // Closing the last window must not quit: the tray owns the app's lifetime.
        RunEvent::ExitRequested {
            code: None, api, ..
        } => api.prevent_exit(),
        RunEvent::Exit => {
            if let Some(state) = app.try_state::<AppState>() {
                state.flush();
            }
        }
        _ => {}
    });
}
