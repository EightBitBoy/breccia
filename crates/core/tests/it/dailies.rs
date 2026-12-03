use breccia_core::dailies::*;
use breccia_core::{BlockId, Document, EditError, IdGen, parse};
use chrono::{NaiveDate, NaiveDateTime, NaiveTime};

fn at(h: u32, m: u32, s: u32) -> NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 11, 18)
        .unwrap()
        .and_hms_opt(h, m, s)
        .unwrap()
}

fn rule() -> DayRule {
    DayRule {
        reset: NaiveTime::MIN,
        days: 10,
    }
}

fn d(y: i32, m: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(y, m, day).unwrap()
}

fn doc(src: &str) -> Document {
    parse(src, &mut IdGen::new())
}

fn id(d: &Document, i: usize) -> BlockId {
    d.blocks()[i].id()
}

#[test]
fn checked_at_reads_the_three_forms() {
    assert_eq!(
        checked_at("a\nchecked:: 2026-11-18 07:42"),
        Some(at(7, 42, 0))
    );
    assert_eq!(
        checked_at("a\nchecked:: 2026-11-18 07:42:09"),
        Some(at(7, 42, 0))
    );
    assert_eq!(checked_at("a\nchecked:: 2026-11-18"), Some(at(0, 0, 0)));
    for t in [
        "a\nchecked:: [[2026-11-18]] 07:42",
        "a\nchecked:: soon",
        "a\nChecked:: 2026-11-18 07:42",
        "a\nplain\nchecked:: 2026-11-18 07:42",
        "a",
    ] {
        assert_eq!(checked_at(t), None, "{t:?}");
    }
    assert_eq!(
        checked_at("a\nchecked:: 2026-11-18 07:42\nchecked:: 2026-11-17 01:00"),
        Some(at(7, 42, 0))
    );
    assert_eq!(daily_text("a b\nchecked:: x"), "a b");
}

#[test]
fn check_writes_one_line() {
    let mut d = doc("- Check emails\n- Water\n");
    let first = id(&d, 0);
    d.check_daily(first, at(7, 42, 31), rule()).unwrap();
    assert_eq!(
        d.render(),
        "- Check emails\n  checked:: 2026-11-18 07:42\n  done:: 2026-11-18\n- Water\n"
    );
    d.check_daily(first, at(8, 0, 0), rule()).unwrap();
    assert_eq!(
        d.render(),
        "- Check emails\n  checked:: 2026-11-18 08:00\n  done:: 2026-11-18\n- Water\n"
    );
}

#[test]
fn check_writes_in_place_of_the_first_checked_line() {
    let mut d = doc("- a
  checked:: 2026-11-17 01:00
  note:: x
  checked:: 2026-11-16 01:00
");
    let a = id(&d, 0);
    d.check_daily(a, at(8, 0, 0), rule()).unwrap();
    // The first `checked::` line takes the new time; later ones go (one tick per daily).
    assert_eq!(
        d.render(),
        "- a
  checked:: 2026-11-18 08:00
  note:: x
  done:: 2026-11-17..2026-11-18
"
    );
}

#[test]
fn uncheck_removes_every_checked_line() {
    let mut d = doc(
        "- a\n  checked:: 2026-11-18 07:42\n  note:: x\n  checked:: 2026-11-17 01:00\n  other:: y\n- b\n",
    );
    let a = id(&d, 0);
    d.uncheck_daily(a, at(9, 0, 0), rule()).unwrap();
    assert_eq!(d.render(), "- a\n  note:: x\n  other:: y\n- b\n");
    // Nothing to remove: no change.
    d.uncheck_daily(a, at(9, 0, 0), rule()).unwrap();
    assert_eq!(d.render(), "- a\n  note:: x\n  other:: y\n- b\n");
}

#[test]
fn edit_keeps_everything_after_the_first_line() {
    let src = "- a\n  note:: x\n  checked:: 2026-11-18 07:42\n  more\n- z\n";
    let mut d = doc(src);
    let a = id(&d, 0);
    d.edit_daily(a, "b", at(9, 0, 0), rule()).unwrap();
    assert_eq!(
        d.render(),
        "- b\n  note:: x\n  checked:: 2026-11-18 07:42\n  more\n- z\n"
    );
    for t in ["", "  "] {
        assert_eq!(
            d.edit_daily(a, t, at(9, 0, 0), rule()),
            Err(EditError::EmptyDaily),
            "{t:?}"
        );
    }
    assert_eq!(
        d.edit_daily(a, "x\ny", at(9, 0, 0), rule()),
        Err(EditError::MultiLineDaily)
    );
    let before = d.render();
    assert_eq!(
        d.edit_daily(a, "```", at(9, 0, 0), rule()),
        Err(EditError::WouldChangeStructure)
    );
    assert_eq!(d.render(), before);

    let mut n = doc("- a\n\t- child\n");
    let child = id(&n, 1);
    assert_eq!(
        n.edit_daily(child, "x", at(9, 0, 0), rule()),
        Err(EditError::NotADaily)
    );
    assert_eq!(
        n.check_daily(child, at(1, 0, 0), rule()),
        Err(EditError::NotADaily)
    );
    assert_eq!(
        n.uncheck_daily(child, at(1, 0, 0), rule()),
        Err(EditError::NotADaily)
    );
    assert_eq!(n.move_daily(child, None), Err(EditError::NotADaily));
    let a = id(&n, 0);
    assert_eq!(n.move_daily(a, Some(child)), Err(EditError::NotADaily));
    assert_eq!(n.render(), "- a\n\t- child\n");
}

#[test]
fn add_appends_a_top_level_block() {
    let mut ids = IdGen::new();
    let mut d = parse("", &mut ids);
    d.add_daily("a", &mut ids).unwrap();
    assert_eq!(d.render(), "- a\n");

    let mut d = parse("- old", &mut ids);
    let old = d.blocks()[0].id();
    let new = d.add_daily("new", &mut ids).unwrap();
    assert_eq!(d.render(), "- old\n- new\n");
    assert_eq!(d.blocks()[0].id(), old);
    assert_eq!(d.blocks()[1].id(), new);
    assert_eq!(d.blocks()[0].raw(), Some("- old"));

    let mut d = parse("# My dailies\n- a\n", &mut ids);
    d.add_daily("b", &mut ids).unwrap();
    assert_eq!(d.render(), "# My dailies\n- a\n- b\n");

    let mut d = parse("# My dailies\n", &mut ids);
    d.add_daily("b", &mut ids).unwrap();
    assert_eq!(d.render(), "# My dailies\n- b\n");

    // Refused, and the document is as it was.
    let mut d = parse("- old", &mut ids);
    assert_eq!(
        d.add_daily("```", &mut ids),
        Err(EditError::WouldChangeStructure)
    );
    assert_eq!(d.render(), "- old");
    assert_eq!(d.blocks().len(), 1);
    assert_eq!(d.add_daily(" ", &mut ids), Err(EditError::EmptyDaily));
    assert_eq!(
        d.add_daily("a\nb", &mut ids),
        Err(EditError::MultiLineDaily)
    );
    assert_eq!(d.render(), "- old");
}

#[test]
fn move_daily_changes_only_the_order() {
    let mut d = doc("- a\n  checked:: 2026-11-18 07:42\n\t- child\n- b\n- c");
    let (a, c) = (id(&d, 0), id(&d, 3));
    d.move_daily(c, Some(a)).unwrap();
    assert_eq!(
        d.render(),
        "- c\n- a\n  checked:: 2026-11-18 07:42\n\t- child\n- b\n"
    );
    d.move_daily(a, None).unwrap();
    assert_eq!(
        d.render(),
        "- c\n- b\n- a\n  checked:: 2026-11-18 07:42\n\t- child\n"
    );
    // Edges: before itself is a no-op; a missing target is unknown.
    let before = d.render();
    d.move_daily(a, Some(a)).unwrap();
    assert_eq!(d.render(), before);
    d.move_daily(a, None).unwrap();
    assert_eq!(d.render(), before);
    assert_eq!(
        d.move_daily(a, Some(BlockId(9999))),
        Err(EditError::UnknownBlock)
    );
}

#[test]
fn move_before_refuses_a_non_sibling() {
    let mut d = doc("- a\n\t- x\n- b\n\t- y\n");
    let (a, x, y) = (id(&d, 0), id(&d, 1), id(&d, 3));
    assert_eq!(
        d.move_before(x, Some(y)),
        Err(EditError::WouldChangeStructure)
    );
    assert_eq!(
        d.move_before(a, Some(x)),
        Err(EditError::WouldChangeStructure)
    );
    assert_eq!(d.render(), "- a\n\t- x\n- b\n\t- y\n");
    // Nested end-of-parent move.
    let mut d = doc("- a\n\t- x\n\t- y\n- b\n");
    let x = id(&d, 1);
    d.move_before(x, None).unwrap();
    assert_eq!(d.render(), "- a\n\t- y\n\t- x\n- b\n");
}

#[test]
fn ops_touch_only_their_lines() {
    let src = "\u{feff}# My dailies\r\n- a\r\n  unknown:: 1\r\n\t- nested\r\n- b\r\n  checked:: soon\r\n- c\r\n";
    let mut d = doc(src);
    let raws: Vec<Option<String>> = d
        .blocks()
        .iter()
        .map(|b| b.raw().map(String::from))
        .collect();
    let c = id(&d, 3);
    d.check_daily(c, at(7, 42, 0), rule()).unwrap();
    for (i, raw) in raws.iter().enumerate().take(3) {
        assert_eq!(&d.blocks()[i].raw().map(String::from), raw, "block {i}");
    }
    d.to_lf();
    let expected = src.replace("\r\n", "\n").replace(
        "- c\n",
        "- c\n  checked:: 2026-11-18 07:42\n  done:: 2026-11-18\n",
    );
    assert_eq!(d.render(), expected);
}

// ---- plan 20: the `done::` line ----

fn t(h: u32, m: u32) -> NaiveTime {
    NaiveTime::from_hms_opt(h, m, 0).unwrap()
}

/// Today is 2026-12-02 in the cases below.
fn now(h: u32, m: u32) -> NaiveDateTime {
    d(2026, 12, 2).and_hms_opt(h, m, 0).unwrap()
}

fn rule_at(reset: NaiveTime, days: u32) -> DayRule {
    DayRule { reset, days }
}

#[test]
fn period_day_follows_the_reset() {
    // The same table is read by the window's test (`dailies.test.ts`).
    let cases: serde_json::Value =
        serde_json::from_str(include_str!("period_day_cases.json")).unwrap();
    let cases = cases.as_array().unwrap();
    assert_eq!(cases.len(), 8);
    for c in cases {
        let at =
            NaiveDateTime::parse_from_str(c["at"].as_str().unwrap(), "%Y-%m-%d %H:%M").unwrap();
        let reset = NaiveTime::parse_from_str(c["reset"].as_str().unwrap(), "%H:%M").unwrap();
        let day = NaiveDate::parse_from_str(c["day"].as_str().unwrap(), "%Y-%m-%d").unwrap();
        assert_eq!(period_day(at, reset), day, "{c}");
    }
}

#[test]
fn done_parses_hand_written_lines() {
    let line = "2026-11-24, 2026-11-26..2026-11-28, 2026-12-01";
    let p = DoneDays::parse(line);
    assert_eq!(p.runs.len(), 3);
    assert_eq!(p.render(), line);
    let p = DoneDays::parse("2026-11-26 .. 2026-11-28");
    assert_eq!(p.runs, vec![(d(2026, 11, 26), d(2026, 11, 28))]);
    assert_eq!(
        DoneDays::parse("2026-11-24, 2026-11-25").render(),
        "2026-11-24..2026-11-25"
    );
    assert_eq!(
        DoneDays::parse("2026-11-26, 2026-11-26..2026-11-27").render(),
        "2026-11-26..2026-11-27"
    );
    let p = DoneDays::parse("2026-11-28..2026-11-26");
    assert_eq!(p.unread, vec!["2026-11-28..2026-11-26".to_string()]);
    assert!(p.runs.is_empty());
    let p = DoneDays::parse("soon, 2026-11-24, 31.11., 2026-02-30");
    assert_eq!(p.runs, vec![(d(2026, 11, 24), d(2026, 11, 24))]);
    assert_eq!(p.render(), "2026-11-24, soon, 31.11., 2026-02-30");
    assert_eq!(DoneDays::parse("2026-11-24,, ").render(), "2026-11-24");
    assert!(DoneDays::parse("").is_empty());
}

#[test]
fn done_days_merges_every_line_and_seeds() {
    let r = NaiveTime::MIN;
    let p = done_days("a\ndone:: 2026-11-24\ndone:: 2026-11-25", r);
    assert_eq!(p.runs, vec![(d(2026, 11, 24), d(2026, 11, 25))]);
    let p = done_days("a\nchecked:: 2026-11-30 07:00", r);
    assert_eq!(p.runs, vec![(d(2026, 11, 30), d(2026, 11, 30))]);
    let p = done_days("a\nchecked:: 2026-11-30 01:30", t(4, 0));
    assert_eq!(p.runs, vec![(d(2026, 11, 29), d(2026, 11, 29))]);
    assert!(done_days("a\nchecked:: 2026-11-30 07:00\ndone::", r).is_empty());
    assert!(done_days("a\nplain\ndone:: 2026-11-24", r).is_empty());
}

#[test]
fn set_splits_and_joins() {
    let mut p = DoneDays::parse("2026-11-24..2026-11-29");
    p.set(d(2026, 11, 27), false);
    assert_eq!(p.render(), "2026-11-24..2026-11-26, 2026-11-28..2026-11-29");
    assert!(!p.has(d(2026, 11, 27)));
    assert!(p.has(d(2026, 11, 26)));
    p.set(d(2026, 11, 27), true);
    assert_eq!(p.render(), "2026-11-24..2026-11-29");
    let mut p = DoneDays::parse("soon");
    p.set(d(2026, 11, 27), true);
    assert_eq!(p.render(), "2026-11-27, soon");
    p.set(d(2026, 11, 27), false);
    assert_eq!(p.render(), "soon");
}

fn tidied(value: &str, days: u32) -> String {
    let mut p = DoneDays::parse(value);
    p.tidy(d(2026, 12, 2), days);
    p.render()
}

#[test]
fn tidy_keeps_the_streak_run() {
    assert_eq!(
        tidied("2026-10-01..2026-12-01", 10),
        "2026-10-01..2026-12-01"
    );
    assert_eq!(
        tidied(
            "2026-11-01..2026-11-10, 2026-11-20..2026-11-25, 2026-11-30..2026-12-01",
            10
        ),
        "2026-11-20..2026-11-25, 2026-11-30..2026-12-01"
    );
    assert_eq!(
        tidied("2026-10-01..2026-12-02", 10),
        "2026-10-01..2026-12-02"
    );
    assert_eq!(tidied("2026-12-05", 10), "2026-12-05");
}

#[test]
fn tidy_keeps_a_broken_run_while_its_gap_is_shown() {
    assert_eq!(
        tidied("2026-10-01..2026-11-29", 10),
        "2026-10-01..2026-11-29"
    );
    assert_eq!(
        tidied("2026-11-20..2026-11-25, 2026-11-30..2026-12-01", 0),
        "2026-11-30..2026-12-01"
    );
    assert_eq!(tidied("2026-11-20..2026-11-25", 0), "");
    assert_eq!(tidied("soon, 2026-11-20..2026-11-25", 0), "soon");
    assert_eq!(
        tidied("soon, 2026-10-01..2026-11-29", 10),
        "2026-10-01..2026-11-29, soon"
    );
}

#[test]
fn tidy_keeps_a_run_before_a_gap_in_the_window() {
    // Ends the day before the window's first day: kept whole.
    assert_eq!(
        tidied("2026-11-01..2026-11-22", 10),
        "2026-11-01..2026-11-22"
    );
    // Ends one day earlier: the gap has left the window, the run goes.
    assert_eq!(tidied("2026-11-01..2026-11-21", 10), "");
    // A future run next to a kept run: both stay.
    assert_eq!(
        tidied("2026-11-01..2026-11-25, 2026-12-05", 10),
        "2026-11-01..2026-11-25, 2026-12-05"
    );
    // 1 day shown: a run ending yesterday stays only as the streak run; one ending before it goes.
    assert_eq!(
        tidied("2026-11-01..2026-12-01", 1),
        "2026-11-01..2026-12-01"
    );
    assert_eq!(tidied("2026-11-01..2026-11-30", 1), "");
    // 0 days shown: only the streak run.
    assert_eq!(
        tidied("2026-11-01..2026-11-29, 2026-12-01", 0),
        "2026-12-01"
    );
}

fn run_text(src: &str, f: impl FnOnce(&mut Document, BlockId)) -> String {
    let mut doc = doc(src);
    let a = id(&doc, 0);
    f(&mut doc, a);
    doc.render()
}

#[test]
fn check_writes_today_into_done() {
    let r = rule_at(NaiveTime::MIN, 10);
    assert_eq!(
        run_text("- a\n  checked:: 2026-11-30 07:00\n", |d, a| d
            .check_daily(a, now(8, 15), r)
            .unwrap()),
        "- a\n  checked:: 2026-12-02 08:15\n  done:: 2026-11-30, 2026-12-02\n"
    );
    assert_eq!(
        run_text("- a\n  done:: 2026-11-30..2026-12-01\n", |d, a| d
            .check_daily(a, now(8, 15), r)
            .unwrap()),
        "- a\n  done:: 2026-11-30..2026-12-02\n  checked:: 2026-12-02 08:15\n"
    );
    // At 01:30 with the reset at 04:00 the day is still 12-01.
    let r4 = rule_at(t(4, 0), 10);
    assert_eq!(
        run_text("- a\n", |d, a| d.check_daily(a, now(1, 30), r4).unwrap()),
        "- a\n  checked:: 2026-12-02 01:30\n  done:: 2026-12-01\n"
    );
}

#[test]
fn uncheck_removes_today() {
    let r = rule_at(NaiveTime::MIN, 10);
    assert_eq!(
        run_text(
            "- a\n  checked:: 2026-12-02 08:15\n  done:: 2026-11-30..2026-12-02\n",
            |d, a| d.uncheck_daily(a, now(9, 0), r).unwrap()
        ),
        "- a\n  done:: 2026-11-30..2026-12-01\n"
    );
    assert_eq!(
        run_text("- a\n  checked:: 2026-12-02 08:15\n", |d, a| d
            .uncheck_daily(a, now(9, 0), r)
            .unwrap()),
        "- a\n"
    );
}

#[test]
fn clearing_the_seed_leaves_an_empty_line() {
    let r = rule_at(NaiveTime::MIN, 10);
    let out = run_text("- a\n  checked:: 2026-11-29 07:00\n", |doc, a| {
        doc.set_daily_day(a, d(2026, 11, 29), false, now(9, 0), r)
            .unwrap()
    });
    assert_eq!(out, "- a\n  checked:: 2026-11-29 07:00\n  done::\n");
    assert!(
        done_days(
            "a
checked:: 2026-11-29 07:00
done::",
            NaiveTime::MIN
        )
        .is_empty()
    );
}

#[test]
fn set_daily_day_refuses_today_and_later() {
    let r = rule_at(NaiveTime::MIN, 10);
    let mut doc = doc("- a\n  done:: 2026-11-30\n");
    let a = id(&doc, 0);
    for day in [d(2026, 12, 2), d(2026, 12, 3)] {
        assert_eq!(
            doc.set_daily_day(a, day, true, now(9, 0), r),
            Err(EditError::DayNotPast)
        );
    }
    assert_eq!(doc.render(), "- a\n  done:: 2026-11-30\n");
    doc.set_daily_day(a, d(2026, 12, 1), true, now(9, 0), r)
        .unwrap();
    assert_eq!(doc.render(), "- a\n  done:: 2026-11-30..2026-12-01\n");
}

#[test]
fn edit_tidies_only_an_existing_line() {
    let r = rule_at(NaiveTime::MIN, 10);
    assert_eq!(
        run_text("- a\n  done:: 2026-11-01, 2026-12-01\n", |d, a| d
            .edit_daily(a, "b", now(9, 0), r)
            .unwrap()),
        "- b\n  done:: 2026-12-01\n"
    );
    assert_eq!(
        run_text("- a\n  checked:: 2026-11-30 07:00\n", |d, a| d
            .edit_daily(a, "b", now(9, 0), r)
            .unwrap()),
        "- b\n  checked:: 2026-11-30 07:00\n"
    );
}

#[test]
fn unread_text_survives_every_write() {
    let r = rule_at(NaiveTime::MIN, 10);
    let src = "- a\n  done:: soon, 2026-11-01\n";
    let outs = [
        run_text(src, |doc, a| doc.check_daily(a, now(9, 0), r).unwrap()),
        run_text(src, |doc, a| doc.uncheck_daily(a, now(9, 0), r).unwrap()),
        run_text(src, |doc, a| {
            doc.set_daily_day(a, d(2026, 12, 1), true, now(9, 0), r)
                .unwrap()
        }),
        run_text(src, |doc, a| doc.edit_daily(a, "b", now(9, 0), r).unwrap()),
    ];
    let want = [
        "- a\n  done:: 2026-12-02, soon\n  checked:: 2026-12-02 09:00\n",
        "- a\n  done:: soon\n",
        "- a\n  done:: 2026-12-01, soon\n",
        "- b\n  done:: soon\n",
    ];
    for (o, w) in outs.iter().zip(want) {
        assert_eq!(o, w);
    }
}

/// A 21-day run that ends today (2026-12-02), ticked today; "Days shown" is 10.
const LONG: &str = "- a\n  checked:: 2026-12-02 07:00\n  done:: 2026-11-12..2026-12-02\n";

fn set_day(src: &str, day: NaiveDate, done: bool) -> String {
    let r = rule_at(NaiveTime::MIN, 10);
    run_text(src, |doc, a| {
        doc.set_daily_day(a, day, done, now(9, 0), r).unwrap()
    })
}

#[test]
fn a_dot_click_inside_the_streak_is_undone_by_the_next_click() {
    // Yesterday off: the older part of the run stays whole, and the next click puts all 21 days back.
    let off = set_day(LONG, d(2026, 12, 1), false);
    assert_eq!(
        off,
        "- a\n  checked:: 2026-12-02 07:00\n  done:: 2026-11-12..2026-11-30, 2026-12-02\n"
    );
    assert_eq!(set_day(&off, d(2026, 12, 1), true), LONG);
    // A day in the middle of the run, inside the window.
    let off = set_day(LONG, d(2026, 11, 29), false);
    assert_eq!(
        off,
        "- a\n  checked:: 2026-12-02 07:00\n  done:: 2026-11-12..2026-11-28, 2026-11-30..2026-12-02\n"
    );
    assert_eq!(set_day(&off, d(2026, 11, 29), true), LONG);
    // A day of the run before the window.
    let off = set_day(LONG, d(2026, 11, 15), false);
    assert_eq!(
        off,
        "- a\n  checked:: 2026-12-02 07:00\n  done:: 2026-11-12..2026-11-14, 2026-11-16..2026-12-02\n"
    );
    assert_eq!(set_day(&off, d(2026, 11, 15), true), LONG);
    // Without today's tick the run ending yesterday is the streak run, and the same holds.
    let open = "- a\n  done:: 2026-11-12..2026-12-01\n";
    let off = set_day(open, d(2026, 11, 30), false);
    assert_eq!(off, "- a\n  done:: 2026-11-12..2026-11-29, 2026-12-01\n");
    assert_eq!(set_day(&off, d(2026, 11, 30), true), open);
}

#[test]
fn a_day_before_the_window_is_still_tidied_away() {
    let src = "- a\n  done:: 2026-11-30..2026-12-01\n";
    assert_eq!(set_day(src, d(2026, 11, 15), true), src);
}

#[test]
fn set_day_keeps_a_run_before_the_window_while_its_gap_is_shown() {
    // A run before the window that is not the streak run stays whole: the gap 11-30 is shown.
    let src = "- a\n  done:: 2026-11-12..2026-11-29, 2026-12-01\n";
    assert_eq!(set_day(src, d(2026, 11, 30), false), src);
}

#[test]
fn a_dot_click_is_undone_by_the_same_dot_after_other_writes() {
    let r = rule_at(NaiveTime::MIN, 10);
    let off = set_day(LONG, d(2026, 11, 29), false);
    // Another write first: untick today. The older part stays whole.
    let unticked = run_text(&off, |doc, a| doc.uncheck_daily(a, now(9, 0), r).unwrap());
    assert_eq!(
        unticked,
        "- a\n  done:: 2026-11-12..2026-11-28, 2026-11-30..2026-12-01\n"
    );
    assert_eq!(
        set_day(&unticked, d(2026, 11, 29), true),
        "- a\n  done:: 2026-11-12..2026-12-01\n"
    );
}

#[test]
fn a_click_on_the_day_before_the_window_stays() {
    // 11-22 is the day before the window's first day.
    let src = "- a\n  done:: 2026-12-01\n";
    assert_eq!(
        set_day(src, d(2026, 11, 22), true),
        "- a\n  done:: 2026-11-22, 2026-12-01\n"
    );
}

#[test]
fn untick_and_tick_inside_a_long_run_keep_it_whole() {
    let r = rule_at(NaiveTime::MIN, 10);
    let unticked = run_text(LONG, |d, a| d.uncheck_daily(a, now(9, 0), r).unwrap());
    assert_eq!(unticked, "- a\n  done:: 2026-11-12..2026-12-01\n");
    let ticked = run_text(&unticked, |d, a| d.check_daily(a, now(9, 5), r).unwrap());
    assert_eq!(
        ticked,
        "- a\n  done:: 2026-11-12..2026-12-02\n  checked:: 2026-12-02 09:05\n"
    );
}

#[test]
fn a_plain_checked_date_seeds_that_day() {
    // A hand-written date means that day, also when the reset is after 00:00.
    let p = done_days("a\nchecked:: 2026-11-30", t(4, 0));
    assert_eq!(p.runs, vec![(d(2026, 11, 30), d(2026, 11, 30))]);
    // A time before the reset still counts for the day before.
    let p = done_days("a\nchecked:: 2026-11-30 00:00", t(4, 0));
    assert_eq!(p.runs, vec![(d(2026, 11, 29), d(2026, 11, 29))]);
}

#[test]
fn a_plain_checked_date_after_today_seeds_today_on_a_write() {
    let r = rule_at(t(4, 0), 10);
    let src = "- a\n  checked:: 2026-12-02\n";
    assert_eq!(
        run_text(src, |doc, a| doc.uncheck_daily(a, now(1, 0), r).unwrap()),
        "- a\n"
    );
    assert_eq!(
        run_text(src, |doc, a| doc.check_daily(a, now(1, 0), r).unwrap()),
        "- a\n  checked:: 2026-12-02 01:00\n  done:: 2026-12-01\n"
    );
}

#[test]
fn a_checked_time_after_today_seeds_today_on_a_write() {
    // A full time from a clock that is ahead is clamped like a plain date: the seed never lies after today.
    let r = rule_at(t(4, 0), 10);
    let src = "- a\n  checked:: 2026-12-05 08:00\n";
    assert_eq!(
        run_text(src, |doc, a| doc.check_daily(a, now(1, 0), r).unwrap()),
        "- a\n  checked:: 2026-12-02 01:00\n  done:: 2026-12-01\n"
    );
}

#[test]
fn a_click_before_the_window_on_a_seed_only_daily_writes_the_seed() {
    // R10: the clicked day goes at once; the seed is written as the record.
    let src = "- a\n  checked:: 2026-11-30 07:00\n";
    assert_eq!(
        set_day(src, d(2026, 11, 15), true),
        "- a\n  checked:: 2026-11-30 07:00\n  done:: 2026-11-30\n"
    );
}
