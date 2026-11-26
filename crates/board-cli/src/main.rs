//! `ttufx`: creates, reads and changes `.ttufx` files with the command language of the app.

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let code = board_cli::run(
        &args,
        &mut std::io::stdin().lock(),
        &mut std::io::stdout().lock(),
        &mut std::io::stderr().lock(),
    );
    std::process::exit(code);
}
