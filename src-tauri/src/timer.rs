//! タイマーの状態遷移。時計も画面も知らず、渡された時間だけ進む。

use serde::Serialize;
use std::time::Duration;

pub const SNOOZE: Duration = Duration::from_secs(5 * 60);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    /// 止まっている。
    Idle,
    Running,
    Paused,
    /// 時間になり、利用者の返事を待っている。
    Due,
}

/// 画面とトレイに見せる状態。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub phase: Phase,
    pub remaining_secs: u64,
    pub total_secs: u64,
}

#[derive(Debug)]
pub struct Timer {
    phase: Phase,
    /// 設定された間隔。スヌーズでは変わらない。
    interval: Duration,
    /// 今回の長さ。
    total: Duration,
    elapsed: Duration,
}

impl Timer {
    pub fn new(interval: Duration) -> Self {
        Timer {
            phase: Phase::Idle,
            interval,
            total: interval,
            elapsed: Duration::ZERO,
        }
    }

    fn begin(&mut self, phase: Phase, total: Duration) {
        self.phase = phase;
        self.total = total;
        self.elapsed = Duration::ZERO;
    }

    /// 始める。一時停止中なら、続きから再開する。
    pub fn start(&mut self) {
        match self.phase {
            Phase::Idle | Phase::Due => self.begin(Phase::Running, self.interval),
            Phase::Paused => self.phase = Phase::Running,
            Phase::Running => {}
        }
    }

    pub fn pause(&mut self) {
        if self.phase == Phase::Running {
            self.phase = Phase::Paused;
        }
    }

    pub fn reset(&mut self) {
        self.begin(Phase::Idle, self.interval);
    }

    /// 時間になったあと、少しだけ延ばす。
    pub fn snooze(&mut self) {
        if self.phase == Phase::Due {
            self.begin(Phase::Running, SNOOZE);
        }
    }

    /// 進行中の回の長さは変えず、次の回から使う。
    pub fn set_interval(&mut self, interval: Duration) {
        self.interval = interval;
        if self.phase == Phase::Idle {
            self.total = interval;
        }
    }

    pub fn advance(&mut self, by: Duration) {
        if self.phase != Phase::Running {
            return;
        }
        self.elapsed = (self.elapsed + by).min(self.total);
        if self.elapsed == self.total {
            self.phase = Phase::Due;
        }
    }

    fn remaining(&self) -> Duration {
        self.total - self.elapsed
    }

    pub fn snapshot(&self) -> Snapshot {
        let remaining = self.remaining();
        Snapshot {
            phase: self.phase,
            // 端数は切り上げる。0 になるのは、時間になったときだけ。
            remaining_secs: remaining.as_secs() + u64::from(remaining.subsec_nanos() > 0),
            total_secs: self.total.as_secs(),
        }
    }

    /// 次に表示が変わるまでの時間。動いていなければ `None`。
    pub fn next_change(&self) -> Option<Duration> {
        (self.phase == Phase::Running).then(|| match self.remaining().subsec_nanos() {
            0 => Duration::from_secs(1),
            nanos => Duration::from_nanos(nanos.into()),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn secs(n: u64) -> Duration {
        Duration::from_secs(n)
    }

    fn timer() -> Timer {
        Timer::new(secs(2400))
    }

    fn state(timer: &Timer) -> (Phase, u64, u64) {
        let s = timer.snapshot();
        (s.phase, s.remaining_secs, s.total_secs)
    }

    #[test]
    fn counts_down_and_becomes_due_once() {
        let mut t = timer();
        t.advance(secs(10));
        assert_eq!(state(&t), (Phase::Idle, 2400, 2400));
        t.start();
        t.advance(secs(2399));
        assert_eq!(state(&t), (Phase::Running, 1, 2400));
        t.advance(secs(100));
        assert_eq!(state(&t), (Phase::Due, 0, 2400));
        t.advance(secs(100));
        assert_eq!(state(&t), (Phase::Due, 0, 2400));
    }

    #[test]
    fn pause_keeps_the_remaining_time_and_start_resumes() {
        let mut t = timer();
        t.start();
        t.advance(secs(100));
        t.pause();
        t.advance(secs(500));
        assert_eq!(state(&t), (Phase::Paused, 2300, 2400));
        t.start();
        t.advance(secs(1));
        assert_eq!(state(&t), (Phase::Running, 2299, 2400));
        // 動いているときに押しても、最初には戻らない。
        t.start();
        assert_eq!(state(&t), (Phase::Running, 2299, 2400));
    }

    #[test]
    fn snooze_does_not_change_the_interval() {
        let mut t = timer();
        t.snooze();
        assert_eq!(state(&t), (Phase::Idle, 2400, 2400));
        t.start();
        t.advance(secs(2400));
        t.snooze();
        assert_eq!(state(&t), (Phase::Running, 300, 300));
        t.advance(secs(300));
        assert_eq!(state(&t), (Phase::Due, 0, 300));
        t.start();
        assert_eq!(state(&t), (Phase::Running, 2400, 2400));
    }

    #[test]
    fn reset_returns_to_the_interval_from_any_state() {
        let mut t = timer();
        t.start();
        t.advance(secs(2400));
        t.snooze();
        t.advance(secs(10));
        t.pause();
        t.reset();
        assert_eq!(state(&t), (Phase::Idle, 2400, 2400));
    }

    #[test]
    fn a_new_interval_waits_for_the_next_cycle() {
        let mut t = timer();
        t.set_interval(secs(60));
        assert_eq!(state(&t), (Phase::Idle, 60, 60));
        t.start();
        t.advance(secs(10));
        t.set_interval(secs(120));
        assert_eq!(state(&t), (Phase::Running, 50, 60));
        t.advance(secs(50));
        t.start();
        assert_eq!(state(&t), (Phase::Running, 120, 120));
    }

    #[test]
    fn wakes_up_exactly_when_the_display_changes() {
        let mut t = timer();
        assert_eq!(t.next_change(), None);
        t.start();
        assert_eq!(t.next_change(), Some(secs(1)));
        t.advance(Duration::from_millis(300));
        assert_eq!(t.snapshot().remaining_secs, 2400);
        assert_eq!(t.next_change(), Some(Duration::from_millis(700)));
        t.advance(Duration::from_millis(700));
        assert_eq!(t.snapshot().remaining_secs, 2399);
        t.pause();
        assert_eq!(t.next_change(), None);
    }
}
