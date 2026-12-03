//! `board-oidc-fake --port <port>`: the fake OpenID Connect provider of the Playwright tests of
//! `owner-auth` (design D9), on the loopback interface, until the process is stopped.

const USAGE: &str = "usage: board-oidc-fake --port <port>";

#[tokio::main]
async fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let port = match args.as_slice() {
        [flag, port] if flag == "--port" => port.parse::<u16>().unwrap_or_else(|_| fail(USAGE)),
        _ => fail(USAGE),
    };
    match board_oidc_fake::start_on(port).await {
        Ok(fake) => {
            println!("board-oidc-fake listening on {}", fake.url);
            std::future::pending::<()>().await;
        }
        Err(e) => fail(&e.to_string()),
    }
}

fn fail(message: &str) -> ! {
    eprintln!("{message}");
    std::process::exit(2);
}
