//! CPU, memory, disk and network sampling. None of this needs elevation.
use serde::Serialize;
use std::time::Instant;
use sysinfo::{CpuRefreshKind, Disks, MemoryRefreshKind, Networks, System};

#[derive(Clone, Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Disk {
    pub mount: String,
    pub total: u64,
    pub available: u64,
}

#[derive(Clone, Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    /// Percent across all logical processors.
    pub cpu: f32,
    pub memory_used: u64,
    pub memory_total: u64,
    pub disks: Vec<Disk>,
    /// Bytes per second since the previous sample, across non-loopback adapters.
    pub net_down: u64,
    pub net_up: u64,
}

pub struct Monitor {
    system: System,
    networks: Networks,
    disks: Disks,
    last_net: Instant,
    last_disks: Instant,
}

impl Default for Monitor {
    fn default() -> Self {
        Self::new()
    }
}

pub fn per_second(bytes: u64, seconds: f64) -> u64 {
    if seconds <= 0.0 {
        0
    } else {
        (bytes as f64 / seconds) as u64
    }
}

impl Monitor {
    pub fn new() -> Self {
        let mut system = System::new();
        system.refresh_cpu_specifics(CpuRefreshKind::nothing().with_cpu_usage());
        Self {
            system,
            networks: Networks::new_with_refreshed_list(),
            disks: Disks::new_with_refreshed_list(),
            last_net: Instant::now(),
            last_disks: Instant::now(),
        }
    }

    pub fn sample(&mut self) -> Snapshot {
        self.system
            .refresh_cpu_specifics(CpuRefreshKind::nothing().with_cpu_usage());
        self.system
            .refresh_memory_specifics(MemoryRefreshKind::nothing().with_ram());

        let elapsed = self.last_net.elapsed().as_secs_f64();
        self.last_net = Instant::now();
        self.networks.refresh(true);
        let (down, up) = self
            .networks
            .iter()
            .filter(|(name, _)| !is_loopback(name))
            .fold((0u64, 0u64), |(d, u), (_, n)| {
                (d + n.received(), u + n.transmitted())
            });

        // Disk capacity moves slowly; refreshing it every tick is wasted work.
        if self.last_disks.elapsed().as_secs() >= 60 {
            self.disks.refresh(true);
            self.last_disks = Instant::now();
        }

        Snapshot {
            cpu: self.system.global_cpu_usage().clamp(0.0, 100.0),
            memory_used: self.system.used_memory(),
            memory_total: self.system.total_memory(),
            disks: self
                .disks
                .iter()
                .filter(|d| d.total_space() > 0)
                .map(|d| Disk {
                    mount: d.mount_point().to_string_lossy().into_owned(),
                    total: d.total_space(),
                    available: d.available_space(),
                })
                .take(8)
                .collect(),
            net_down: per_second(down, elapsed),
            net_up: per_second(up, elapsed),
        }
    }
}

fn is_loopback(name: &str) -> bool {
    name == "lo" || name.to_ascii_lowercase().contains("loopback")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_rates() {
        assert_eq!(per_second(4000, 2.0), 2000);
        assert_eq!(per_second(4000, 0.0), 0);
    }

    #[test]
    fn samples_the_real_machine() {
        let mut monitor = Monitor::new();
        std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL);
        let snapshot = monitor.sample();
        assert!(snapshot.memory_total > 0);
        assert!(snapshot.memory_used <= snapshot.memory_total);
        assert!((0.0..=100.0).contains(&snapshot.cpu));
    }
}
