//! The system media transport controls session (the same source as the volume flyout).
use super::com::error;
use crate::types::{MediaAction, MediaState};
use base64::Engine;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as Manager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
};
use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};

const MAX_ART_BYTES: u64 = 4 * 1024 * 1024;

fn current_session() -> Result<Option<Session>, String> {
    let manager = Manager::RequestAsync()
        .and_then(|operation| operation.get())
        .map_err(|e| error("open media sessions", e))?;
    // An error here means that nothing is currently publishing a session.
    Ok(manager.GetCurrentSession().ok())
}

fn read_art(reference: IRandomAccessStreamReference) -> Option<String> {
    let stream = reference.OpenReadAsync().ok()?.get().ok()?;
    let size = stream.Size().ok()?;
    if size == 0 || size > MAX_ART_BYTES {
        return None;
    }
    let input = stream.GetInputStreamAt(0).ok()?;
    let reader = DataReader::CreateDataReader(&input).ok()?;
    reader.LoadAsync(size as u32).ok()?.get().ok()?;
    let mut bytes = vec![0u8; size as usize];
    reader.ReadBytes(&mut bytes).ok()?;
    let mime = if bytes.starts_with(&[0x89, b'P', b'N', b'G']) {
        "image/png"
    } else if bytes.starts_with(&[0xff, 0xd8]) {
        "image/jpeg"
    } else {
        return None;
    };
    Some(format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(bytes)
    ))
}

pub fn media_state() -> Result<Option<MediaState>, String> {
    let Some(session) = current_session()? else {
        return Ok(None);
    };
    let Ok(properties) = session.TryGetMediaPropertiesAsync().and_then(|o| o.get()) else {
        return Ok(None);
    };
    let text = |value: windows::core::Result<windows::core::HSTRING>| {
        value.map(|v| v.to_string()).unwrap_or_default()
    };
    let info = session
        .GetPlaybackInfo()
        .map_err(|e| error("read playback", e))?;
    let controls = info.Controls().ok();
    Ok(Some(MediaState {
        title: text(properties.Title()),
        artist: text(properties.Artist()),
        album: text(properties.AlbumTitle()),
        playing: info.PlaybackStatus().is_ok_and(|s| s == Status::Playing),
        source: text(session.SourceAppUserModelId()),
        art: properties.Thumbnail().ok().and_then(read_art),
        can_next: controls
            .as_ref()
            .and_then(|c| c.IsNextEnabled().ok())
            .unwrap_or(false),
        can_previous: controls
            .as_ref()
            .and_then(|c| c.IsPreviousEnabled().ok())
            .unwrap_or(false),
    }))
}

/// Returns whether the player accepted the request.
pub fn media_control(action: MediaAction) -> Result<bool, String> {
    let Some(session) = current_session()? else {
        return Ok(false);
    };
    match action {
        MediaAction::Toggle => session.TryTogglePlayPauseAsync(),
        MediaAction::Next => session.TrySkipNextAsync(),
        MediaAction::Previous => session.TrySkipPreviousAsync(),
    }
    .and_then(|operation| operation.get())
    .map_err(|e| error("control playback", e))
}
