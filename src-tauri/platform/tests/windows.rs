//! Integration tests against the real operating system (run on the Windows CI runner).
//! Hardware-dependent calls only need to return cleanly, because CI has no battery,
//! sound card or media player.
#![cfg(windows)]
use hearth_platform as platform;
use std::sync::atomic::AtomicBool;
use std::time::{Duration, Instant};

#[test]
fn discovers_installed_apps() {
    let started = Instant::now();
    let apps = platform::list_apps().expect("discovery");
    println!("discovered {} apps in {:?}", apps.len(), started.elapsed());
    assert!(apps.len() > 5, "only {} apps", apps.len());
    assert!(
        apps.iter().any(|a| a.exe.is_some()),
        "no executable targets resolved"
    );
}

#[test]
fn extracts_real_icons() {
    let apps = platform::list_apps().expect("discovery");
    let sample: Vec<_> = apps.iter().take(15).collect();
    let rendered = sample
        .iter()
        .filter(|a| {
            platform::app_icon(&a.id, 64)
                .is_ok_and(|url| url.starts_with("data:image/png;base64,") && url.len() > 200)
        })
        .count();
    println!("rendered {rendered}/{} icons", sample.len());
    assert!(rendered * 2 > sample.len());
}

#[test]
fn launches_a_program_and_sees_its_window() {
    let apps = platform::list_apps().expect("discovery");
    let target = apps
        .iter()
        .find(|a| {
            a.exe
                .as_deref()
                .is_some_and(|e| e.to_lowercase().ends_with("notepad.exe"))
        })
        .or_else(|| apps.iter().find(|a| a.name.eq_ignore_ascii_case("notepad")))
        .or_else(|| {
            apps.iter()
                .find(|a| a.name.eq_ignore_ascii_case("character map"))
        });
    let Some(app) = target else {
        panic!(
            "no safe test program among: {:?}",
            apps.iter().map(|a| &a.name).collect::<Vec<_>>()
        );
    };
    println!("launching {} ({})", app.name, app.id);
    platform::launch_app(&app.id).expect("launch");
    let wanted = app.name.to_lowercase();
    let deadline = Instant::now() + Duration::from_secs(20);
    loop {
        let running = platform::running_apps();
        let seen = running.iter().any(|r| {
            r.title.to_lowercase().contains(&wanted)
                || (r.exe.is_some()
                    && r.exe.as_deref().map(str::to_lowercase)
                        == app.exe.as_deref().map(str::to_lowercase))
        });
        if seen {
            break;
        }
        assert!(
            Instant::now() < deadline,
            "window never appeared: {running:?}"
        );
        std::thread::sleep(Duration::from_millis(500));
    }
}

#[test]
fn opening_a_missing_item_is_an_error_not_a_crash() {
    assert!(platform::app_icon("Hearthdock.DoesNotExist", 64).is_err());
    assert!(platform::open_settings_page("https://example.com").is_err());
}

#[test]
fn hardware_queries_return_cleanly() {
    println!("battery: {:?}", platform::battery());
    println!("volume: {:?}", platform::volume());
    println!("network: {:?}", platform::network_status());
    println!(
        "media: {:?}",
        platform::media_state().map(|m| m.map(|s| s.title))
    );
}

#[test]
fn loopback_capture_stops_when_asked() {
    let stop = AtomicBool::new(false);
    let started = Instant::now();
    let mut callbacks = 0;
    let result = platform::capture_loopback(&stop, |_, rate| {
        assert!(rate > 0);
        callbacks += 1;
        if started.elapsed() > Duration::from_millis(300) {
            stop.store(true, std::sync::atomic::Ordering::Relaxed);
        }
    });
    // A runner without a sound device reports an error, which is also acceptable.
    println!("loopback: {result:?}, callbacks: {callbacks}");
}
