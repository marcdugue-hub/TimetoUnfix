//! Helpers of the link tests (change `guest-links`, design D10): a signed-in owner that calls the
//! routes of the links with its cookie, its CSRF token and the server's origin, and a board of
//! named pages built through the owner's join.

use std::net::SocketAddr;

use board_model::{DEFAULT_PAGE_ID, Page, PageId, PatchOp, Shape};
use board_oidc_fake::FakeProvider;
use board_server::Config;
use serde_json::{Value, json};

use super::auth::{config_signed_in, join_as, origin, sign_in};
use super::{Answer, Socket, apply, http, recv, start};

/// A signed-in owner: the server's address, its session cookie, its CSRF token and the origin of
/// the server.
#[derive(Clone)]
pub struct Owner {
    pub addr: SocketAddr,
    pub cookie: String,
    pub csrf: String,
    pub origin: String,
}

impl Owner {
    /// Signs `email` in on the server at `addr` of `config`.
    pub async fn sign_in(
        addr: SocketAddr,
        fake: &FakeProvider,
        config: &Config,
        email: &str,
    ) -> Owner {
        let cookie = sign_in(addr, fake, email, "google").await;
        let csrf = super::auth::session_of(addr, &cookie).await["csrf"]
            .as_str()
            .expect("a CSRF token")
            .to_owned();
        Owner {
            addr,
            cookie,
            csrf,
            origin: origin(config),
        }
    }

    /// The headers of a call of the link routes: the cookie, the CSRF token, the origin.
    fn headers(&self) -> Vec<(&str, &str)> {
        vec![
            ("Cookie", self.cookie.as_str()),
            ("X-CSRF-Token", self.csrf.as_str()),
            ("Origin", self.origin.as_str()),
            ("Content-Type", "application/json"),
        ]
    }

    /// `PUT /board/<board>/links/<kind>` with the page ids `pages`.
    pub async fn set_link(&self, board: &str, kind: &str, pages: &[&str]) -> Answer {
        put_link(self.addr, board, kind, pages, &self.headers()).await
    }

    /// `GET /board/<board>/links` with the origin header.
    pub async fn read_links(&self, board: &str) -> Answer {
        read_links(self.addr, board, &self.headers()).await
    }

    /// `POST /board/<board>/links/<kind>/new`.
    pub async fn new_link(&self, board: &str, kind: &str) -> Answer {
        http(
            self.addr,
            "POST",
            &format!("/board/{board}/links/{kind}/new"),
            &self.headers(),
            b"",
        )
        .await
    }

    /// The headers of this owner with the CSRF token only when `csrf`, and the origin `origin`
    /// (change `co-owners`, design D3: the refused variants).
    pub fn headers_with(&self, csrf: bool, origin: &str) -> Vec<(String, String)> {
        let mut headers = vec![
            ("Cookie".to_owned(), self.cookie.clone()),
            ("Origin".to_owned(), origin.to_owned()),
            ("Content-Type".to_owned(), "application/json".to_owned()),
        ];
        if csrf {
            headers.push(("X-CSRF-Token".to_owned(), self.csrf.clone()));
        }
        headers
    }

    /// `GET /board/<board>/owners` (change `co-owners`, design D3).
    pub async fn read_owners(&self, board: &str) -> Answer {
        owners_call(
            self.addr,
            "GET",
            board,
            "",
            &self.headers_with(true, &self.origin),
            "",
        )
        .await
    }

    /// `POST /board/<board>/owners` with the address `email`.
    pub async fn add_owner(&self, board: &str, email: &str) -> Answer {
        add_owner(
            self.addr,
            board,
            email,
            &self.headers_with(true, &self.origin),
        )
        .await
    }

    /// `DELETE /board/<board>/owners/<id>`.
    pub async fn remove_owner(&self, board: &str, id: i64) -> Answer {
        remove_owner(self.addr, board, id, &self.headers_with(true, &self.origin)).await
    }

    /// The token of a link set now with `pages`; panics when the route refuses it.
    pub async fn token(&self, board: &str, kind: &str, pages: &[&str]) -> String {
        let answer = self.set_link(board, kind, pages).await;
        assert_eq!(
            answer.status,
            200,
            "the link is set: {}",
            String::from_utf8_lossy(&answer.body)
        );
        answer.json()["token"].as_str().expect("a token").to_owned()
    }

    /// The owner's join of `board`: the socket and its first message.
    pub async fn join(&self, board: &str) -> (Socket, Value) {
        let mut socket =
            join_as(self.addr, board, "", Some(&self.cookie), Some(&self.origin)).await;
        let first = recv(&mut socket).await;
        (socket, first)
    }
}

/// `PUT /board/<board>/links/<kind>` with the page ids `pages` and the headers `headers`.
pub async fn put_link(
    addr: SocketAddr,
    board: &str,
    kind: &str,
    pages: &[&str],
    headers: &[(&str, &str)],
) -> Answer {
    let body = json!({ "pages": pages }).to_string();
    http(
        addr,
        "PUT",
        &format!("/board/{board}/links/{kind}"),
        headers,
        body.as_bytes(),
    )
    .await
}

/// `GET /board/<board>/links` with the headers `headers`.
pub async fn read_links(addr: SocketAddr, board: &str, headers: &[(&str, &str)]) -> Answer {
    http(addr, "GET", &format!("/board/{board}/links"), headers, b"").await
}

/// A server signed in through a new fake provider with the whitelist `owners` (the first the
/// admin), and the first owner signed in: the fake, the configuration and that owner.
pub async fn signed_in(owners: &[&str]) -> (FakeProvider, Config, Owner) {
    let fake = board_oidc_fake::start().await.expect("the fake provider");
    let config = config_signed_in(&fake, owners);
    let addr = start(config.clone()).await;
    let owner = Owner::sign_in(addr, &fake, &config, owners[0]).await;
    (fake, config, owner)
}

/// A page of id `id` named `name` holding `shapes`.
pub fn named_page(id: &str, name: &str, shapes: Vec<Shape>) -> Page {
    Page {
        id: PageId::new(id),
        name: name.to_owned(),
        shapes,
        groups: Vec::new(),
        background: None,
        background_ref: None,
        hidden_tools: Default::default(),
    }
}

/// Makes the board of `owner` hold the pages `pages` exactly (the first page of a new board
/// removed), through one patch of the owner.
pub async fn with_pages(owner: &mut Socket, pages: Vec<Page>) {
    let mut ops: Vec<PatchOp> = pages
        .into_iter()
        .enumerate()
        .map(|(index, page)| PatchOp::PageCreate { page, index })
        .collect();
    ops.push(PatchOp::PageDelete {
        id: PageId::new(DEFAULT_PAGE_ID),
    });
    apply(owner, ops).await;
}

/// The ids of the pages of a document.
pub fn page_ids(doc: &board_model::Document) -> Vec<String> {
    doc.pages.iter().map(|p| p.id.0.clone()).collect()
}

/// The names of the pages of a document.
pub fn page_names(doc: &board_model::Document) -> Vec<String> {
    doc.pages.iter().map(|p| p.name.clone()).collect()
}

/// A frame `id` at `x`.
pub fn frame_at(id: &str, x: f64) -> Shape {
    serde_json::from_value(json!({
        "id": id, "kind": "frame", "x": x, "y": 0.0, "w": 320.0, "h": 180.0
    }))
    .expect("a frame")
}

/// A call of the owner routes of `board` (change `co-owners`, design D3): `method` on
/// `/board/<board>/owners<rest>` with `headers` and the body `body`.
pub async fn owners_call(
    addr: SocketAddr,
    method: &str,
    board: &str,
    rest: &str,
    headers: &[(String, String)],
    body: &str,
) -> Answer {
    let headers: Vec<(&str, &str)> = headers
        .iter()
        .map(|(n, v)| (n.as_str(), v.as_str()))
        .collect();
    http(
        addr,
        method,
        &format!("/board/{board}/owners{rest}"),
        &headers,
        body.as_bytes(),
    )
    .await
}

/// `POST /board/<board>/owners` with the address `email` and `headers`.
pub async fn add_owner(
    addr: SocketAddr,
    board: &str,
    email: &str,
    headers: &[(String, String)],
) -> Answer {
    let body = json!({ "email": email }).to_string();
    owners_call(addr, "POST", board, "", headers, &body).await
}

/// `DELETE /board/<board>/owners/<id>` with `headers`.
pub async fn remove_owner(
    addr: SocketAddr,
    board: &str,
    id: i64,
    headers: &[(String, String)],
) -> Answer {
    owners_call(addr, "DELETE", board, &format!("/{id}"), headers, "").await
}
