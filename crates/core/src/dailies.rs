//! The list of dailies (`breccia/dailies.md`): a plain outline file whose top-level blocks
//! are the dailies. A daily's first line is its text; `checked:: <date> <time>` among the
//! property lines after it says when it was last checked, and `done:: <days>` says on which
//! days it was done (plan 20).

use chrono::{Days, NaiveDate, NaiveDateTime, NaiveTime, Timelike};

use crate::error::EditError;
use crate::inline;
use crate::outline::{BlockId, Document, IdGen};

/// How a `checked::` line writes the time: local, to the minute.
pub const CHECKED_FORMAT: &str = "%Y-%m-%d %H:%M";

/// The key of the property line that lists the days a daily was done.
pub const DONE_KEY: &str = "done";

/// The reset day of a moment (R1): its date when its wall time is at or after `reset`, else the
/// date before.
pub fn period_day(at: NaiveDateTime, reset: NaiveTime) -> NaiveDate {
    if at.time() >= reset {
        at.date()
    } else {
        at.date().pred_opt().unwrap_or(at.date())
    }
}

/// What decides which day a write is for and how far back a `done::` line is kept.
#[derive(Clone, Copy, Debug)]
pub struct DayRule {
    pub reset: NaiveTime,
    /// How many days the window shows (today and the days before it).
    pub days: u32,
}

/// The days of a `done::` line: sorted, merged runs of days, and the pieces that are not days
/// (kept as they were, never dropped).
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct DoneDays {
    /// Sorted, merged, `from <= to`.
    pub runs: Vec<(NaiveDate, NaiveDate)>,
    pub unread: Vec<String>,
}

impl DoneDays {
    /// Reads the comma-separated value of a `done::` line.
    pub fn parse(value: &str) -> DoneDays {
        let mut out = DoneDays::default();
        for piece in value.split(',').map(str::trim).filter(|p| !p.is_empty()) {
            let run = match piece.split_once("..") {
                Some((a, b)) => plain_day(a.trim()).zip(plain_day(b.trim())),
                None => plain_day(piece).map(|d| (d, d)),
            };
            match run {
                Some((from, to)) if from <= to => out.runs.push((from, to)),
                _ => out.unread.push(piece.to_string()),
            }
        }
        out.merge();
        out
    }

    fn merge(&mut self) {
        self.runs.sort();
        let mut merged: Vec<(NaiveDate, NaiveDate)> = Vec::with_capacity(self.runs.len());
        for &(from, to) in &self.runs {
            match merged.last_mut() {
                Some(last) if from <= last.1.succ_opt().unwrap_or(last.1) => {
                    last.1 = last.1.max(to);
                }
                _ => merged.push((from, to)),
            }
        }
        self.runs = merged;
    }

    /// Breccia's form of the value: the runs, then the unread pieces, separated by `, `.
    pub fn render(&self) -> String {
        let fmt = |d: NaiveDate| d.format("%Y-%m-%d").to_string();
        let mut parts: Vec<String> = self
            .runs
            .iter()
            .map(|&(a, b)| {
                if a == b {
                    fmt(a)
                } else {
                    format!("{}..{}", fmt(a), fmt(b))
                }
            })
            .collect();
        parts.extend(self.unread.iter().cloned());
        parts.join(", ")
    }

    pub fn has(&self, day: NaiveDate) -> bool {
        self.runs.iter().any(|&(a, b)| a <= day && day <= b)
    }

    /// Marks `day` done or not done, splitting or joining runs.
    pub fn set(&mut self, day: NaiveDate, done: bool) {
        if done {
            self.runs.push((day, day));
        } else {
            let mut out = Vec::with_capacity(self.runs.len() + 1);
            for &(a, b) in &self.runs {
                if day < a || day > b {
                    out.push((a, b));
                    continue;
                }
                if a < day {
                    out.push((a, day.pred_opt().unwrap_or(a)));
                }
                if day < b {
                    out.push((day.succ_opt().unwrap_or(b), b));
                }
            }
            self.runs = out;
        }
        self.merge();
    }

    /// The streak run: the run holding today or yesterday.
    pub fn streak_run(&self, today: NaiveDate) -> Option<(NaiveDate, NaiveDate)> {
        let yesterday = today.pred_opt().unwrap_or(today);
        self.runs
            .iter()
            .copied()
            .find(|&(a, b)| (a <= today && today <= b) || (a <= yesterday && yesterday <= b))
    }

    /// R4: keeps whole every run that has a day in the window of `days` days ending today or ends
    /// the day before it, the streak run (the run holding today or yesterday) and every run after
    /// today; drops the other runs and cuts none. Unread pieces stay.
    pub fn tidy(&mut self, today: NaiveDate, days: u32) {
        self.tidy_keeping(today, days, None);
    }

    /// Marks `day` done or not done, then tidies, keeping whole every piece of the run that was
    /// the streak run before the change: a click inside the streak is undone by the next click on
    /// the same day, even when a piece ends before the day before the window.
    pub fn change(&mut self, day: NaiveDate, done: bool, today: NaiveDate, days: u32) {
        let keep = self.streak_run(today);
        self.set(day, done);
        self.tidy_keeping(today, days, keep);
    }

    /// [`DoneDays::tidy`], also keeping whole every run that lies inside `keep`.
    fn tidy_keeping(&mut self, today: NaiveDate, days: u32, keep: Option<(NaiveDate, NaiveDate)>) {
        let first = match days {
            0 => today.succ_opt().unwrap_or(today),
            n => today
                .checked_sub_days(Days::new(u64::from(n - 1)))
                .unwrap_or(NaiveDate::MIN),
        };
        let yesterday = today.pred_opt().unwrap_or(today);
        let before_first = first.pred_opt().unwrap_or(first);
        let mut out = Vec::with_capacity(self.runs.len());
        for &(a, b) in &self.runs {
            let streak = (a <= today && today <= b) || (a <= yesterday && yesterday <= b);
            let kept = keep.is_some_and(|(ka, kb)| ka <= a && b <= kb);
            if streak || kept || a > today || b >= before_first {
                out.push((a, b));
            }
        }
        self.runs = out;
    }

    pub fn is_empty(&self) -> bool {
        self.runs.is_empty() && self.unread.is_empty()
    }
}

/// The days a daily was done: every `done::` property line merged. A daily with none reads its
/// `checked::` day as done (the seed, R2): the reset day of its time, or a plain date as it is.
pub fn done_days(text: &str, reset: NaiveTime) -> DoneDays {
    let props = inline::properties(text);
    let values: Vec<&str> = props
        .iter()
        .filter(|(k, _)| k == DONE_KEY)
        .map(|(_, v)| v.as_str())
        .collect();
    if !values.is_empty() {
        return DoneDays::parse(&values.join(","));
    }
    let mut seed = DoneDays::default();
    if let Some(at) = checked_at(text) {
        // A plain date (`checked:: 2026-11-30`) means that day, whatever the reset.
        let plain = props
            .iter()
            .find(|(k, _)| k == "checked")
            .is_some_and(|(_, v)| v.trim().len() == 10);
        let day = if plain {
            at.date()
        } else {
            period_day(at, reset)
        };
        seed.runs.push((day, day));
    }
    seed
}

/// [`done_days`] for a write: a seed (the text has no `done::` line) never lies after `today`, so
/// any `checked::` value later than today's day counts as today's day: a plain date read after
/// midnight before the reset, a plain date days ahead, or a full time from a clock that is ahead.
fn done_days_on(text: &str, reset: NaiveTime, today: NaiveDate) -> DoneDays {
    let mut done = done_days(text, reset);
    if !inline::has_property(text, DONE_KEY) {
        for run in &mut done.runs {
            let day = run.0.min(today);
            *run = (day, day);
        }
    }
    done
}

/// `text` with its `done::` line holding `done`: one line in the place of the first. An empty
/// value is written `done::` while a `checked::` line is there (else the seed would bring the old
/// tick back as a day), and the line goes otherwise (R2).
fn with_done(text: &str, done: &DoneDays) -> String {
    if done.is_empty() && !inline::has_property(text, "checked") {
        return inline::with_property(text, DONE_KEY, None);
    }
    let out = inline::with_property(text, DONE_KEY, Some(&done.render()));
    if !done.is_empty() {
        return out;
    }
    // `with_property` writes `done:: `; an empty value has no trailing space.
    let mut in_props = false;
    out.split('\n')
        .enumerate()
        .map(|(i, l)| {
            in_props = if i == 0 {
                true
            } else {
                in_props && inline::property(l).is_some()
            };
            if i > 0 && in_props && l == "done:: " {
                "done::"
            } else {
                l
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// The daily's text: the first line of the block's text.
pub fn daily_text(text: &str) -> &str {
    text.split('\n').next().unwrap_or("")
}

/// When the daily was checked: the first `checked::` property line, as `YYYY-MM-DD HH:MM`
/// (Breccia's form), with seconds, or a plain date (the start of that day). Anything else
/// is none.
pub fn checked_at(text: &str) -> Option<NaiveDateTime> {
    let props = inline::properties(text);
    let (_, value) = props.iter().find(|(k, _)| k == "checked")?;
    let value = value.trim();
    let day = value.get(..10).and_then(plain_day)?;
    let rest = &value[10..];
    if rest.is_empty() {
        return Some(day.and_time(NaiveTime::MIN));
    }
    if !rest.starts_with(' ') {
        return None;
    }
    let t = rest.trim();
    let time = match t.len() {
        5 => NaiveTime::parse_from_str(t, "%H:%M"),
        8 => NaiveTime::parse_from_str(t, "%H:%M:%S"),
        _ => return None,
    }
    .ok()?;
    // Seconds are read but not kept: a daily is checked to the minute.
    Some(day.and_time(time.with_second(0).unwrap_or(time)))
}

/// `YYYY-MM-DD` and nothing else.
pub(crate) fn plain_day(s: &str) -> Option<NaiveDate> {
    let ok = s.len() == 10
        && s.bytes()
            .enumerate()
            .all(|(i, b)| (i == 4 || i == 7) == (b == b'-') && (b == b'-' || b.is_ascii_digit()));
    ok.then(|| NaiveDate::parse_from_str(s, "%Y-%m-%d").ok())
        .flatten()
}

/// One line of non-empty text, or why not.
fn one_line(text: &str) -> Result<String, EditError> {
    let text: String = text.chars().filter(|&c| c != '\r').collect();
    if text.contains('\n') {
        return Err(EditError::MultiLineDaily);
    }
    let text = text.trim();
    if text.is_empty() {
        return Err(EditError::EmptyDaily);
    }
    Ok(text.to_string())
}

/// `old` with its first line replaced; every line after it stays.
fn with_first_line(old: &str, first: &str) -> String {
    match old.split_once('\n') {
        Some((_, rest)) => format!("{first}\n{rest}"),
        None => first.to_string(),
    }
}

impl Document {
    /// A daily is a top-level block.
    fn daily(&self, id: BlockId) -> Result<&crate::outline::Block, EditError> {
        let block = self.block(id)?;
        if block.depth() != 0 {
            return Err(EditError::NotADaily);
        }
        Ok(block)
    }

    /// Replaces the text of a daily with what `f` makes of the old one.
    fn rewrite_daily(
        &mut self,
        id: BlockId,
        f: impl FnOnce(&str) -> Result<String, EditError>,
    ) -> Result<(), EditError> {
        let block = self.daily(id)?;
        let new = f(&block.text)?;
        if new == block.text {
            return Ok(());
        }
        self.replace_keeping_structure(id, &new)
    }

    /// Appends a daily: a top-level block at the end. A text that would change the outline
    /// (it opens a code fence) is refused and leaves the document as it was.
    pub fn add_daily(&mut self, text: &str, ids: &mut IdGen) -> Result<BlockId, EditError> {
        let text = one_line(text)?;
        let snapshot = self.clone();
        let result = self.insert_after(None, "", ids).and_then(|id| {
            self.rewrite_daily(id, |old| Ok(with_first_line(old, &text)))
                .map(|()| id)
        });
        if result.is_err() {
            *self = snapshot;
        }
        result
    }

    /// Writes one `checked:: <date> <time>` line, in the place of the first old one or after
    /// the last property line, and today (by the reset) into the `done::` line.
    pub fn check_daily(
        &mut self,
        id: BlockId,
        now: NaiveDateTime,
        rule: DayRule,
    ) -> Result<(), EditError> {
        self.rewrite_daily(id, |old| {
            let today = period_day(now, rule.reset);
            let mut done = done_days_on(old, rule.reset, today);
            done.change(today, true, today, rule.days);
            let value = now.format(CHECKED_FORMAT).to_string();
            let text = inline::with_property(old, "checked", Some(&value));
            Ok(with_done(&text, &done))
        })
    }

    /// Removes every `checked::` property line and today from the `done::` line.
    pub fn uncheck_daily(
        &mut self,
        id: BlockId,
        now: NaiveDateTime,
        rule: DayRule,
    ) -> Result<(), EditError> {
        self.rewrite_daily(id, |old| {
            let today = period_day(now, rule.reset);
            let mut done = done_days_on(old, rule.reset, today);
            done.change(today, false, today, rule.days);
            let text = inline::with_property(old, "checked", None);
            Ok(with_done(&text, &done))
        })
    }

    /// Marks an earlier day done or not done. Today and later days are refused.
    pub fn set_daily_day(
        &mut self,
        id: BlockId,
        day: NaiveDate,
        done: bool,
        now: NaiveDateTime,
        rule: DayRule,
    ) -> Result<(), EditError> {
        let today = period_day(now, rule.reset);
        if day >= today {
            return Err(EditError::DayNotPast);
        }
        self.rewrite_daily(id, |old| {
            let mut days = done_days_on(old, rule.reset, today);
            days.change(day, done, today, rule.days);
            Ok(with_done(old, &days))
        })
    }

    /// Changes the first line; every line after it stays. An existing `done::` line is
    /// tidied, none is added.
    pub fn edit_daily(
        &mut self,
        id: BlockId,
        text: &str,
        now: NaiveDateTime,
        rule: DayRule,
    ) -> Result<(), EditError> {
        self.rewrite_daily(id, |old| {
            let first = one_line(text)?;
            let new = with_first_line(old, &first);
            if !inline::has_property(&new, DONE_KEY) {
                return Ok(new);
            }
            let mut done = done_days(&new, rule.reset);
            done.tidy(period_day(now, rule.reset), rule.days);
            Ok(with_done(&new, &done))
        })
    }

    /// Removes a daily with whatever is nested under it.
    pub fn delete_daily(&mut self, id: BlockId) -> Result<(), EditError> {
        self.daily(id)?;
        self.delete(id)
    }

    /// Moves a daily (with whatever is nested under it) before `before`, or to the end.
    pub fn move_daily(&mut self, id: BlockId, before: Option<BlockId>) -> Result<(), EditError> {
        self.daily(id)?;
        if let Some(b) = before {
            self.daily(b)?;
        }
        self.move_before(id, before)
    }
}
