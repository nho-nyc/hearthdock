//! Endpoint volume and WASAPI loopback capture.
//!
//! Loopback reads what is being played on the default output device. The microphone
//! is never opened. Samples are handed to the caller in memory and then dropped.
use super::com::{error, Com};
use crate::types::Volume;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{
    eConsole, eRender, IAudioCaptureClient, IAudioClient, IMMDevice, IMMDeviceEnumerator,
    MMDeviceEnumerator, AUDCLNT_BUFFERFLAGS_SILENT, AUDCLNT_SHAREMODE_SHARED,
    AUDCLNT_STREAMFLAGS_LOOPBACK, WAVEFORMATEX, WAVEFORMATEXTENSIBLE,
};
use windows::Win32::System::Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL};

unsafe fn default_output() -> Result<IMMDevice, String> {
    let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
        .map_err(|e| error("open audio devices", e))?;
    enumerator
        .GetDefaultAudioEndpoint(eRender, eConsole)
        .map_err(|e| error("no audio output device", e))
}

unsafe fn endpoint_volume() -> Result<IAudioEndpointVolume, String> {
    default_output()?
        .Activate(CLSCTX_ALL, None)
        .map_err(|e| error("open volume control", e))
}

pub fn volume() -> Result<Volume, String> {
    let _com = Com::init();
    // SAFETY: plain COM calls on interfaces owned by this function.
    unsafe {
        let control = endpoint_volume()?;
        Ok(Volume {
            level: control
                .GetMasterVolumeLevelScalar()
                .map_err(|e| error("read volume", e))?,
            muted: control
                .GetMute()
                .map_err(|e| error("read mute", e))?
                .as_bool(),
        })
    }
}

pub fn set_volume(level: Option<f32>, muted: Option<bool>) -> Result<(), String> {
    let _com = Com::init();
    // SAFETY: a null event-context GUID is explicitly allowed.
    unsafe {
        let control = endpoint_volume()?;
        if let Some(level) = level.filter(|l| l.is_finite()) {
            control
                .SetMasterVolumeLevelScalar(level.clamp(0.0, 1.0), std::ptr::null())
                .map_err(|e| error("set volume", e))?;
        }
        if let Some(muted) = muted {
            control
                .SetMute(muted, std::ptr::null())
                .map_err(|e| error("set mute", e))?;
        }
    }
    Ok(())
}

#[derive(Clone, Copy)]
enum SampleKind {
    Float32,
    Int16,
}

const TAG_PCM: u16 = 1;
const TAG_FLOAT: u16 = 3;
const TAG_EXTENSIBLE: u16 = 0xfffe;

unsafe fn sample_kind(format: *const WAVEFORMATEX) -> Result<SampleKind, String> {
    let base = std::ptr::read_unaligned(format);
    let mut tag = base.wFormatTag;
    if tag == TAG_EXTENSIBLE {
        let extended = std::ptr::read_unaligned(format as *const WAVEFORMATEXTENSIBLE);
        let sub = extended.SubFormat;
        // The first field of the sub-format GUID is the classic format tag.
        tag = sub.data1 as u16;
    }
    let bits = base.wBitsPerSample;
    match (tag, bits) {
        (TAG_FLOAT, 32) => Ok(SampleKind::Float32),
        (TAG_PCM, 16) => Ok(SampleKind::Int16),
        _ => Err(format!("unsupported output format (tag {tag}, {bits} bit)")),
    }
}

/// Capture the output mix until `stop` is set. `on_samples` receives mono samples.
pub fn capture_loopback(
    stop: &AtomicBool,
    mut on_samples: impl FnMut(&[f32], u32),
) -> Result<(), String> {
    let _com = Com::init();
    // SAFETY: buffer pointers are only read between GetBuffer and ReleaseBuffer,
    // using the channel count and sample type of the format the client was opened with.
    unsafe {
        let client: IAudioClient = default_output()?
            .Activate(CLSCTX_ALL, None)
            .map_err(|e| error("open audio client", e))?;
        let format = client
            .GetMixFormat()
            .map_err(|e| error("read mix format", e))?;
        let described = sample_kind(format);
        let base = std::ptr::read_unaligned(format);
        let channels = usize::from(base.nChannels).max(1);
        let rate = base.nSamplesPerSec;
        let initialised = client.Initialize(
            AUDCLNT_SHAREMODE_SHARED,
            AUDCLNT_STREAMFLAGS_LOOPBACK,
            2_000_000, // 200 ms buffer, in 100 ns units
            0,
            format,
            None,
        );
        CoTaskMemFree(Some(format as *const _));
        let kind = described?;
        initialised.map_err(|e| error("start loopback", e))?;
        let capture: IAudioCaptureClient =
            client.GetService().map_err(|e| error("open capture", e))?;
        client.Start().map_err(|e| error("start capture", e))?;

        let mut mono: Vec<f32> = Vec::new();
        let result = loop {
            if stop.load(Ordering::Relaxed) {
                break Ok(());
            }
            std::thread::sleep(Duration::from_millis(15));
            mono.clear();
            let drained = drain(&capture, kind, channels, &mut mono);
            if let Err(e) = drained {
                // Typically the output device was removed or changed.
                break Err(e);
            }
            on_samples(&mono, rate);
        };
        let _ = client.Stop();
        result
    }
}

unsafe fn drain(
    capture: &IAudioCaptureClient,
    kind: SampleKind,
    channels: usize,
    mono: &mut Vec<f32>,
) -> Result<(), String> {
    while capture
        .GetNextPacketSize()
        .map_err(|e| error("read audio", e))?
        > 0
    {
        let mut data: *mut u8 = std::ptr::null_mut();
        let mut frames = 0u32;
        let mut flags = 0u32;
        capture
            .GetBuffer(&mut data, &mut frames, &mut flags, None, None)
            .map_err(|e| error("read audio", e))?;
        let silent = flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 != 0;
        for frame in 0..frames as usize {
            let mut sum = 0.0f32;
            if !silent && !data.is_null() {
                for channel in 0..channels {
                    let index = frame * channels + channel;
                    sum += match kind {
                        SampleKind::Float32 => {
                            std::ptr::read_unaligned((data as *const f32).add(index))
                        }
                        SampleKind::Int16 => {
                            f32::from(std::ptr::read_unaligned((data as *const i16).add(index)))
                                / 32768.0
                        }
                    };
                }
            }
            mono.push(sum / channels as f32);
        }
        capture
            .ReleaseBuffer(frames)
            .map_err(|e| error("release audio", e))?;
    }
    Ok(())
}
