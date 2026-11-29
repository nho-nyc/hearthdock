//! Turns a window of audio samples into display bands. Samples are never stored.
use rustfft::{num_complex::Complex, Fft, FftPlanner};
use serde::Serialize;
use std::sync::Arc;

pub const FFT_SIZE: usize = 2048;
pub const WAVE_POINTS: usize = 96;
const MIN_HZ: f32 = 40.0;
const MAX_HZ: f32 = 16_000.0;
const FLOOR_DB: f32 = -70.0;

#[derive(Clone, Debug, Serialize, Default)]
pub struct Frame {
    /// 0..1 per band, low to high frequency.
    pub bands: Vec<f32>,
    /// -1..1 downsampled waveform.
    pub wave: Vec<f32>,
}

pub struct Analyzer {
    fft: Arc<dyn Fft<f32>>,
    window: Vec<f32>,
}

impl Default for Analyzer {
    fn default() -> Self {
        Self::new()
    }
}

impl Analyzer {
    pub fn new() -> Self {
        let window = (0..FFT_SIZE)
            .map(|i| {
                let phase = std::f32::consts::TAU * i as f32 / (FFT_SIZE - 1) as f32;
                0.5 - 0.5 * phase.cos()
            })
            .collect();
        Self {
            fft: FftPlanner::new().plan_fft_forward(FFT_SIZE),
            window,
        }
    }

    pub fn analyze(&self, samples: &[f32], sample_rate: u32, bands: usize) -> Frame {
        let mut buffer = vec![Complex::new(0.0f32, 0.0); FFT_SIZE];
        let recent = &samples[samples.len().saturating_sub(FFT_SIZE)..];
        for (i, &s) in recent.iter().enumerate() {
            let s = if s.is_finite() { s } else { 0.0 };
            buffer[i].re = s * self.window[i];
        }
        self.fft.process(&mut buffer);

        let bin_hz = sample_rate.max(1) as f32 / FFT_SIZE as f32;
        let top = MAX_HZ.min(sample_rate as f32 / 2.0).max(MIN_HZ * 2.0);
        let ratio = top / MIN_HZ;
        let bands = (0..bands)
            .map(|b| {
                let lo = MIN_HZ * ratio.powf(b as f32 / bands as f32);
                let hi = MIN_HZ * ratio.powf((b + 1) as f32 / bands as f32);
                let first = ((lo / bin_hz) as usize).clamp(1, FFT_SIZE / 2 - 1);
                let last = ((hi / bin_hz) as usize).clamp(first + 1, FFT_SIZE / 2);
                let peak = buffer[first..last]
                    .iter()
                    .map(|c| c.norm())
                    .fold(0.0, f32::max);
                // A full-scale sine through a Hann window peaks at FFT_SIZE / 4.
                let db = 20.0 * (peak / (FFT_SIZE as f32 / 4.0)).max(1e-9).log10();
                (1.0 - db / FLOOR_DB).clamp(0.0, 1.0)
            })
            .collect();

        let step = (recent.len() / WAVE_POINTS).max(1);
        let wave = recent
            .iter()
            .step_by(step)
            .take(WAVE_POINTS)
            .map(|s| {
                if s.is_finite() {
                    s.clamp(-1.0, 1.0)
                } else {
                    0.0
                }
            })
            .collect();
        Frame { bands, wave }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sine(hz: f32, rate: u32) -> Vec<f32> {
        (0..FFT_SIZE)
            .map(|i| (std::f32::consts::TAU * hz * i as f32 / rate as f32).sin())
            .collect()
    }

    #[test]
    fn silence_is_flat() {
        let frame = Analyzer::new().analyze(&vec![0.0; FFT_SIZE], 48_000, 24);
        assert!(frame.bands.iter().all(|&b| b == 0.0));
    }

    #[test]
    fn low_and_high_tones_land_in_different_bands() {
        let analyzer = Analyzer::new();
        let loudest = |hz| {
            let frame = analyzer.analyze(&sine(hz, 48_000), 48_000, 24);
            (0..24)
                .max_by(|&a, &b| frame.bands[a].total_cmp(&frame.bands[b]))
                .unwrap()
        };
        assert!(loudest(100.0) < 8);
        assert!(loudest(8_000.0) > 16);
    }

    #[test]
    fn tolerates_bad_input() {
        let frame = Analyzer::new().analyze(&[f32::NAN, f32::INFINITY], 0, 8);
        assert_eq!(frame.bands.len(), 8);
        assert!(frame.bands.iter().chain(&frame.wave).all(|v| v.is_finite()));
    }
}
