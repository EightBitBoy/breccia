//! The dailies commands: `dailies.list`, `.add`, `.check`, `.uncheck`, `.edit`, `.delete` and
//! `.move`. The list is `breccia/dailies.md`, read again before every command. A change is made
//! on the file as it is, written at once and never over text Breccia did not read. There is no
//! undo for dailies.

use std::fs;
use std::io;

use serde::Serialize;

use chrono::NaiveTime;

use crate::dailies::{CHECKED_FORMAT, checked_at, daily_text, done_days};
use crate::error::EditError;
use crate::fsio::write_atomic;
use crate::layout::{DAILIES_REL, dailies_path};
use crate::outline::{BlockId, Document, IdGen, carry_ids, parse};
use crate::workspace::Workspace;

use super::Session;
use super::error::{CommandError, ErrorCode};
use super::view::Output;

/// A run of days a daily was done, `YYYY-MM-DD` each; `from == to` for a single day.
#[derive(Clone, Debug, Serialize, PartialEq)]
#[cfg_attr(feature = "wire-types", derive(ts_rs::TS))]
pub struct DoneRun {
    pub from: String,
    pub to: String,
}

/// One daily as the Dailies view shows it.
#[derive(Clone, Debug, Serialize)]
#[cfg_attr(feature = "wire-types", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct DailyView {
    pub id: BlockId,
    /// The first line.
    pub text: String,
    /// When it was checked, `YYYY-MM-DD HH:MM`; `None`: not checked.
    pub checked: Option<String>,
    /// The days it was done (the `done::` line; a daily without one reads its `checked::` day), as runs, sorted.
    /// Pieces of the line that are not days are not listed.
    pub done: Vec<DoneRun>,
    /// Text the view does not show is written under it: child blocks, continuation lines or properties other than
    /// `checked::` and `done::` (deleting the daily deletes them too).
    pub nested: bool,
}

impl DailyView {
    /// The top-level blocks of `doc`, in file order.
    pub fn list(doc: &Document, reset: NaiveTime) -> Vec<DailyView> {
        let blocks = doc.blocks();
        blocks
            .iter()
            .enumerate()
            .filter(|(_, b)| b.depth() == 0)
            .map(|(i, b)| DailyView {
                id: b.id(),
                text: daily_text(b.text()).to_string(),
                checked: checked_at(b.text()).map(|t| t.format(CHECKED_FORMAT).to_string()),
                done: done_runs(b.text(), reset),
                nested: nested_at(blocks, i),
            })
            .collect()
    }
}

fn done_runs(text: &str, reset: NaiveTime) -> Vec<DoneRun> {
    let fmt = |d: chrono::NaiveDate| d.format("%Y-%m-%d").to_string();
    done_days(text, reset)
        .runs
        .into_iter()
        .map(|(a, b)| DoneRun {
            from: fmt(a),
            to: fmt(b),
        })
        .collect()
}

/// Whether the top-level daily `id` has text the view does not show: a child block, or lines after the first
/// other than the `checked::` and `done::` property lines.
pub(super) fn has_nested(doc: &Document, id: BlockId) -> bool {
    let blocks = doc.blocks();
    blocks
        .iter()
        .position(|b| b.id() == id)
        .is_some_and(|i| nested_at(blocks, i))
}

fn nested_at(blocks: &[crate::outline::Block], i: usize) -> bool {
    blocks.get(i + 1).is_some_and(|n| n.depth() > 0) || has_hidden_lines(blocks[i].text())
}

/// Whether the lines after the first hold anything but the `checked::` and `done::` property lines (those
/// directly after the first line, as `inline::properties` reads them), which the view shows.
fn has_hidden_lines(text: &str) -> bool {
    let after = text.lines().skip(1);
    let props: Vec<(String, String)> = after.clone().map_while(crate::inline::property).collect();
    props.len() < after.count()
        || props
            .iter()
            .any(|(k, _)| k != "checked" && k != crate::dailies::DONE_KEY)
}

fn changed_elsewhere() -> CommandError {
    CommandError::new(
        ErrorCode::UnknownDaily,
        "This daily changed in another program; the list now shows the file as it is.",
    )
}

fn unreadable(reason: &str) -> CommandError {
    CommandError::new(
        ErrorCode::DailiesUnreadable,
        format_args!("{DAILIES_REL} cannot be read ({reason}), so this change was not saved."),
    )
}

impl Workspace {
    /// Reads the file again; if it differs from what Breccia holds, the new text is taken, with the
    /// ids of the dailies whose block did not change. `Err`: the file cannot be read (the list stays).
    fn sync_dailies(&mut self) -> Result<(), String> {
        let path = dailies_path(&self.root);
        let text = match fs::read(&path) {
            Ok(bytes) => match String::from_utf8(bytes) {
                Ok(t) => Some(t),
                Err(_) => return self.dailies_unreadable("not valid UTF-8".to_string()),
            },
            Err(e) if e.kind() == io::ErrorKind::NotFound => None,
            Err(e) => return self.dailies_unreadable(e.to_string()),
        };
        self.dailies.unreadable = None;
        if text == self.dailies.on_disk {
            return Ok(());
        }
        let mut doc = parse(text.as_deref().unwrap_or(""), &mut self.ids);
        carry_ids(&self.dailies.doc, &mut doc);
        self.dailies.doc = doc;
        self.dailies.on_disk = text;
        Ok(())
    }

    fn dailies_unreadable(&mut self, reason: String) -> Result<(), String> {
        self.dailies.unreadable = Some(reason.clone());
        Err(reason)
    }
}

impl Session {
    fn dailies_output(&self) -> Result<Output, CommandError> {
        Ok(Output {
            dailies: Some({
                let ws = self.ws()?;
                DailyView::list(&ws.dailies.doc, ws.config.dailies.reset_time())
            }),
            ..Output::default()
        })
    }

    /// Follows a change other programs made to `breccia/dailies.md`. `Some`: the file's text differs from what
    /// Breccia holds (ids carried); a deleted file gives `Some` of an empty list. `None`: nothing changed, or the
    /// file cannot be read (the list stays, `unreadable` is set).
    pub fn reload_dailies(&mut self) -> Option<Vec<DailyView>> {
        let ws = self.ws.as_mut()?;
        let before = ws.dailies.on_disk.clone();
        ws.sync_dailies().ok()?;
        (ws.dailies.on_disk != before)
            .then(|| DailyView::list(&ws.dailies.doc, ws.config.dailies.reset_time()))
    }

    /// The list, as the file is now. A file that cannot be read keeps the list as it was.
    pub(super) fn dailies_list(&mut self) -> Result<Output, CommandError> {
        let _ = self.ws_mut()?.sync_dailies();
        self.dailies_output()
    }

    /// Makes one change to the list: reads the file, takes an outside change first, applies `op`
    /// to a copy and writes the result. `target` is the daily the change is about and the first
    /// line the window showed for it: the change is refused (`unknownDaily`) when that daily is
    /// gone or the file now gives it another first line. The window's text is the one compared,
    /// not the one Breccia held: a watcher run may have taken the outside text (keeping the id)
    /// while a confirm or an edit field was open.
    pub(super) fn dailies_change(
        &mut self,
        target: Option<(BlockId, &str)>,
        op: impl FnOnce(&mut Document, &mut IdGen) -> Result<(), EditError>,
    ) -> Result<Output, CommandError> {
        let ws = self.ws_mut()?;
        if let Err(reason) = ws.sync_dailies() {
            return Err(unreadable(&reason));
        }
        if let Some((id, shown)) = target {
            let now = ws
                .dailies
                .doc
                .block(id)
                .ok()
                .filter(|b| b.depth() == 0)
                .map(|b| daily_text(b.text()));
            if now != Some(shown) {
                return Err(changed_elsewhere());
            }
        }
        let mut doc = ws.dailies.doc.clone();
        if let Err(e) = op(&mut doc, &mut ws.ids) {
            return Err(match e {
                EditError::NotADaily | EditError::UnknownBlock => changed_elsewhere(),
                e => e.into(),
            });
        }
        if doc != ws.dailies.doc {
            doc.to_lf();
            let text = doc.render();
            if ws.dailies.on_disk.as_deref() != Some(text.as_str()) {
                write_atomic(&dailies_path(&ws.root), &text).map_err(|e| {
                    CommandError::new(
                        ErrorCode::DailiesSave,
                        format_args!("{DAILIES_REL} could not be saved: {e}"),
                    )
                })?;
                ws.dailies.on_disk = Some(text);
            }
            ws.dailies.doc = doc;
        }
        self.dailies_output()
    }
}
