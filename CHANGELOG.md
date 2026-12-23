# Changelog

User-visible changes to Breccia, newest first.

## [1.12.1] - 2026-12-23

### Fixes

- The notice "The change would alter the outline around the block" starts with a capital
- Code blocks: lines starting with "- " can be pasted into a code block

## [1.12.0] - 2026-12-23

### Features

- Boards: "Move to" in a card's menu shows each state in its column's color

### Fixes

- Updated the libraries Breccia is built on, which fixes five known security problems in them

## [1.11.1] - 2026-12-09

### Fixes

- Typing ahead: a quick click back after Esc no longer overwrites a joined row

## [1.11.0] - 2026-12-08

### Features

- Tasks: right-click a task's state to set it to any other state

### Fixes

- Editor: letters typed fast between Enters no longer land in the wrong row
- Editor: the caret in a new row no longer lands right of where it was
- Editor: Enters typed fast are kept when you leave the block before they save
- Editor: a Delete or Enter pressed left of an earlier Enter during a save no longer edits the wrong row
- Editor: a Delete on blanks dropped from a new row's start no longer takes a letter
- Set to list: a second right-click on another chip no longer loses the typing place
- Typing ahead: text merged into a row you click back into is no longer lost
- Typing ahead: an undo pressed before leaving no longer undoes your later typing

## [1.10.0] - 2026-12-04

### Features

- Dailies: a row of day dots and a streak count beside each daily
- Dailies: click an earlier day's dot to mark it done or not done
- Settings: choose how many days the dailies' dots show
- Dailies: reach the day dots with the keyboard and mark a day with Space or Enter
- Dailies: ticking a daily now also records the day in a `done::` line in breccia/dailies.md

## [1.9.3] - 2026-12-01

### Fixes

- Git sync: shutting down Windows no longer shows a git.exe error box

## [1.9.2] - 2026-11-27

### Features

- Recovery: the window is greyed out while the notes reload

### Fixes

- Recovery: a second, different error notice within a minute is shown
- Recovery: after a second internal error, clicks say a restart is needed
- Recovery: if Breccia stops answering, your unsaved text shows to copy after 10 s

## [1.9.1] - 2026-11-26

### Features

- Drag a page or journal day from the sidebar into a page to insert a link to it
- Back and Forward give back the block you were editing, with the caret, or the selected blocks
- Ctrl Z and Ctrl Shift Z undo and redo with no block edited, on a page, in the journal and on a board
- Heading links: a click on [[Page#Heading]] opens the page at that heading, highlighted
- Boards: within a priority, cards with a due date come first, soonest first
- Boards: a focused card opens its menu with Shift F10 and its due date with Ctrl D
- Help: a Writing tab shows how to write links, tags, tasks and Markdown
- Startup: the window shows at once and the folder opens inside it

### Fixes

- Heading links: a click on [[Page#Heading]] without a page Page makes Page, not Page#Heading
- Pages: a new page or a rename can no longer take a name with #, which heading links cannot reach
- Tags: a tag like #Page#x no longer counts as a link to Page in counts, linked references and the graph
- Aliases: quotes, colons and mapping-like values are read as Obsidian reads them
- Aliases: renaming a page with a clashing alias no longer warns about the clash again
- Aliases: an open Ctrl K or link completion lists an alias added outside Breccia at once
- Editor: a refused command no longer splits the typing undo step
- Due dates: a quick click outside the calendar always closes it
- Git sync: a pull pauses typing much less, also right after typing
- Long Git histories and archives open and scroll without stutter
- Git history: the rows you look at stay in place when a new commit arrives
- Git history: opens a little faster
- Search: typing pauses less while a large folder is indexed for the first time

## [1.9.0] - 2026-11-24

### Features

- Tasks and cards show a due date chip, amber when near and red when overdue
- Boards: set or remove a task's due date from the card menu
- Set or remove a task's due date from its right-click menu
- Ctrl D while editing a task sets or removes its due date
- A due line with words after the date stays visible next to the chip
- Pages get the journal's right-click menu: Copy link, Color… and Set due date…

## [1.8.3] - 2026-11-23

### Features

- Quotes show with a bar on their left and muted text, without the large indent

### Fixes

- Boards: Enter on an open card's task makes a line under the task, not one that drops off
- Boards: Enter at the start of an open card's task and pasted lines stay under the task

## [1.8.2] - 2026-11-20

### Features

- Dailies: emptying a daily's text asks to delete it
- Dailies: a drag handle shows beside a daily while the pointer is over it
- Links: a web address shows its full address on hover, and its menu can copy it

### Fixes

- Log: a Git password with an apostrophe no longer shows in the log
- Dailies: a daily is not deleted when lines were added under it while asking
- Dailies: right-clicking while editing a daily shows the text menu with Copy and Paste
- Settings: typing the default into a number field fixes a wrong value in the settings file

## [1.8.1] - 2026-11-19

### Features

- Dailies: ticked dailies are hidden in a Done section that opens with a click
- Dailies: a + beside the title opens the field to add a daily, which no longer stays on screen

## [1.8.0] - 2026-11-18

### Features

- Dailies: a list of things to tick each day, which starts afresh daily
- Status bar: the number of dailies still open; a click opens them
- Settings: choose the time your dailies start afresh

### Fixes

- Settings: a comment above a changed setting is no longer dropped

## [1.7.1] - 2026-11-17

### Fixes

- Log: a Git password with a slash or a question mark no longer shows in the log
- Log: the log is kept when it cannot be moved aside at its size limit
- Changelog: a link without text shows its web address
- Page colors: pressing on a slider's knob no longer nudges the color
- Editor: joining a block onto a task keeps its created and done lines intact
- Editor: after Ctrl Shift K the caret stops before the created line of a task above
- Editor: a block that can't be joined onto a task says why

## [1.7.0] - 2026-11-17

### Features

- Tags: typing # lists only existing tags, not every page
- Tags: the # menu shows each tag with its #, as it is written
- Settings: the web address options sit one above the other, without the note
- Links: web addresses can be shown without a trailing slash, set in Settings

## [1.6.0] - 2026-11-13

### Features

- Links: web addresses can be shown without https:// and cut short, set in Settings

## [1.5.2] - 2026-11-13

### Features

- Boards: dragging a card near the window edge scrolls the board sideways
- Boards: open cards show the day the task was created

### Fixes

- Editor: an email address in angle brackets now shows as a mail link
- Editor: a pasted bullet list that cannot be inserted now says so
- Sidebar: an older page list no longer replaces a newer one, and a refused drop refreshes it
- Editor: keys typed right after Ctrl Enter are kept and land in the block's text
- Search: a repair that cannot delete the damaged index names the real problem
- Settings: a config file caught half written is read again before it is called broken
- Editor: Keep mine no longer brings back text that an undo or a state change replaced
- Editor: a hidden byte-order mark at the start of pasted text is dropped

## [1.5.1] - 2026-11-12

### Features

- Settings: read the changelog inside the app, also offline
- Themes: Oxblood, a dark red theme

### Fixes

- Settings: a hand-edited number out of range gives a notice and uses the default

## [1.5.0] - 2026-11-11

### Features

- Themes: light themes come first in the menu and in Settings
- Themes: Vampire, a dark theme with pink and red accents
- Themes: Fjord, a dark theme in cool arctic blue-grey
- Themes: Ember, a dark theme in warm brown with orange accents
- Themes: Parchment, a light cream theme with blue accents
- Status bar: the mouse wheel over the theme button switches the theme

### Fixes

- Deleting every selected block keeps one empty block to write in
- Teal theme: selected and highlighted text is easier to read
- Teal theme: selected text shows its highlight while editing
- A page file saved with an upper-case .MD extension is reported at once, not only on reopen

## [1.4.0] - 2026-11-10

### Features

- Breccia writes its warnings and errors to a log file
- Settings: "Open log folder" opens the folder with Breccia's log
- Slash menu: a "Yesterday" entry, and "Today's date" is now "Today"
- Slash menu: the date entries show a small calendar
- Editor: Ctrl Shift K deletes the whole block with its sub-blocks

### Fixes

- Undo: typing during which the page list opened is undone in one step
- After an internal error Breccia reloads your notes and keeps saving
- Starting Breccia again shows the open window instead of a second copy
- Page colors: no faint lines between the rows of a wash when zoomed in

## [1.3.0] - 2026-11-09

### Features

- Themes: a button in the status bar changes the theme without opening Settings

### Fixes

- Page colors: the preview no longer keeps a color the pointer has left
- Page colors: the slider thumbs stay inside their tracks
- Page colors: screen readers hear when a slider stands on the page's color
- Journal: a right-click beside selected text no longer opens the browser menu
- Page colors: after a color pick from a journal link, the focus returns to the link
- Page colors: the picker stays at its link when the journal day changes
- Journal: a jump highlight on a colored row fades back to its color
- Journal: a selected row keeps the rounded ends of its color band
- Boards: the buttons on a hovered card have their own background color

## [1.2.0] - 2026-11-09

### Features

- Page colors: a vividness slider makes a custom color softer or stronger

## [1.1.1] - 2026-11-09

### Features

- Slash menu: states show as colored chips like on a page
- Slash menu: pick any day with Date…, and Current time is gone
- Settings: choose whether Journals sits at the top, bottom or among the folders in the sidebar
- Git settings: the "Now:" status line is gone

## [1.1.0] - 2026-11-07

### Features

- Settings: the About section links to the source code on GitHub
- Journal: blocks are shown on a soft wash of their topic page's color
- Pages: a color swatch beside the title picks one of 25 page colors
- Journal: right-click a link or tag to give its page a color
- Page colors: the color picker previews text, links and tags on each color
- Page colors: pick any hue with a slider, besides the 25 fixed colors

### Fixes

- Page colors: Escape in the color picker no longer clears selected blocks
- Page colors: screen readers announce the color picker by name

## [1.0.0] - 2026-11-06

First public release.

