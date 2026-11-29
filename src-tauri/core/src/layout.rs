//! Pure window-placement geometry, in physical pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Edge {
    Top,
    Bottom,
    Left,
    Right,
}

impl Edge {
    pub fn parse(text: &str) -> Edge {
        match text {
            "top" => Edge::Top,
            "left" => Edge::Left,
            "right" => Edge::Right,
            _ => Edge::Bottom,
        }
    }
}

/// Centre a panel along one edge of `area`, never larger than the area itself.
pub fn anchor(area: Rect, width: i32, height: i32, edge: Edge, margin: i32) -> Rect {
    let width = width.clamp(1, area.width.max(1));
    let height = height.clamp(1, area.height.max(1));
    let center_x = area.x + (area.width - width) / 2;
    let center_y = area.y + (area.height - height) / 2;
    let (x, y) = match edge {
        Edge::Top => (center_x, area.y + margin),
        Edge::Bottom => (center_x, area.y + area.height - height - margin),
        Edge::Left => (area.x + margin, center_y),
        Edge::Right => (area.x + area.width - width - margin, center_y),
    };
    Rect {
        x,
        y,
        width,
        height,
    }
}

/// Keep a saved window reachable: if too little of it is on any monitor (for
/// example one was unplugged), move it onto the first (primary) area.
pub fn rescue(window: Rect, areas: &[Rect]) -> Rect {
    const GRAB: i32 = 48;
    let reachable = areas.iter().any(|a| {
        let overlap_x = (window.x + window.width).min(a.x + a.width) - window.x.max(a.x);
        let overlap_y = (window.y + window.height).min(a.y + a.height) - window.y.max(a.y);
        overlap_x >= GRAB && overlap_y >= GRAB
    });
    match (reachable, areas.first()) {
        (false, Some(a)) => Rect {
            x: a.x + 48.min((a.width - window.width).max(0)),
            y: a.y + 48.min((a.height - window.height).max(0)),
            ..window
        },
        _ => window,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const AREA: Rect = Rect {
        x: 0,
        y: 0,
        width: 1920,
        height: 1040,
    };

    #[test]
    fn anchors_to_each_edge() {
        assert_eq!(
            anchor(AREA, 400, 80, Edge::Bottom, 8),
            Rect {
                x: 760,
                y: 952,
                width: 400,
                height: 80
            }
        );
        assert_eq!(anchor(AREA, 400, 80, Edge::Top, 0).y, 0);
        assert_eq!(anchor(AREA, 80, 400, Edge::Left, 8).x, 8);
        assert_eq!(anchor(AREA, 80, 400, Edge::Right, 8).x, 1832);
    }

    #[test]
    fn respects_monitor_offsets_and_size_limits() {
        let second = Rect {
            x: -1280,
            y: 100,
            width: 1280,
            height: 720,
        };
        let placed = anchor(second, 5000, 60, Edge::Bottom, 0);
        assert_eq!(
            placed,
            Rect {
                x: -1280,
                y: 760,
                width: 1280,
                height: 60
            }
        );
    }

    #[test]
    fn rescues_only_unreachable_windows() {
        let ok = Rect {
            x: 100,
            y: 100,
            width: 200,
            height: 100,
        };
        assert_eq!(rescue(ok, &[AREA]), ok);
        let lost = Rect {
            x: 5000,
            y: 100,
            width: 200,
            height: 100,
        };
        assert_eq!(rescue(lost, &[AREA]).x, 48);
    }
}
