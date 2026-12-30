//! 実際の時間でタイマーを進め、変化を1か所から知らせる。

use crate::timer::{Snapshot, Timer};
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

/// これより長く間が空いたら、スリープしていたとみなす。スリープ中に単調時計が
/// 進むかは OS によって違う（macOS は止まり、Windows は進む）ため、そろえる。
const SLEEP_GAP: Duration = Duration::from_secs(30);

struct Inner {
    timer: Timer,
    last: Instant,
}

impl Inner {
    fn catch_up(&mut self, now: Instant) {
        let gap = now.saturating_duration_since(self.last);
        self.last = now;
        if gap < SLEEP_GAP {
            self.timer.advance(gap);
        }
    }
}

pub struct Clock {
    inner: Mutex<Inner>,
    changed: Condvar,
}

impl Clock {
    pub fn new(timer: Timer) -> Self {
        Clock {
            inner: Mutex::new(Inner {
                timer,
                last: Instant::now(),
            }),
            changed: Condvar::new(),
        }
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn snapshot(&self) -> Snapshot {
        self.lock().timer.snapshot()
    }

    /// タイマーを操作する。結果は `run` から知らされる。
    pub fn update(&self, change: impl FnOnce(&mut Timer)) {
        let mut inner = self.lock();
        inner.catch_up(Instant::now());
        change(&mut inner.timer);
        drop(inner);
        self.changed.notify_all();
    }

    /// 表示が変わるたびに `publish(前の状態, 今の状態)` を呼び続ける。知らせる
    /// のをここだけにして、古い状態が新しい状態のあとに届かないようにする。
    pub fn run(&self, mut publish: impl FnMut(Option<&Snapshot>, &Snapshot)) -> ! {
        let mut last: Option<Snapshot> = None;
        loop {
            let mut inner = self.lock();
            inner.catch_up(Instant::now());
            let now = inner.timer.snapshot();
            if last.as_ref() != Some(&now) {
                // publish は画面の処理を待つことがある。ロックは持たない。
                drop(inner);
                publish(last.as_ref(), &now);
                last = Some(now);
                continue;
            }
            // 待っている間に状態が変わっても、次の周回で確かめ直す。
            match inner.timer.next_change() {
                Some(wait) => drop(self.changed.wait_timeout(inner, wait)),
                None => drop(self.changed.wait(inner)),
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::timer::Phase;
    use std::sync::{Arc, mpsc};

    #[test]
    fn time_asleep_is_not_counted() {
        let start = Instant::now();
        let mut inner = Inner {
            timer: Timer::new(Duration::from_secs(600)),
            last: start,
        };
        inner.timer.start();
        inner.catch_up(start + Duration::from_secs(10));
        inner.catch_up(start + Duration::from_secs(10 + 3600));
        inner.catch_up(start + Duration::from_secs(10 + 3600 + 5));
        assert_eq!(inner.timer.snapshot().remaining_secs, 585);
    }

    #[test]
    fn publishes_every_change_in_order() {
        let clock = Arc::new(Clock::new(Timer::new(Duration::from_secs(1))));
        let (tx, rx) = mpsc::channel();
        let runner = clock.clone();
        std::thread::spawn(move || {
            runner.run(|before, now| {
                let _ = tx.send((before.map(|s| s.phase), now.phase));
            })
        });
        let next = || rx.recv_timeout(Duration::from_secs(10)).unwrap();
        assert_eq!(next(), (None, Phase::Idle));
        clock.update(Timer::start);
        assert_eq!(next(), (Some(Phase::Idle), Phase::Running));
        assert_eq!(next(), (Some(Phase::Running), Phase::Due));
        clock.update(Timer::reset);
        assert_eq!(next(), (Some(Phase::Due), Phase::Idle));
    }
}
