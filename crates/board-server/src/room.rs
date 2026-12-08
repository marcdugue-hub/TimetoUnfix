//! One room: the document of an open board held in memory, its sequence number, the author seeds
//! given on it and its participants (design D3).

use std::borrow::Cow;
use std::collections::{BTreeMap, BTreeSet};

use axum::extract::ws::Utf8Bytes;
use board_model::{Document, Patch};
use tokio::sync::mpsc;

use crate::protocol;
use crate::rights::Role;
use crate::store::Stored;

/// One room (design D3): the document as the accepted patches leave it, folded (every page holds
/// its own content, `board_model::patch::fold`), the number of the last patch applied, every
/// author seed given on the document, and the queue of every participant.
#[derive(Default)]
pub(crate) struct Room {
    pub(crate) doc: Document,
    pub(crate) seq: u64,
    /// The number of the last participant id given; ids are never reused while the room lives.
    pub(crate) joined: u64,
    /// Every author seed given on this document (change `author-scoped-ids`): a seed is never
    /// given twice, so that two participants never issue the same id.
    pub(crate) seeds: BTreeSet<String>,
    /// Every participant, by participant id.
    pub(crate) participants: BTreeMap<String, Participant>,
    /// True while the room holds changes not written yet (design D4).
    pub(crate) dirty: bool,
    /// Bumped by every join: an idle unload scheduled before a join does not happen (design D3).
    pub(crate) generation: u64,
    /// The interval of the pointer positions given in the welcome (change `presence`, D1, D2).
    pub(crate) cursor_ms: u64,
    /// The participant id of the facilitator (change `facilitation`, design D2).
    pub(crate) leader: Option<String>,
    /// The presentation running, if any (change `facilitation`, design D2).
    pub(crate) presenting: Option<Presenting>,
    /// True once the board was removed with its owner's account (change
    /// `account-deletion-privacy`, design D3): the room is never written again.
    pub(crate) removed: bool,
}

/// A presentation running on a board (change `facilitation`, design D2): its presenter and the
/// frame it shows.
pub(crate) struct Presenting {
    pub(crate) by: String,
    pub(crate) frame: String,
}

/// One participant of a room: its queue, and what its welcome repeats (design D7).
pub(crate) struct Participant {
    pub(crate) queue: mpsc::Sender<Utf8Bytes>,
    pub(crate) seed: String,
    pub(crate) role: Role,
    /// The upload key of an owner or a guest, drawn at its join (change `online-images`, D2).
    pub(crate) upload: Option<String>,
    /// The display name of a signed-in owner (change `owner-auth`, design D6).
    pub(crate) account: Option<String>,
    /// The account id of a signed-in owner (change `co-owners`, design D2), so that its removal
    /// from the list closes it.
    pub(crate) owner: Option<i64>,
    /// The kind of link (`guest` or `reader`) the participant joined with (change `guest-links`,
    /// design D3), so that a regenerate or a change of pages finds it.
    pub(crate) link: Option<String>,
    /// The name of a guest of a link, held in memory only, never stored nor logged (design D3).
    pub(crate) name: Option<String>,
    /// The index of the participant's colour, 0 to 7 (change `presence`, design D3).
    pub(crate) color: u8,
    /// The page of the participant's last pointer position (change `presence`, design D4).
    pub(crate) page: Option<String>,
    /// When the last pointer position of the participant was relayed (design D2).
    pub(crate) last_cursor: Option<std::time::Instant>,
    /// The elements the participant holds by its selection (change `presence`, design D4).
    pub(crate) held: BTreeSet<String>,
    /// The number of the last `select` taken from the participant (design D4).
    pub(crate) select_n: u64,
    /// When the participant's last message came (design D4: the timeout of its holds).
    pub(crate) last_seen: std::time::Instant,
    /// The page lent to the participant for the presentation (change `facilitation`, design D2).
    pub(crate) slide: Option<String>,
    /// The masked lent page last sent to the participant (change `slide-page-masking`, design
    /// D2), `None` when no page is lent.
    pub(crate) masked: Option<board_model::Page>,
}

impl Participant {
    /// True when this participant sees the page `page` (change `presence`, design D4).
    pub(crate) fn sees(&self, page: &str) -> bool {
        self.view()
            .is_none_or(|shared| shared.iter().any(|p| p == page))
    }

    /// The pages this participant sees (change `guest-links`, design D4): the shared pages of a
    /// participant of a link, and the page lent to it for a presentation (change `facilitation`,
    /// design D2); `None` (every page) for an owner and for a role of a trusted address.
    pub(crate) fn view(&self) -> Option<Cow<'_, [String]>> {
        let shared = self.shared()?;
        match &self.slide {
            Some(page) if !shared.contains(page) => {
                let mut pages = shared.to_vec();
                pages.push(page.clone());
                Some(Cow::Owned(pages))
            }
            _ => Some(Cow::Borrowed(shared)),
        }
    }

    /// The page lent to the participant and the frame `frame` presented on it (change
    /// `slide-page-masking`, design D5): only a page its link does not share.
    pub(crate) fn lent<'a>(&'a self, frame: Option<&'a str>) -> Option<(&'a str, &'a str)> {
        let page = self.slide.as_deref()?;
        if self.shared()?.iter().any(|s| s == page) {
            return None;
        }
        Some((page, frame?))
    }

    /// The pages of the participant's link (change `guest-links`, design D4); `None` (every page)
    /// for an owner and for a role of a trusted address.
    pub(crate) fn shared(&self) -> Option<&[String]> {
        self.link.as_ref()?;
        match &self.role {
            Role::Guest(pages) | Role::Reader(pages) => pages.as_deref(),
            Role::Owner => None,
        }
    }
}

impl Room {
    /// Numbers a patch and applies it, last writer wins per shape (spec `live-sync`): the next
    /// sequence number of the room.
    pub(crate) fn accept(&mut self, patch: &Patch) -> u64 {
        self.seq += 1;
        board_model::patch::apply(&mut self.doc, patch);
        self.seq
    }

    /// What the store writes of this room, taken under its lock; the room is then clean.
    pub(crate) fn snapshot(&mut self) -> Stored {
        self.dirty = false;
        Stored {
            seq: self.seq,
            seeds: self.seeds.iter().cloned().collect(),
            doc: self.doc.clone(),
        }
    }

    /// The welcome of participant `id`: the room as it is now. The masked lent page it holds is
    /// kept as the participant's `masked` (change `slide-page-masking`, design D2).
    pub(crate) fn welcome(&mut self, id: &str) -> Option<Utf8Bytes> {
        let p = self.participants.get(id)?;
        let lent = self.lent(p);
        let view = crate::view::view_folded(&self.doc, p.view().as_deref(), lent);
        let masked = lent.and_then(|(page, _)| view.pages.iter().find(|v| v.id.0 == page).cloned());
        let welcome = protocol::welcome(
            id,
            p,
            self.seq,
            self.cursor_ms,
            &board_model::patch::unfold(view),
            crate::facilitation::slide_of(self, id),
        );
        if let Some(p) = self.participants.get_mut(id) {
            p.masked = masked;
        }
        Some(welcome)
    }

    /// The page lent to participant `p` and the frame presented on it (change
    /// `slide-page-masking`, design D5): only a page its link does not share.
    pub(crate) fn lent<'a>(&'a self, p: &'a Participant) -> Option<(&'a str, &'a str)> {
        p.lent(self.presenting.as_ref().map(|p| p.frame.as_str()))
    }

    /// Refuses a message of participant `id` (design D7): the error `code`, then the board as the
    /// room holds it, through its queue so that they come after what is already queued for it.
    pub(crate) fn refuse(&mut self, id: &str, code: &str) {
        let Some(p) = self.participants.get(id) else {
            return;
        };
        let _ = p.queue.try_send(protocol::error_text(code));
        if let Some(welcome) = self.welcome(id)
            && let Some(p) = self.participants.get(id)
        {
            let _ = p.queue.try_send(welcome);
            let _ = p.queue.try_send(crate::presence::peers_for(self, id));
        }
    }

    /// True when a participant of a link who sees the pages `view` sees no page the document still
    /// holds (change `guest-links`, design D4: its effective pages are none).
    pub(crate) fn sees_nothing(&self, view: Option<&[String]>) -> bool {
        view.is_some_and(|shared| {
            !self
                .doc
                .pages
                .iter()
                .any(|page| shared.contains(&page.id.0))
        })
    }

    /// Closes every participant of a link left without a page (design D4): the error
    /// `no-shared-page`, then its queue closes and its task ends.
    pub(crate) fn close_unshared(&mut self) {
        let gone: Vec<String> = self
            .participants
            .iter()
            .filter(|(_, p)| self.sees_nothing(p.view().as_deref()))
            .map(|(id, _)| id.clone())
            .collect();
        for id in &gone {
            if let Some(p) = self.participants.remove(id) {
                let _ = p.queue.try_send(protocol::error_text("no-shared-page"));
            }
            crate::facilitation::leave(self, id);
        }
        if !gone.is_empty() {
            crate::presence::send_peers(self);
        }
    }

    /// Gives the participants of the link `kind` the shared pages `pages` and a new welcome of
    /// their view (change `guest-links`, design D6); those left without a page are closed.
    pub(crate) fn set_link_pages(&mut self, kind: &str, pages: &[String]) {
        let mut ids = Vec::new();
        for (id, p) in &mut self.participants {
            if p.link.as_deref() != Some(kind) {
                continue;
            }
            match &mut p.role {
                Role::Guest(shared) | Role::Reader(shared) => *shared = Some(pages.to_vec()),
                Role::Owner => continue,
            }
            // Its holds on a page it no longer sees are released (change `presence`, design D4).
            if p.page
                .as_deref()
                .is_some_and(|page| !pages.iter().any(|s| s == page))
            {
                p.held.clear();
                p.page = None;
            }
            ids.push(id.clone());
        }
        self.close_unshared();
        for id in ids {
            if let Some(welcome) = self.welcome(&id)
                && let Some(p) = self.participants.get(&id)
            {
                let _ = p.queue.try_send(welcome);
            }
        }
        crate::presence::send_peers(self);
    }

    /// Closes every participant of the link `kind` (change `guest-links`, design D6): the error
    /// `link-revoked`, then its queue closes and its task ends.
    pub(crate) fn revoke(&mut self, kind: &str) {
        let gone: Vec<String> = self
            .participants
            .iter()
            .filter(|(_, p)| p.link.as_deref() == Some(kind))
            .map(|(id, _)| id.clone())
            .collect();
        for id in &gone {
            if let Some(p) = self.participants.remove(id) {
                let _ = p.queue.try_send(protocol::error_text("link-revoked"));
            }
            crate::facilitation::leave(self, id);
        }
        if !gone.is_empty() {
            crate::presence::send_peers(self);
        }
    }

    /// Closes every participant of a board put in the trash (change `documents-page`, design D6):
    /// an owner gets `in-trash`, a participant of a link `link-invalid`.
    pub(crate) fn close_all(&mut self) {
        // Nobody is left to lead nor to present (change `facilitation`, design D2).
        self.leader = None;
        self.presenting = None;
        for p in std::mem::take(&mut self.participants).into_values() {
            let code = if p.link.is_some() {
                "link-invalid"
            } else {
                "in-trash"
            };
            let _ = p.queue.try_send(protocol::error_text(code));
        }
    }

    /// Closes every participant of a board removed with its owner's account (change
    /// `account-deletion-privacy`, design D4): a participant of a link gets `link-invalid`, the
    /// account `sign-in-required`.
    pub(crate) fn close_removed(&mut self) {
        self.leader = None;
        self.presenting = None;
        for p in std::mem::take(&mut self.participants).into_values() {
            let code = if p.link.is_some() {
                "link-invalid"
            } else {
                "sign-in-required"
            };
            let _ = p.queue.try_send(protocol::error_text(code));
        }
    }

    /// Closes every participant of the signed-in owner `owner` (change `co-owners`, design D2):
    /// the error `code` (`not-owner` for a removal from the list, `sign-in-required` for an
    /// account deletion), then its queue closes, its task ends and its upload key goes.
    pub(crate) fn close_owner(&mut self, owner: i64, code: &str) {
        let gone: Vec<String> = self
            .participants
            .iter()
            .filter(|(_, p)| p.owner == Some(owner))
            .map(|(id, _)| id.clone())
            .collect();
        for id in &gone {
            if let Some(p) = self.participants.remove(id) {
                let _ = p.queue.try_send(protocol::error_text(code));
            }
            crate::facilitation::leave(self, id);
        }
        if !gone.is_empty() {
            crate::presence::send_peers(self);
        }
    }

    /// Puts the patch `patch` of `from`, numbered `seq` and applied, in the queue of every
    /// participant, through its view (change `guest-links`, design D4: a filtered patch keeps its
    /// number, even empty); one whose queue is full is dropped: its queue closes and its task ends.
    pub(crate) fn broadcast(&mut self, from: &str, seq: u64, patch: &Patch) {
        let whole = protocol::numbered(from, seq, patch);
        let doc = &self.doc;
        let frame = self.presenting.as_ref().map(|p| p.frame.as_str());
        self.participants.retain(|_, p| {
            let lent = p
                .lent(frame)
                .map(|(page, frame)| (page.to_owned(), frame.to_owned()));
            let message = match (p.view().map(|v| v.into_owned()), lent) {
                (None, _) => whole.clone(),
                (Some(shared), Some((page, frame))) => protocol::numbered(
                    from,
                    seq,
                    &crate::view::view_lent_patch(
                        patch,
                        &shared,
                        doc,
                        (&page, &frame),
                        &mut p.masked,
                    ),
                ),
                (Some(shared), None) => protocol::numbered(
                    from,
                    seq,
                    &crate::view::view_patch(patch, Some(&shared), doc),
                ),
            };
            p.queue.try_send(message).is_ok()
        });
    }
}

/// An upload key (change `online-images`, design D2): 32 bytes from the OS, hex-encoded.
pub(crate) fn drawn_key() -> String {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).expect("the random source of the OS");
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// An author seed (change `author-scoped-ids`, design D3): 4 characters, a lowercase letter then
/// lowercase letters or digits, from the random keys of `std::hash::RandomState` (no new crate).
pub(crate) fn drawn_seed() -> String {
    use std::hash::{BuildHasher, RandomState};
    const LETTERS: &[u8] = b"abcdefghijklmnopqrstuvwxyz";
    const ALPHANUMERIC: &[u8] = b"abcdefghijklmnopqrstuvwxyz0123456789";
    let mut n = RandomState::new().hash_one(0u8);
    let mut seed = String::with_capacity(4);
    seed.push(char::from(LETTERS[(n % 26) as usize]));
    n /= 26;
    for _ in 0..3 {
        seed.push(char::from(ALPHANUMERIC[(n % 36) as usize]));
        n /= 36;
    }
    seed
}
