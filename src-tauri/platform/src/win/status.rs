//! Power and connectivity.
use super::com::error;
use crate::types::{Battery, NetworkStatus};
use windows::Networking::Connectivity::{NetworkConnectivityLevel, NetworkInformation};
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

pub fn battery() -> Battery {
    let mut status = SYSTEM_POWER_STATUS::default();
    // SAFETY: `status` is a valid out-pointer.
    if unsafe { GetSystemPowerStatus(&mut status) }.is_err() {
        return Battery::default();
    }
    // Bit 128 means "no system battery"; 255 means "unknown".
    let present = status.BatteryFlag != 255 && status.BatteryFlag & 128 == 0;
    Battery {
        present,
        percent: (present && status.BatteryLifePercent <= 100).then_some(status.BatteryLifePercent),
        charging: present && status.BatteryFlag & 8 != 0,
        on_ac: status.ACLineStatus == 1,
        seconds_remaining: (present && status.BatteryLifeTime != u32::MAX)
            .then_some(status.BatteryLifeTime),
    }
}

pub fn network_status() -> Result<NetworkStatus, String> {
    // No profile (an error here) simply means there is no connection.
    let Ok(profile) = NetworkInformation::GetInternetConnectionProfile() else {
        return Ok(NetworkStatus {
            connectivity: "offline".into(),
            ..Default::default()
        });
    };
    let level = profile
        .GetNetworkConnectivityLevel()
        .map_err(|e| error("read connectivity", e))?;
    let connectivity = if level == NetworkConnectivityLevel::InternetAccess {
        "internet"
    } else if level == NetworkConnectivityLevel::None {
        "offline"
    } else {
        "limited"
    };
    Ok(NetworkStatus {
        connectivity: connectivity.into(),
        name: profile.ProfileName().ok().map(|n| n.to_string()),
        wireless: profile.IsWlanConnectionProfile().unwrap_or(false),
    })
}
