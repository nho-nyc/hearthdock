use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunningApp {
    /// AppUserModelID of the window or process, when it has one.
    pub aumid: Option<String>,
    pub exe: Option<String>,
    pub title: String,
    pub windows: u32,
    /// Native handle of the front-most window.
    #[serde(skip)]
    pub handle: isize,
}

#[derive(Clone, Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Battery {
    pub present: bool,
    pub percent: Option<u8>,
    pub charging: bool,
    pub on_ac: bool,
    pub seconds_remaining: Option<u32>,
}

#[derive(Clone, Debug, Serialize)]
pub struct Volume {
    /// 0..1
    pub level: f32,
    pub muted: bool,
}

#[derive(Clone, Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NetworkStatus {
    /// "internet", "limited" or "offline".
    pub connectivity: String,
    pub name: Option<String>,
    pub wireless: bool,
}

#[derive(Clone, Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub playing: bool,
    pub source: String,
    /// `data:` URL, when the player provides artwork.
    pub art: Option<String>,
    pub can_next: bool,
    pub can_previous: bool,
}

#[derive(Clone, Copy, Debug)]
pub enum MediaAction {
    Toggle,
    Next,
    Previous,
}
