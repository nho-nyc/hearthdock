//! Runs loopback capture only while at least one window is showing a visualizer.
use crate::state::{lock, AppState};
use hearth_core::spectrum::{Analyzer, FFT_SIZE};
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

pub fn subscribe(app: &AppHandle, label: &str) {
    let state = app.state::<AppState>();
    let mut subscribers = lock(&state.visualizer_subscribers);
    subscribers.insert(label.to_string());
    let mut running = lock(&state.visualizer_stop);
    if running.is_none() {
        let stop = Arc::new(AtomicBool::new(false));
        *running = Some(stop.clone());
        let app = app.clone();
        std::thread::spawn(move || run(app, stop));
    }
}

pub fn unsubscribe(app: &AppHandle, label: &str) {
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let mut subscribers = lock(&state.visualizer_subscribers);
    subscribers.remove(label);
    if subscribers.is_empty() {
        if let Some(stop) = lock(&state.visualizer_stop).take() {
            stop.store(true, Ordering::Relaxed);
        }
    }
}

fn run(app: AppHandle, stop: Arc<AtomicBool>) {
    let analyzer = Analyzer::new();
    // Only the latest FFT window ever exists, in memory.
    let mut recent: VecDeque<f32> = VecDeque::with_capacity(FFT_SIZE);
    let mut last_audio = Instant::now();
    let mut last_frame = Instant::now();
    let result = hearth_platform::capture_loopback(&stop, |samples, rate| {
        if !samples.is_empty() {
            last_audio = Instant::now();
            recent.extend(samples.iter().copied());
        } else if last_audio.elapsed() > Duration::from_millis(150) {
            // Loopback delivers nothing during silence.
            recent.clear();
        }
        while recent.len() > FFT_SIZE {
            recent.pop_front();
        }
        let state = app.state::<AppState>();
        let config = state.config();
        let interval = Duration::from_millis(u64::from(1000 / config.performance.visualizer_fps));
        if last_frame.elapsed() < interval {
            return;
        }
        last_frame = Instant::now();
        let frame = analyzer.analyze(
            recent.make_contiguous(),
            rate,
            config.visualizer.bar_count as usize,
        );
        let targets: Vec<String> = lock(&state.visualizer_subscribers)
            .iter()
            .cloned()
            .collect();
        for target in targets {
            let _ = app.emit_to(target.as_str(), "visualizer-frame", &frame);
        }
    });
    if let Err(e) = result {
        log::warn!("visualizer stopped: {e}");
        let _ = app.emit("visualizer-error", e);
        // Allow the next subscription to start a fresh capture.
        let state = app.state::<AppState>();
        let mut running = lock(&state.visualizer_stop);
        if running.as_ref().is_some_and(|s| Arc::ptr_eq(s, &stop)) {
            *running = None;
        }
    }
}
